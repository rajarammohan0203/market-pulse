// Reads a CSV or Excel (.xlsx) file inside the browser. Nothing is sent anywhere.
// An .xlsx file is a zip with XML inside, and browsers can unpack that without an extra package.

export type Sheet = string[][];
const MAX_FILE = 5_000_000;
const MAX_PART = 30_000_000; // a small zip can hide a huge file
const MAX_ROWS = 20_000;

export class SheetError extends Error {}

export function readCsv(text: string): Sheet {
  const rows: Sheet = [];
  let row: string[] = [];
  let cell = "";
  let isQuoted = false;
  const endRow = () => { row.push(cell.trim()); rows.push(row); row = []; cell = ""; };
  for (let i = 0; i < text.length && rows.length < MAX_ROWS; i++) {
    const c = text[i];
    if (isQuoted) {
      if (c !== '"') cell += c;
      else if (text[i + 1] === '"') { cell += '"'; i++; } else isQuoted = false;
    } else if (c === '"') isQuoted = true;
    else if (c === "," || c === "\t") { row.push(cell.trim()); cell = ""; }
    else if (c === "\n") endRow();
    else if (c !== "\r") cell += c;
  }
  if (cell || row.length) endRow();
  return rows;
}

async function unpack(bytes: Uint8Array): Promise<string> {
  if (typeof DecompressionStream === "undefined") throw new SheetError("This browser is too old for Excel files. Please use a CSV file.");
  const stream = new DecompressionStream("deflate-raw");
  const reader = stream.readable.getReader();
  const writer = stream.writable.getWriter();
  // Not awaited: the reading below makes room for the writing. A damaged file also stops the reading, with an error.
  writer.write(bytes as unknown as BufferSource).catch(() => {});
  writer.close().catch(() => {});
  const decoder = new TextDecoder();
  let text = "";
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    size += value.length;
    if (size > MAX_PART) { reader.cancel().catch(() => {}); throw new SheetError("This file is too big."); }
    text += decoder.decode(value, { stream: true });
  }
}

/** The files inside a zip, by name. */
function openZip(buffer: ArrayBuffer) {
  const view = new DataView(buffer);
  let end = buffer.byteLength - 22;
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new SheetError("This file is damaged.");
  const files = new Map<string, () => Promise<string>>();
  let at = view.getUint32(end + 16, true);
  for (let left = view.getUint16(end + 10, true); left > 0 && view.getUint32(at, true) === 0x02014b50; left--) {
    const method = view.getUint16(at + 10, true);
    const size = view.getUint32(at + 20, true);
    const nameLength = view.getUint16(at + 28, true);
    const start = view.getUint32(at + 42, true);
    const name = new TextDecoder().decode(new Uint8Array(buffer, at + 46, nameLength));
    files.set(name, async () => {
      const from = start + 30 + view.getUint16(start + 26, true) + view.getUint16(start + 28, true);
      const bytes = new Uint8Array(buffer, from, size);
      return method === 0 ? new TextDecoder().decode(bytes) : unpack(bytes);
    });
    at += 46 + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
  }
  return files;
}

const parse = (xml: string) => new DOMParser().parseFromString(xml, "application/xml");
const tags = (node: Document | Element, name: string) => [...node.getElementsByTagNameNS("*", name)];
const textIn = (node: Element) => tags(node, "t").map((t) => t.textContent ?? "").join("");

/** "C12" -> 2 */
const columnOf = (ref: string) => [...ref.replace(/\d+$/, "")].reduce((sum, c) => sum * 26 + c.charCodeAt(0) - 64, 0) - 1;

async function readXlsx(buffer: ArrayBuffer): Promise<Sheet[]> {
  const files = openZip(buffer);
  const words = files.has("xl/sharedStrings.xml") ? tags(parse(await files.get("xl/sharedStrings.xml")!()), "si").map(textIn) : [];
  const names = [...files.keys()].filter((n) => /^xl\/worksheets\/[^/]+\.xml$/.test(n)).sort((a, b) => a.localeCompare(b, "en", { numeric: true })).slice(0, 20);
  if (!names.length) throw new SheetError("This is not an Excel file.");
  const sheets: Sheet[] = [];
  for (const name of names) {
    sheets.push(tags(parse(await files.get(name)!()), "row").slice(0, MAX_ROWS).map((row) => {
      const cells: string[] = [];
      tags(row, "c").forEach((cell, i) => {
        const column = columnOf(cell.getAttribute("r") ?? "");
        const value = tags(cell, "v")[0]?.textContent ?? "";
        const type = cell.getAttribute("t");
        const place = column >= 0 && column < 200 ? column : i;
        cells[place] = (type === "s" ? words[Number(value)] ?? "" : type === "inlineStr" ? textIn(cell) : value).trim();
      });
      return Array.from(cells, (c) => c ?? "");
    }));
  }
  return sheets;
}

export async function readSheets(buffer: ArrayBuffer): Promise<Sheet[]> {
  if (buffer.byteLength > MAX_FILE) throw new SheetError("This file is too big. A holdings file is usually very small.");
  const start = new Uint8Array(buffer.slice(0, 4));
  if (start[0] === 0xd0 && start[1] === 0xcf) throw new SheetError("This is an old Excel file (.xls), or it has a password. Open it, save it as .xlsx or CSV, and try again.");
  if (start[0] === 0x25 && start[1] === 0x50) throw new SheetError("This is a PDF. Please download the Excel or CSV file.");
  if (start[0] !== 0x50 || start[1] !== 0x4b) return [readCsv(new TextDecoder().decode(buffer).replace(/^\uFEFF/, ""))];
  try {
    return await readXlsx(buffer);
  } catch (err) {
    throw err instanceof SheetError ? err : new SheetError("This file is damaged.");
  }
}
