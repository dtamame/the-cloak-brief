import type { DocumentSource } from './types';

/**
 * Returns true when running inside the Chrome Extension MV3 SidePanel context
 * with `chrome.tabs` and `chrome.scripting` permissions available.
 */
export function isChromeExtensionContext(): boolean {
  return (
    typeof chrome !== 'undefined' &&
    Boolean(chrome.runtime?.id) &&
    typeof chrome.tabs?.query === 'function' &&
    typeof chrome.scripting?.executeScript === 'function'
  );
}

/**
 * Pure utility that strips <script>, <style>, <nav>, <noscript>, and HTML tags
 * into clean readable text without touching any live DOM.
 */
export function stripHtmlToCleanText(html: string): string {
  return html
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, ' ')
    .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, ' ')
    .replace(/<nav\b[^<]*(?:(?!<\/nav>)<[^<]*)*<\/nav>/gi, ' ')
    .replace(/<noscript\b[^<]*(?:(?!<\/noscript>)<[^<]*)*<\/noscript>/gi, ' ')
    .replace(/<\/(p|div|h[1-6]|li|section|article|tr|br)\s*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

/**
 * Extracts clean visible text from a single Chrome tab using chrome.scripting.executeScript.
 * Clones the article/body subtree in memory and strips <script>, <style>, <nav>, and hidden nodes
 * without mutating the active page's live DOM.
 */
export async function extractVisibleTabText(tabId: number, maxChars = 8000): Promise<string> {
  if (!isChromeExtensionContext()) {
    return '';
  }

  try {
    const results = await chrome.scripting.executeScript({
      target: { tabId },
      args: [maxChars],
      func: (limit: number) => {
        const root = document.querySelector('article, main') ?? document.body;
        if (!root) return '';

        const clone = root.cloneNode(true) as HTMLElement;
        const removable = clone.querySelectorAll(
          'script, style, nav, noscript, iframe, svg, [hidden], [aria-hidden="true"]'
        );
        removable.forEach((node) => node.remove());

        const text = (clone.textContent ?? '')
          .replace(/[ \t]+\n/g, '\n')
          .replace(/\n{3,}/g, '\n\n')
          .replace(/[ \t]{2,}/g, ' ')
          .trim();

        return text.slice(0, limit);
      },
    });

    const first = results[0]?.result;
    return typeof first === 'string' ? first : '';
  } catch {
    return '(Unable to extract text from restricted tab)';
  }
}

/**
 * Queries up to 10 open HTTP/HTTPS tabs in the active Chrome window and extracts clean visible text.
 * In Web Playground mode, returns the provided simulated browser tabs directly.
 */
export async function ingestSelectableTabs(
  simulatedFallback: DocumentSource[] = [],
  limit = 10
): Promise<DocumentSource[]> {
  if (!isChromeExtensionContext()) {
    return simulatedFallback.slice(0, limit);
  }

  const tabs = await chrome.tabs.query({ currentWindow: true });
  const eligible = tabs
    .filter(
      (tab): tab is chrome.tabs.Tab & { id: number; url: string } =>
        typeof tab.id === 'number' &&
        typeof tab.url === 'string' &&
        (tab.url.startsWith('http://') || tab.url.startsWith('https://'))
    )
    .slice(0, limit);

  const extracted: DocumentSource[] = [];
  for (const tab of eligible) {
    const content = await extractVisibleTabText(tab.id);
    extracted.push({
      id: `chrome-tab-${tab.id}`,
      title: tab.title || tab.url,
      url: tab.url,
      kind: 'tab',
      content: content || '(Empty page content)',
      selected: Boolean(tab.active),
    });
  }

  // Auto-select up to 3 open tabs if none of the eligible HTTP/HTTPS tabs was active
  // (e.g. user opened SidePanel while focused on chrome://extensions)
  if (extracted.length > 0 && !extracted.some((t) => t.selected)) {
    for (let i = 0; i < Math.min(3, extracted.length); i += 1) {
      extracted[i].selected = true;
    }
  }

  return extracted;
}
