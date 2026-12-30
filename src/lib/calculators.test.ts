import { describe, expect, it } from "vitest";
import { averagePrice, capitalGainsTax, goldBill, moneyLasts, profit, realDeposit, sip, yearlyReturn } from "./calculators";
import { ASSETS, emptyAsset, topMovers } from "./market";
import { aboutAsset } from "./learn";

describe("calculators", () => {
  it("adds making charge and GST to gold", () => {
    expect(goldBill(10000, 10, 10, 3)).toEqual({ gold: 100000, making: 10000, gst: 3300, total: 113300 });
  });
  it("grows a SIP", () => {
    expect(sip(1000, 0, 1)).toEqual({ invested: 12000, value: 12000, gain: 0 });
    expect(Math.round(sip(5000, 12, 10).value)).toBe(1161695);
  });
  it("shows profit and loss", () => {
    expect(profit(100, 80, 10)).toEqual({ amount: -200, percent: -20 });
    expect(profit(0, 80, 1).percent).toBe(0);
  });
  it("grows a SIP that gets bigger each year", () => {
    expect(sip(1000, 0, 2, 10)).toEqual({ invested: 25200, value: 25200, gain: 0 });
    expect(sip(1000, 10, 0, 10)).toEqual({ invested: 0, value: 0, gain: 0 });
  });
  it("taxes the profit of shares", () => {
    expect(capitalGainsTax(200000, true)).toEqual({ free: 125000, tax: 9375, cess: 375, total: 9750, keep: 190250 });
    expect(capitalGainsTax(125000, true).total).toBe(0);
    expect(capitalGainsTax(100000, false)).toEqual({ free: 0, tax: 20000, cess: 800, total: 20800, keep: 79200 });
    expect(capitalGainsTax(0, true)).toEqual({ free: 0, tax: 0, cess: 0, total: 0, keep: 0 });
  });
  it("finds the new average price", () => {
    expect(averagePrice(10, 500, 10, 400)).toEqual({ quantity: 20, paid: 9000, average: 450 });
    expect(averagePrice(0, 0, 0, 0)).toBeNull();
  });
  it("finds the return per year", () => {
    expect(yearlyReturn(100, 121, 2)).toBeCloseTo(10);
    expect(yearlyReturn(100, 50, 1)).toBeCloseTo(-50);
    for (const [a, b, y] of [[0, 1, 1], [1, 0, 1], [1, 1, 0]]) expect(yearlyReturn(a, b, y)).toBeNull();
  });
  it("shows what a deposit is really worth", () => {
    const { bankSays, value, today } = realDeposit(100000, 7, 5, 20, 5);
    expect(Math.round(bankSays)).toBe(141478); // 100000 x 1.0175^20
    expect(value).toBeLessThan(bankSays);
    expect(today).toBeCloseTo(value / 1.05 ** 5);
    expect(realDeposit(100000, 0, 5, 20, 0)).toEqual({ bankSays: 100000, value: 100000, today: 100000 });
  });
  it("counts how long savings last", () => {
    expect(moneyLasts(1200, 100, 0, 0)).toBe(12);
    expect(moneyLasts(1200, 100, 0, 10)).toBe(12);
    expect(moneyLasts(2400, 100, 0, 10)).toBe(22); // 12 x 100, then 10 x 110
    expect(moneyLasts(50, 100, 5, 5)).toBe(0);
    expect(moneyLasts(1e7, 100, 8, 5)).toBeNull();
  });
});

it("finds the biggest moves and never mixes up and down", () => {
  const stocks = [3, -1, null, 0, 5].map((changePercent, i) => ({ ...emptyAsset(ASSETS[i]), changePercent }));
  const { gainers, losers } = topMovers(stocks, 3);
  expect(gainers.map((a) => a.changePercent)).toEqual([5, 3]);
  expect(losers.map((a) => a.changePercent)).toEqual([-1]);
});

it("explains every asset", () => {
  expect(ASSETS.filter((a) => !aboutAsset(emptyAsset(a))).map((a) => a.id)).toEqual([]);
});
