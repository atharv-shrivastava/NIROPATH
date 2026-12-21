export interface PdfPageText {
  pageNumber: number;
  text: string;
  blocks: Array<{ text: string; lineIndex: number }>;
}

export async function extractPdfText(bytes: Uint8Array): Promise<PdfPageText[]> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const loadingTask = pdfjs.getDocument({ data: new Uint8Array(bytes), useSystemFonts: true });
  const pdf = await loadingTask.promise;
  const pages: PdfPageText[] = [];
  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
    const page = await pdf.getPage(pageNumber);
    const content = await page.getTextContent();
    let lineIndex = 0;
    const blocks: Array<{ text: string; lineIndex: number }> = [];
    let text = "";
    for (const item of content.items) {
      if ("str" in item) {
        const value = item.str.trim();
        if (!value) continue;
        text += `${value}\n`;
        blocks.push({ text: value, lineIndex });
        lineIndex += 1;
      }
    }
    pages.push({ pageNumber, text: text.trim(), blocks });
  }
  return pages;
}
