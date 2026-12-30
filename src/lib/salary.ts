import { useServerData } from "@/hooks/useServerData";

export interface SalaryCountry {
  currency: string;
  /** How much local money buys the same as 1 US dollar buys in the US. */
  ppp: number;
  /** Local money for 1 US dollar right now. Null when there is no rate we can trust. */
  rate: number | null;
}

export interface SalaryBase {
  refreshing: boolean;
  year: number | null;
  ratesAt: number | null;
  countries: Record<string, SalaryCountry>;
}

export const useSalaryBase = () => useServerData<SalaryBase>("/api/salary", 5 * 60_000);

/** The amount in the other country that buys the same things. */
export const samePower = (amount: number, from: SalaryCountry, to: SalaryCountry) => (amount / from.ppp) * to.ppp;

/** The amount at the exchange rate of the bank. */
export const atBank = (amount: number, from: SalaryCountry, to: SalaryCountry) => (from.rate && to.rate ? (amount / from.rate) * to.rate : null);

export const formatMoney = (value: number, currency: string) => {
  try {
    return new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", { style: "currency", currency, currencyDisplay: "narrowSymbol", maximumFractionDigits: 0 }).format(value);
  } catch {
    return `${currency} ${Math.round(value).toLocaleString("en-US")}`;
  }
};

/** 2500000 rupees -> "25 lakh". Easier to check than many zeros. */
export function inWords(value: number, currency: string) {
  const text = (n: number) => n.toLocaleString("en-IN", { maximumFractionDigits: 2 });
  if (currency === "INR") return value >= 1e7 ? `${text(value / 1e7)} crore` : value >= 1e5 ? `${text(value / 1e5)} lakh` : "";
  return value >= 1e6 ? `${text(value / 1e6)} million` : "";
}
