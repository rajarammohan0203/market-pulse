/** Jewellery bill: gold value + making charges, then GST on the total. */
export function goldBill(pricePerGram: number, grams: number, makingPercent: number, gstPercent: number) {
  const gold = pricePerGram * grams;
  const making = (gold * makingPercent) / 100;
  const gst = ((gold + making) * gstPercent) / 100;
  return { gold, making, gst, total: gold + making + gst };
}

/** Monthly investing at the start of each month, with a fixed yearly return. stepUp: % more each year. */
export function sip(monthly: number, yearlyPercent: number, years: number, stepUp = 0) {
  const months = Math.round(years * 12);
  const rate = yearlyPercent / 1200;
  let value = 0;
  let invested = 0;
  let pay = monthly;
  for (let month = 0; month < months; month++) {
    if (month > 0 && month % 12 === 0) pay *= 1 + stepUp / 100;
    invested += pay;
    value = (value + pay) * (1 + rate);
  }
  return { invested, value, gain: value - invested };
}

export function profit(buy: number, sell: number, quantity: number) {
  const amount = (sell - buy) * quantity;
  return { amount, percent: buy > 0 ? ((sell - buy) / buy) * 100 : 0 };
}

/** The new average price after buying more of the same share. Null when there are no shares. */
export function averagePrice(quantity: number, price: number, moreQuantity: number, morePrice: number) {
  const total = quantity + moreQuantity;
  const paid = quantity * price + moreQuantity * morePrice;
  return total > 0 ? { quantity: total, paid, average: paid / total } : null;
}

/** One amount that grew to another: how much is that per year? Null when it cannot be said. */
export function yearlyReturn(start: number, end: number, years: number) {
  return start > 0 && end > 0 && years > 0 ? ((end / start) ** (1 / years) - 1) * 100 : null;
}

// India, listed shares and equity mutual funds, since 23 July 2024. Not changed by the Budget of February 2026.
export const SHORT_TERM_TAX = 20;
export const LONG_TERM_TAX = 12.5;
export const LONG_TERM_FREE = 125_000; // for all long-term profits of one tax year together
const CESS = 4;

export function capitalGainsTax(gain: number, isLongTerm: boolean) {
  const free = isLongTerm ? Math.min(gain, LONG_TERM_FREE) : 0;
  const tax = ((gain - free) * (isLongTerm ? LONG_TERM_TAX : SHORT_TERM_TAX)) / 100;
  const cess = (tax * CESS) / 100;
  return { free, tax, cess, total: tax + cess, keep: gain - tax - cess };
}

/** A fixed deposit with interest every 3 months, after yearly tax on the interest, and in the money of today. */
export function realDeposit(amount: number, ratePercent: number, years: number, taxPercent: number, inflationPercent: number) {
  const yearly = (1 + ratePercent / 400) ** 4 - 1;
  const value = amount * (1 + yearly * (1 - taxPercent / 100)) ** years;
  return { bankSays: amount * (1 + yearly) ** years, value, today: value / (1 + inflationPercent / 100) ** years };
}

export const LONGEST = 60; // years
/** Taking money out each month, more each year because prices rise. Months until it is empty, or null when it lasts 60 years. */
export function moneyLasts(saved: number, monthly: number, yearlyPercent: number, inflationPercent: number) {
  let left = saved;
  let take = monthly;
  for (let month = 0; month < LONGEST * 12; month++) {
    if (month > 0 && month % 12 === 0) take *= 1 + inflationPercent / 100;
    if (left < take) return month;
    left = (left - take) * (1 + yearlyPercent / 1200);
  }
  return null;
}
