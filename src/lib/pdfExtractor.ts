import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';

// Configure PDF.js worker using Vite's local asset bundler (?url).
// Works 100% offline in both dist-web/ and Chrome MV3 dist-ext/ without external CDN scripts.
if (typeof window !== 'undefined' && pdfjsLib.GlobalWorkerOptions) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;
}

export interface ExtractedPdfResult {
  fileName: string;
  pageCount: number;
  pages: string[];
  text: string;
}

/**
 * Extracts text page-by-page 100% locally in memory from raw PDF bytes.
 */
export async function extractPdfTextFromBytes(
  bytes: Uint8Array,
  fileName: string
): Promise<ExtractedPdfResult> {
  const loadingTask = pdfjsLib.getDocument({
    data: bytes,
    useWorkerFetch: false,
    useSystemFonts: true,
  });

  const pdf = await loadingTask.promise;
  const pages: string[] = [];

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum += 1) {
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();
    const strings = content.items
      .map((item) => ('str' in item && typeof item.str === 'string' ? item.str : ''))
      .filter((s) => s.trim().length > 0);
    pages.push(strings.join(' ').trim());
  }

  await pdf.destroy();

  const combined = pages
    .map((pageText, idx) => (pages.length > 1 ? `--- Page ${idx + 1} ---\n${pageText}` : pageText))
    .join('\n\n')
    .trim();

  return {
    fileName,
    pageCount: pages.length,
    pages,
    text: combined || '(No extractable text found in PDF)',
  };
}

/**
 * Extracts text from a dropped/uploaded PDF File 100% locally in the browser.
 * No bytes are transmitted to any server.
 */
export async function extractPdfTextLocally(file: File): Promise<ExtractedPdfResult> {
  const buffer = await file.arrayBuffer();
  return extractPdfTextFromBytes(new Uint8Array(buffer), file.name);
}
