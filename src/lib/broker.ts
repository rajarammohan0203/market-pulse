import { Sheet, SheetError } from "@/lib/sheet";
import { Holding, currentId } from "@/lib/stocks";

// A holdings file of Zerodha, Groww or another broker -> our own list.
// The brokers do not publish how their files look, so we search for the title row instead of counting columns.

export interface IsinList { stocks: Record<string, string>; funds: Record<string, number> }
export interface FoundHolding extends Holding { name: string }
export interface BrokerFile {
  found: FoundHolding[];
  /** In the file, but we could not use it. */
  skipped: { name: string; why: string }[];
}

const TITLES = {
  isin: /^isin/, symbol: /^(symbol|instrument|trading ?symbol)/, name: /^(stock|scheme|company|security|fund) ?name|^name/,
  quantity: /^(quantity available|qty\.?$|quantity$|units$|total quantity|net qty|holding quantity|available quantity)/,
  price: /^(average|avg\.?) ?(buy|buying|purchase)? ?(price|cost|nav)/,
};
const PLEDGED = /^quantity pledged/;

const toNumber = (text = "") => {
  const n = Number(text.replace(/[₹,\s]/g, ""));
  return text && Number.isFinite(n) ? n : null;
};

function columnsOf(row: string[]) {
  const titles = row.map((t) => t.toLowerCase().replace(/\s+/g, " ").trim());
  const find = (pattern: RegExp) => titles.findIndex((t) => pattern.test(t));
  const at = { isin: find(TITLES.isin), symbol: find(TITLES.symbol), name: find(TITLES.name), quantity: find(TITLES.quantity), price: find(TITLES.price) };
  const pledged = titles.flatMap((t, i) => (PLEDGED.test(t) ? [i] : []));
  return at.quantity >= 0 && at.price >= 0 && (at.isin >= 0 || at.symbol >= 0) ? { ...at, pledged } : null;
}

export function findHoldings(sheets: Sheet[], list: IsinList): BrokerFile {
  const symbols = new Set(Object.values(list.stocks));
  const found = new Map<string, FoundHolding>();
  const skipped = new Map<string, string>();
  let hasTitles = false;
  for (const rows of sheets) {
    const top = rows.slice(0, 60).findIndex((row) => columnsOf(row));
    if (top < 0) continue;
    hasTitles = true;
    const at = columnsOf(rows[top])!;
    const here = new Map<string, FoundHolding>();
    for (const row of rows.slice(top + 1)) {
      const isin = (row[at.isin] ?? "").toUpperCase();
      const symbol = (row[at.symbol] ?? "").toUpperCase().replace(/-(EQ|BE|BZ|SM|ST)$/, "");
      const name = row[at.name] || row[at.symbol] || isin;
      const free = toNumber(row[at.quantity]);
      if (!name || free === null) continue; // an empty line, or a total
      const quantity = free + at.pledged.reduce((sum, i) => sum + (toNumber(row[i]) ?? 0), 0);
      const buyPrice = toNumber(row[at.price]) ?? 0;
      const hit = Object.prototype.hasOwnProperty.call(list.stocks, isin) ? list.stocks[isin] : symbols.has(symbol) ? symbol : null;
      const id = hit ? currentId(`${hit}.NS`) : Object.prototype.hasOwnProperty.call(list.funds, isin) ? `${list.funds[isin]}.MF` : null;
      if (quantity <= 0) continue;
      if (!id) { skipped.set(name, "not found on NSE or in the AMFI list"); continue; }
      if (buyPrice <= 0) { skipped.set(name, "no buy price in the file"); continue; }
      const old = here.get(id);
      const total = quantity + (old?.quantity ?? 0);
      here.set(id, { id, name, quantity: total, buyPrice: (quantity * buyPrice + (old ? old.quantity * old.buyPrice : 0)) / total });
    }
    // Zerodha repeats everything on a sheet called "Combined", so the first sheet with a share wins.
    for (const [id, holding] of here) if (!found.has(id)) found.set(id, holding);
  }
  if (!hasTitles) throw new SheetError("We found no list of holdings in this file. It needs columns such as ISIN or Symbol, Quantity, and Average price.");
  return { found: [...found.values()], skipped: [...skipped].map(([name, why]) => ({ name, why })) };
}

/** The same share at two brokers: add the shares and use the average price. */
export function addTogether(old: Holding | undefined, next: Holding): Holding {
  if (!old?.quantity) return next;
  const quantity = old.quantity + next.quantity;
  return { id: next.id, quantity, buyPrice: (old.quantity * old.buyPrice + next.quantity * next.buyPrice) / quantity };
}
