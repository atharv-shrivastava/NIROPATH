import type { OcrPageResult } from "./ocr-types";

export interface OcrProvider {
  readonly name: string;
  readonly version: string;
  recognize(params: {
    bytes: Uint8Array;
    mimeType: string;
    pageNumber: number;
  }): Promise<OcrPageResult>;
}
