import { expect, it } from "vitest";
import { ASSETS, emptyAsset } from "./market";
import { aboutAsset } from "./learn";
import { SECTORS, US_ETF_GROUPS, US_SECTORS, sectorDay } from "./sectors";

it("puts all 100 companies in a known sector, with no id used twice", () => {
  const stocks = ASSETS.filter((a) => a.category === "stocks");
  expect(stocks).toHaveLength(100);
  expect(stocks.filter((a) => !SECTORS.some((s) => s.id === a.sector))).toEqual([]);
  expect(SECTORS.filter((s) => !stocks.some((a) => a.sector === s.id))).toEqual([]);
  expect(new Set(ASSETS.map((a) => a.id)).size).toBe(ASSETS.length);
});

it("has the S&P 100, 31 other companies and 65 funds, each in a known group and with an explanation", () => {
  const groups = [...US_SECTORS, ...US_ETF_GROUPS];
  const list = ASSETS.filter((a) => a.category === "us-stocks");
  expect(list.filter((a) => a.sector!.startsWith("etf-"))).toHaveLength(65);
  expect(list).toHaveLength(196);
  expect(list.filter((a) => a.sector === "storage").map((a) => a.symbol)).toEqual(["MU", "SNDK", "005930", "SKHY", "WDC", "STX", "P", "NTAP"]);
  expect(list.filter((a) => a.unit !== "$").map((a) => a.id)).toEqual(["samsung"]);
  expect(list.filter((a) => a.sector === "space")).toHaveLength(13);
  expect(list.find((a) => a.name === "Anthropic")).toMatchObject({ id: "us-ant", sector: "chips" });
  expect(list.filter((a) => !groups.some((g) => g.id === a.sector))).toEqual([]);
  expect(groups.filter((g) => !list.some((a) => a.sector === g.id))).toEqual([]);
  expect(list.filter((a) => aboutAsset(emptyAsset(a)).length < 10)).toEqual([]);
});

it("works out the average change and skips missing prices", () => {
  const stocks = [2, -1, null, 0].map((changePercent, i) => ({ ...emptyAsset(ASSETS[i]), changePercent }));
  const day = sectorDay(stocks);
  expect(day).toMatchObject({ count: 4, up: 1, down: 1 });
  expect(day.average).toBeCloseTo(1 / 3);
  expect(sectorDay([]).average).toBeNull();
});
