import { createWorker } from "tesseract.js";
import { preprocessMedicalImage } from "./ocr-preprocessing";
import { assessOcrQuality } from "./ocr-quality";
import type { OcrProvider } from "./ocr-provider";
import type { OcrPageResult } from "./ocr-types";

export class TesseractOcrProvider implements OcrProvider {
  readonly name = "tesseract";
  readonly version = "5";

  async recognize(params: { bytes: Uint8Array; mimeType: string; pageNumber: number }): Promise<OcrPageResult> {
    const preprocessed = await preprocessMedicalImage(params.bytes);
    const worker = await createWorker("eng");
    try {
      const result = await worker.recognize(Buffer.from(preprocessed.bytes));
      const text = result.data.text.trim();
      const confidence = typeof result.data.confidence === "number"
        ? result.data.confidence / 100
        : undefined;
      const quality = assessOcrQuality(text, { confidence });
      const blocks = (result.data.blocks ?? []).flatMap((block, blockIndex) =>
        block.paragraphs.flatMap((paragraph) =>
          paragraph.lines.map((line, lineIndex) => ({
            text: line.text,
            confidence: typeof line.confidence === "number" ? line.confidence / 100 : undefined,
            boundingBox: {
              x: line.bbox.x0,
              y: line.bbox.y0,
              width: line.bbox.x1 - line.bbox.x0,
              height: line.bbox.y1 - line.bbox.y0,
            },
            lineIndex: blockIndex * 1000 + lineIndex,
          }))
        )
      );
      return {
        pageNumber: params.pageNumber,
        text,
        blocks,
        engineName: this.name,
        engineVersion: this.version,
        ocrConfidence: confidence,
        qualityStatus: quality.status,
        qualityDetails: quality.details,
        processedAt: new Date().toISOString(),
      };
    } finally {
      await worker.terminate();
    }
  }
}
