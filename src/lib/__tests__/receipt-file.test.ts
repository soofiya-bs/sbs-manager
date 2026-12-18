import { describe, expect, it } from "vitest";

import {
  detectReceiptKind,
  invoiceFilename,
  MAX_RECEIPT_BYTES,
  readReceiptField,
  receiptMimeFromPath,
} from "../receipt-file";

const bytes = (...values: number[]) => new Uint8Array(values) as Uint8Array<ArrayBuffer>;
const file = (data: Uint8Array<ArrayBuffer>, name = "x.bin", type = "application/octet-stream") =>
  new File([data], name, { type });

describe("receipt files", () => {
  it("detects allowed types from their content", () => {
    expect(detectReceiptKind(new TextEncoder().encode("%PDF-1.7 ..."))?.ext).toBe("pdf");
    expect(detectReceiptKind(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0))?.ext).toBe("png");
    expect(detectReceiptKind(bytes(0xff, 0xd8, 0xff, 0xe0))?.ext).toBe("jpg");
    expect(detectReceiptKind(new TextEncoder().encode("RIFF\0\0\0\0WEBPVP8 "))?.ext).toBe("webp");
  });

  it("rejects other content, whatever the file is called", async () => {
    expect(detectReceiptKind(new TextEncoder().encode("<html><script>"))).toBeNull();
    expect(detectReceiptKind(new TextEncoder().encode("RIFF\0\0\0\0WAVE"))).toBeNull();
    const disguised = file(new TextEncoder().encode("<svg onload=alert(1)>"), "receipt.pdf", "application/pdf");
    expect(await readReceiptField(disguised)).toBe("Upload a PDF, PNG, JPG or WebP file.");
  });

  it("treats an empty field as no file", async () => {
    expect(await readReceiptField(null)).toBeNull();
    expect(await readReceiptField("")).toBeNull();
    expect(await readReceiptField(file(new Uint8Array(), ""))).toBeNull();
  });

  it("enforces the size limit", async () => {
    const big = new Uint8Array(MAX_RECEIPT_BYTES + 1);
    big.set([0x25, 0x50, 0x44, 0x46, 0x2d]);
    expect(await readReceiptField(file(big))).toBe("Receipts must be 5 MB or smaller.");
  });

  it("returns the bytes and kind for a valid file", async () => {
    const result = await readReceiptField(file(bytes(0xff, 0xd8, 0xff, 0xdb, 1, 2), "photo.jpeg", "image/jpeg"));
    expect(result).toMatchObject({ kind: { ext: "jpg", mime: "image/jpeg" } });
  });

  it("maps stored paths back to a content type", () => {
    expect(receiptMimeFromPath("a/b.pdf")).toBe("application/pdf");
    expect(receiptMimeFromPath("a/b.html")).toBeNull();
  });
});

describe("invoiceFilename", () => {
  it("builds a readable name from the date and title", () => {
    expect(invoiceFilename("Cab to client office", "2026-12-16", "1a2b3c4d-0000", "PDF")).toBe(
      "invoice-2026-12-16-cab-to-client-office.pdf",
    );
  });

  it("keeps only safe characters so the download header cannot be broken", () => {
    const name = invoiceFilename('Café "lunch"\r\nX-Evil: 1; ₹500', "2026-12-16", "1a2b3c4d", "jpg");
    expect(name).toMatch(/^[a-z0-9.-]+$/);
    expect(name).toBe("invoice-2026-12-16-cafe-lunch-x-evil-1-500.jpg");
  });

  it("falls back to the id when the title has no usable characters", () => {
    expect(invoiceFilename("₹₹₹", "bad-date", "1a2b3c4d-ffff", "../exe")).toBe("invoice-1a2b3c4d.bin");
  });
});
