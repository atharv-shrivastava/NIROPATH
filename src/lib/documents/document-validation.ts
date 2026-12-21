const MAX_FILE_BYTES = 15 * 1024 * 1024;

export const DOCUMENT_MIME_TYPES: Record<string, string[]> = {
  ".pdf": ["application/pdf"],
  ".jpg": ["image/jpeg"],
  ".jpeg": ["image/jpeg"],
  ".png": ["image/png"],
  ".webp": ["image/webp"],
};

export function validateDocumentFile(file: File) {
  const name = file.name.toLowerCase();
  const ext = name.includes(".") ? name.slice(name.lastIndexOf(".")) : "";
  const allowedMimes = DOCUMENT_MIME_TYPES[ext];
  if (!allowedMimes) return { valid: false, error: "Unsupported file format." } as const;
  if (!allowedMimes.includes(file.type)) return { valid: false, error: "File content type does not match its extension." } as const;
  if (file.size === 0) return { valid: false, error: "The selected file is empty." } as const;
  if (file.size > MAX_FILE_BYTES) return { valid: false, error: "File exceeds the 15 MB limit." } as const;
  return { valid: true, ext } as const;
}

export function validatePdfSignature(bytes: Uint8Array) {
  const prefix = new TextDecoder("latin1").decode(bytes.slice(0, 5));
  return prefix.startsWith("%PDF-");
}
