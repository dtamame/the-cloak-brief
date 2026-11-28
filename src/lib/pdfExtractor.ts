import * as pdfjsLib from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;

export interface ExtractedPdfResult {
  fileName: string;
  pageCount: number;
  text: string;
}

/**
 * Extracts text from a PDF file 100% locally in the browser using pdf.js.
 * No bytes are uploaded to any server.
 */
export async function extractPdfTextLocally(file: File): Promise<ExtractedPdfResult> {
  const buffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
  const pdf = await loadingTask.promise;
  const pageTexts: string[] = [];

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum += 1) {
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();
    const strings = content.items
      .map((item) => ('str' in item && typeof item.str === 'string' ? item.str : ''))
      .filter(Boolean);
    pageTexts.push(`--- Page ${pageNum} ---\n${strings.join(' ')}`);
  }

  return {
    fileName: file.name,
    pageCount: pdf.numPages,
    text: pageTexts.join('\n\n').trim() || '(No extractable text found in PDF)',
  };
}
