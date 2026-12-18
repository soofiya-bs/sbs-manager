/**
 * Receipt upload validation. The file type is decided from the file's own
 * bytes ("magic numbers"), never from its name or the browser-supplied MIME
 * type, so a renamed executable or HTML file cannot be stored as a receipt.
 */
export const MAX_RECEIPT_BYTES = 5 * 1024 * 1024;
export const RECEIPT_ACCEPT = "application/pdf,image/png,image/jpeg,image/webp";

export type ReceiptKind = { ext: "pdf" | "png" | "jpg" | "webp"; mime: string };

const startsWith = (bytes: Uint8Array, signature: number[], offset = 0) =>
  signature.every((byte, i) => bytes[offset + i] === byte);

export function detectReceiptKind(bytes: Uint8Array): ReceiptKind | null {
  if (startsWith(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d])) return { ext: "pdf", mime: "application/pdf" }; // %PDF-
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return { ext: "png", mime: "image/png" };
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return { ext: "jpg", mime: "image/jpeg" };
  if (startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) && startsWith(bytes, [0x57, 0x45, 0x42, 0x50], 8)) {
    return { ext: "webp", mime: "image/webp" };
  }
  return null;
}

export function receiptMimeFromPath(path: string): string | null {
  const ext = path.split(".").pop();
  return (
    ({ pdf: "application/pdf", png: "image/png", jpg: "image/jpeg", webp: "image/webp" } as Record<string, string>)[
      ext ?? ""
    ] ?? null
  );
}

export type ReceiptUpload = { bytes: Uint8Array; kind: ReceiptKind };

/**
 * Reads the optional "receipt" form field. Returns null when no file was
 * chosen, an error message when the file is unacceptable, or the bytes.
 */
export async function readReceiptField(value: FormDataEntryValue | null): Promise<ReceiptUpload | string | null> {
  if (!value || typeof value === "string" || value.size === 0) return null;
  if (value.size > MAX_RECEIPT_BYTES) return "Receipts must be 5 MB or smaller.";
  const bytes = new Uint8Array(await value.arrayBuffer());
  const kind = detectReceiptKind(bytes);
  if (!kind) return "Upload a PDF, PNG, JPG or WebP file.";
  return { bytes, kind };
}

/**
 * "invoice-2026-12-16-cab-to-client-office.pdf". ASCII letters, digits and
 * dashes only, so the header can never be broken by user-entered titles.
 */
export function invoiceFilename(title: string, spentOn: string, id: string, extension: string) {
  const slug = title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 50)
    .replace(/-+$/g, "");
  const date = /^\d{4}-\d{2}-\d{2}$/.test(spentOn) ? spentOn : "";
  const ext = /^[a-z0-9]{1,5}$/i.test(extension) ? extension.toLowerCase() : "bin";
  return `${["invoice", date, slug || id.slice(0, 8)].filter(Boolean).join("-")}.${ext}`;
}
