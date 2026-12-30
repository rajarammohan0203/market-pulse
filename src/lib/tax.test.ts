import { describe, expect, it } from "vitest";
import { TAX_RULES, germanTax, takeHome } from "./tax";
import { atBank, inWords, samePower } from "./salary";
import { TAXES } from "./economy";

const line = (country: string, gross: number, name: RegExp, options = {}) => takeHome(country, gross, options)!.lines.find((l) => name.test(l.name))?.amount ?? 0;

describe("take-home pay", () => {
  it("counts India's new tax regime", () => {
    expect(takeHome("IND", 12_75_000)!.net).toBe(12_75_000); // no tax up to ₹12.75 lakh salary
    expect(line("IND", 13_00_000, /tax/)).toBeCloseTo(26_000); // only the part above ₹12 lakh, plus cess
    expect(line("IND", 25_00_000, /tax/)).toBeCloseTo(319_800);
    expect(line("IND", 50_76_000, /tax/)).toBeCloseTo((300_000 + 0.3 * 26_00_000 + 1000) * 1.04); // just above ₹50 lakh: the surcharge is limited
    expect(line("IND", 1_00_00_000, /tax/)).toBeCloseTo((300_000 + 0.3 * 75_25_000) * 1.1 * 1.04);
    expect(line("IND", 12_00_000, /Provident/, { pf: true })).toBe(72_000);
  });
  it("matches official examples and hand calculations", () => {
    expect(2 * germanTax(75_681 / 2)).toBe(13_066); // PwC example for a couple, 2026
    expect(germanTax(12_348)).toBe(0);
    expect(line("HKG", 480_000, /Salaries/)).toBeCloseTo(35_890); // income of the example of the Hong Kong tax office
    expect(line("SGP", 134_600, /tax/)).toBeCloseTo(9990); // PwC example
    expect(line("USA", 100_000, /Federal/)).toBeCloseTo(13_170);
    expect(line("USA", 100_000, /Social/)).toBeCloseTo(7650);
    expect(line("GBR", 60_000, /Income/)).toBeCloseTo(11_432);
    expect(line("GBR", 60_000, /National/)).toBeCloseTo(3210.6);
    expect(line("GBR", 125_140, /Income/)).toBeCloseTo(42_516); // no personal allowance any more
    expect(line("AUS", 100_000, /Income/)).toBeCloseTo(20_520);
    expect(line("CAN", 200_000, /Pension/)).toBeCloseTo(4646.45 + 1123.07); // the yearly maximum
    expect(line("NZL", 200_000, /ACC/)).toBeCloseTo(2741.22); // the yearly maximum
    expect(line("IRL", 50_000, /Income/)).toBeCloseTo(7200);
    // Netherlands 2026, by hand from the tables of Belastingdienst.
    expect(line("NLD", 9000, /tax/)).toBe(0); // the credits are higher than the tax
    expect(line("NLD", 45_592, /tax/)).toBeCloseTo(38_883 * 0.3575 + 6709 * 0.3756 - (3115 - 15_856 * 0.06398) - (5300 + 19_747 * 0.0195));
    expect(line("NLD", 140_000, /tax/)).toBeCloseTo(38_883 * 0.3575 + 39_543 * 0.3756 + 61_574 * 0.495); // no credits any more
    expect(takeHome("ARE", 300_000)).toEqual({ lines: [], net: 300_000 });
  });
  it("never takes more than the salary, and a much higher salary always leaves more", () => {
    for (const country of Object.keys(TAX_RULES)) {
      let last = -1;
      for (let gross = 100; gross < 1e9; gross *= 1.1) {
        const pay = takeHome(country, gross)!;
        expect(pay.lines.every((l) => l.amount > 0 && Number.isFinite(l.amount)), `${country} ${gross}`).toBe(true);
        expect(pay.net, `${country} ${gross}`).toBeGreaterThan(last);
        expect(pay.net).toBeLessThanOrEqual(gross);
        last = pay.net;
      }
      expect(takeHome(country, 0)).toEqual({ lines: [], net: 0 });
    }
  });
  it("says that it does not know, instead of guessing", () => {
    for (const country of ["FRA", "constructor", "", "__proto__"]) expect(takeHome(country, 1000)).toBeNull();
    for (const gross of [NaN, -1, Infinity]) expect(takeHome("IND", gross)).toBeNull();
  });
  it("has believable tax rates for the map", () => {
    expect(Object.keys(TAXES).length).toBeGreaterThan(120);
    for (const [code, t] of Object.entries(TAXES)) for (const rate of [t.incomeTax, t.vat, t.companyTax]) expect(rate === null || (rate! >= 0 && rate! <= 65), code).toBe(true);
    expect(TAXES.IND).toEqual({ incomeTax: 39, vat: 18, companyTax: 25.2 });
    expect(TAXES.ARE.incomeTax).toBe(0);
  });
});

describe("salary in another country", () => {
  const india = { currency: "INR", ppp: 20, rate: 94 };
  const us = { currency: "USD", ppp: 1, rate: 1 };
  it("compares buying power and bank rate", () => {
    expect(samePower(12_00_000, india, us)).toBe(60_000);
    expect(samePower(60_000, us, india)).toBe(12_00_000);
    expect(atBank(94_000, india, us)).toBe(1000);
    expect(atBank(94_000, india, { ...us, rate: null })).toBeNull();
  });
  it("writes big numbers in words", () => {
    expect([inWords(25_00_000, "INR"), inWords(1_25_00_000, "INR"), inWords(9000, "INR"), inWords(1_500_000, "USD")]).toEqual(["25 lakh", "1.25 crore", "", "1.5 million"]);
  });
});
