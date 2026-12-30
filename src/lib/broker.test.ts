import { deflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import list from "@/data/isin.json";
import { IsinList, addTogether, findHoldings } from "@/lib/broker";
import { readCsv, readSheets } from "@/lib/sheet";

const lists = list as unknown as IsinList;
const bytes = (text: string) => new Uint8Array(new TextEncoder().encode(text)).buffer;

/** A small real zip, as Excel makes it. */
function zip(files: Record<string, string>, isPacked = true): ArrayBuffer {
  const parts: Buffer[] = [];
  const index: Buffer[] = [];
  let at = 0;
  for (const [name, text] of Object.entries(files)) {
    const data = isPacked ? deflateRawSync(Buffer.from(text)) : Buffer.from(text);
    const head = Buffer.alloc(30);
    head.writeUInt32LE(0x04034b50, 0); head.writeUInt16LE(isPacked ? 8 : 0, 8); head.writeUInt32LE(data.length, 18); head.writeUInt16LE(name.length, 26);
    const entry = Buffer.alloc(46);
    entry.writeUInt32LE(0x02014b50, 0); entry.writeUInt16LE(isPacked ? 8 : 0, 10); entry.writeUInt32LE(data.length, 20); entry.writeUInt16LE(name.length, 28); entry.writeUInt32LE(at, 42);
    parts.push(head, Buffer.from(name), data);
    index.push(entry, Buffer.from(name));
    at += 30 + name.length + data.length;
  }
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(Object.keys(files).length, 10); end.writeUInt32LE(at, 16);
  const all = Buffer.concat([...parts, ...index, end]);
  return new Uint8Array(all).buffer;
}
const NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"';
const sheet = (rows: (string | number)[][], from = 0) => `<worksheet ${NS}><sheetData>${rows.map((row, r) => `<row>${row.map((v, c) => (v === "" ? "" : `<c r="${String.fromCharCode(65 + from + c)}${r + 1}" ${typeof v === "string" ? 't="inlineStr"' : ""}>${typeof v === "string" ? `<is><t>${v}</t></is>` : `<v>${v}</v>`}</c>`)).join("")}</row>`).join("")}</sheetData></worksheet>`;

const TITLES = ["Symbol", "ISIN", "Sector", "Quantity Available", "Quantity Discrepant", "Quantity Long Term", "Quantity Pledged (Margin)", "Quantity Pledged (Loan)", "Average Price", "Previous Closing Price"];
const shares = [["Client ID", "AB1234"], [""], TITLES, ["HDFCBANK", "INE040A01034", "BANKS", 10, 0, 10, 5, 0, 1500.5, 1600], ["NIFTYBEES", "INF204KB14I2", "ETF", 20, 0, 0, 0, 0, 200, 280], ["GONE", "INE000X01011", "", 3, 0, 0, 0, 0, 10, 0]];
const funds = [["Symbol", "ISIN", "Instrument Type", "Quantity Available", "Average Price"], ["PARAG PARIKH FLEXI CAP FUND - DIRECT PLAN", "INF879O01027", "Equity", 12.345, 80]];

describe("holdings file of a broker", () => {
  it("reads an Excel file like the one of Zerodha, with pledged shares, funds and the repeated sheet", async () => {
    const file = zip({ "xl/workbook.xml": "<x/>", "xl/worksheets/sheet1.xml": sheet(shares, 1), "xl/worksheets/sheet2.xml": sheet(funds), "xl/worksheets/sheet10.xml": sheet(shares) });
    const { found, skipped } = findHoldings(await readSheets(file), lists);
    expect(found).toEqual([
      { id: "hdfcbank", name: "HDFCBANK", quantity: 15, buyPrice: 1500.5 },
      { id: "NIFTYBEES.NS", name: "NIFTYBEES", quantity: 20, buyPrice: 200 },
      { id: "122639.MF", name: "PARAG PARIKH FLEXI CAP FUND - DIRECT PLAN", quantity: 12.345, buyPrice: 80 },
    ]);
    expect(skipped).toEqual([{ name: "GONE", why: "not found on NSE or in the AMFI list" }]);
  });
  it("reads shared words and files without packing", async () => {
    const words = `<sst ${NS}>${["Stock Name", "ISIN", "Quantity", "Average buy price", "Natco &amp; Co", "INE987B01026"].map((w) => `<si><t>${w}</t></si>`).join("")}</sst>`;
    const rows = `<worksheet ${NS}><sheetData><row><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="C1" t="s"><v>2</v></c><c r="D1" t="s"><v>3</v></c></row><row><c r="A2" t="s"><v>4</v></c><c r="B2" t="s"><v>5</v></c><c r="C2"><v>7</v></c><c r="D2"><v>900.25</v></c></row></sheetData></worksheet>`;
    const { found } = findHoldings(await readSheets(zip({ "xl/sharedStrings.xml": words, "xl/worksheets/sheet1.xml": rows }, false)), lists);
    expect(found).toEqual([{ id: "NATCOPHARM.NS", name: "Natco & Co", quantity: 7, buyPrice: 900.25 }]);
  });
  it("reads a CSV like the one of Kite, with quotes and Indian numbers", async () => {
    const csv = '\uFEFF"Instrument","Qty.","Avg. cost","LTP"\r\n"TCS","1,200","₹2,500.50","3000"\r\n"KTKBANK-BE","5","200","210"\r\n"INFY","3","0","1"\r\n"ITC","0","5","1"\r\n"Total","","",""\r\n';
    const { found, skipped } = findHoldings(await readSheets(bytes(csv)), lists);
    expect(found.map((h) => [h.id, h.quantity, h.buyPrice])).toEqual([["tcs", 1200, 2500.5], ["KTKBANK.NS", 5, 200]]);
    expect(skipped).toEqual([{ name: "INFY", why: "no buy price in the file" }]);
  });
  it("adds two lines of the same share, with the average price", async () => {
    expect(findHoldings([readCsv("Symbol,Quantity,Average Price\nTCS,10,100\nTCS,30,200")], lists).found).toEqual([{ id: "tcs", name: "TCS", quantity: 40, buyPrice: 175 }]);
    expect(addTogether({ id: "tcs", quantity: 10, buyPrice: 100 }, { id: "tcs", quantity: 30, buyPrice: 200 })).toEqual({ id: "tcs", quantity: 40, buyPrice: 175 });
    expect(addTogether({ id: "tcs", quantity: 0, buyPrice: 0 }, { id: "tcs", quantity: 3, buyPrice: 2 }).quantity).toBe(3);
  });
  it("explains files that it cannot use", async () => {
    await expect(readSheets(bytes("%PDF-1.7"))).rejects.toThrow(/PDF/);
    await expect(readSheets(new Uint8Array([0xd0, 0xcf, 0x11, 0xe0]).buffer)).rejects.toThrow(/password/);
    await expect(readSheets(bytes("PK\u0003\u0004 broken"))).rejects.toThrow(/damaged/);
    await expect(readSheets(zip({ "a.txt": "x" }))).rejects.toThrow(/not an Excel/);
    await expect(readSheets(new ArrayBuffer(5_000_001))).rejects.toThrow(/too big/);
    await expect(readSheets(zip({ "xl/worksheets/sheet1.xml": " ".repeat(31_000_000) }))).rejects.toThrow(/too big/); // a zip bomb
    for (const text of ["", "a,b\n1,2", "\0\0\0", "Symbol,Name\nTCS,x"]) expect(() => findHoldings([readCsv(text)], lists)).toThrow(/no list of holdings/);
  });
  it("is not fooled by strange names", () => {
    const { found } = findHoldings([readCsv("Symbol,ISIN,Quantity,Average Price\n__proto__,constructor,1,1\ntoString,__PROTO__,1,1\n<b>x</b>,,1,1\nTCS,INE467B01029,1e999,5\nTCS,INE467B01029,-4,5")], lists);
    expect(found).toEqual([]);
  });
});
