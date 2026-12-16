/** Quotes a CSV cell and neutralises spreadsheet formulas (CSV injection). Plain numbers pass through. */
export function csvCell(value: string | number) {
  let text = String(value);
  if (!/^-?\d+(\.\d+)?$/.test(text) && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}
