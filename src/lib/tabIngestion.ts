import type { DocumentSource } from './types';

/**
 * Returns true when running inside the Chrome Extension MV3 SidePanel context.
 */
export function isChromeExtensionContext(): boolean {
  return (
    typeof chrome !== 'undefined' &&
    Boolean(chrome.runtime?.id) &&
    typeof chrome.tabs?.query === 'function'
  );
}

/**
 * Queries up to 10 open browser tabs in the current Chrome window and extracts
 * their visible text via chrome.scripting.executeScript (MV3).
 */
export async function ingestChromeTabs(limit = 10): Promise<DocumentSource[]> {
  if (!isChromeExtensionContext()) {
    return [];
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

  const results: DocumentSource[] = [];

  for (const tab of eligible) {
    let text = '';
    try {
      const injected = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: () => {
          const raw = document.body?.innerText ?? '';
          return raw.replace(/\s+\n/g, '\n').trim().slice(0, 6000);
        },
      });
      text = typeof injected[0]?.result === 'string' ? injected[0].result : '';
    } catch {
      text = '(Unable to extract text from restricted tab)';
    }

    results.push({
      id: `chrome-tab-${tab.id}`,
      title: tab.title || tab.url,
      url: tab.url,
      kind: 'tab',
      content: text || '(Empty page content)',
      selected: Boolean(tab.active),
    });
  }

  return results;
}
