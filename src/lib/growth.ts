export const YEARS: Record<string, number> = { "2Y": 2, "3Y": 3, "5Y": 5 };

export const RANGE_WORDS: Record<string, string> = {
  "1W": "1 week", "1M": "1 month", "3M": "3 months", "6M": "6 months", "1Y": "1 year", "2Y": "2 years", "3Y": "3 years", "5Y": "5 years",
};

/** Total growth of several years as growth per year: 100% in 5 years is about 14.87% a year. */
export const perYear = (growth: number, years: number) => ((1 + growth / 100) ** (1 / years) - 1) * 100;

/** Short text for small buttons: "+8.2%", "+197%". */
export const shortPercent = (value: number) => {
  const text = value.toFixed(Math.abs(value) < 99.95 ? 1 : 0);
  return `${Number(text) > 0 ? "+" : ""}${Number(text) === 0 ? "0.0" : text}%`;
};

export const growthColor = (value: number) => (value < 0 ? "text-negative" : "text-positive");
