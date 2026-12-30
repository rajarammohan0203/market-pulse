import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { Toaster } from "sonner";
import Index from "./Index";

const price = (value: number, more = {}) => ({ price: value, change: 0, changePercent: 0, fetchedAt: Date.now(), stale: false, ...more });

const fund = (code: number, name: string) => ({
  code, name, plan: "Direct", house: "X", category: "Flexi Cap Fund", size: 147064, nav: 95.64, navTime: Date.UTC(2026, 11, 24), dayChange: -0.71,
  returns: { "1M": 1, "3M": 2, "6M": 3, "1Y": 4, "3Y": 72.8, "5Y": null },
});
const fundChart = (url: string) => {
  const codes = new URL(url, "http://x").searchParams.get("codes")!.split(",").map(Number);
  return {
    start: Date.UTC(2023, 11, 24), isFull: true, youngest: null, funds: codes.map((c) => fund(c, `Fund ${c}`)),
    rows: [{ time: Date.UTC(2023, 11, 24), values: codes.map(() => 0) }, { time: Date.UTC(2026, 11, 24), values: codes.map((_, i) => (i ? -10 : 72.8)) }],
  };
};

const economy = {
  refreshing: false, checkedAt: Date.now(), us: [{ time: "10 years", yield: 5.02 }],
  india: { repo: 5.75, crr: 3, slr: 18, tbill91: 6.1, deposit: [6, 7.15], bondsDate: Date.UTC(2026, 11, 24), source: "RBI", bonds: [{ year: new Date().getFullYear() + 10, coupon: 6.94, yield: 7.27 }] },
};
const world = {
  refreshing: false, year: 2026, hasGold: true, world: { gdp: 128e12, gold: 37162 },
  countries: {
    IND: { gdp: 4.06e12, growth: 7, perPerson: 2750, inflation: 5, gold: 880.58, goldMonth: "2026-10", goldYear: 0.4, goldLast: 0 },
    USA: { gdp: 32.6e12, growth: 2.3, gold: 8133.5, goldMonth: "2026-11", goldYear: 0, goldLast: 0 },
    TUR: { gdp: 1.6e12, growth: -1, gold: 730, goldMonth: "2026-11", goldYear: -74.3, goldLast: -66.5 },
    G163: { gdp: 18e12 },
  },
};

const alerts = [
  { id: "news:1", kind: "war", title: "Big war news", link: "https://www.bbc.com/a", source: "BBC", time: Date.now() - 60_000 },
  { id: "fall:infy:1", kind: "fall", title: "Infosys fell 12.0% in one day", assetId: "infy", source: "Yahoo Finance", time: Date.now() - 120_000 },
  { id: "x", kind: "something-new", title: "A kind this page does not know", page: "bonds", source: "RBI", time: Date.now() - 180_000 },
];
const news = Array.from({ length: 30 }, (_, i) => ({ title: `Story ${i}`, link: `https://www.livemint.com/${i}`, source: "Mint", time: Date.now() - i * 3600_000, topics: i % 2 ? ["markets"] : ["ai", "chips"], ...(i === 5 ? { also: [{ source: "BBC", link: "https://www.bbc.com/5" }], summary: "What happened in story five" } : {}), ...(i === 29 ? { official: true, isDay: true, source: "RBI", link: "https://www.rbi.org.in/29", topics: ["banks"] } : {}) }));

const myNews = {
  refreshing: false,
  items: [
    { title: "TCS wins a large order", link: "https://nsearchives.nseindia.in/corporate/TCS_1.pdf", source: "NSE", time: Date.now() - 60_000, tag: "deal", isBig: true, ids: ["tcs"] },
    { title: "A quiet day for Infosys", link: "https://www.livemint.com/q", source: "Mint", time: Date.now() - 120_000, tag: "news", isBig: false, ids: ["infy"] },
    { title: "News of a company that was deleted", link: "https://www.livemint.com/z", source: "Mint", time: Date.now(), tag: "new-kind", isBig: true, ids: ["wipro"] },
  ],
  dates: [{ id: "infy", date: Date.now() + 9 * 86400_000, kind: "results", title: "Quarterly results", source: "Yahoo Finance", link: null, isEstimate: true }],
  results: { tcs: { currency: "INR", quarters: [{ end: Date.UTC(2026, 8, 30), profit: 120e9, before: 100e9 }, { end: Date.UTC(2026, 5, 30), profit: -5e9, before: 100e9 }] } },
};

beforeEach(() => {
  localStorage.clear();
  window.location.hash = "";
  vi.stubGlobal("scrollTo", vi.fn());
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal("fetch", vi.fn(async (url: string) => Response.json(
    url.includes("funds/search") ? { similar: false, items: [{ code: 118989, name: "HDFC Mid Cap Fund", plan: "Direct", house: "HDFC", category: "Mid Cap Fund", nav: 230.81 }] }
      : url.includes("funds/chart") ? fundChart(url)
      : url.includes("/api/funds") ? { refreshing: false, expected: 120, funds: { 122639: fund(122639, "Parag Parikh Flexi Cap Fund") } }
      : url.includes("/api/alerts") ? { refreshing: false, alerts } : url.includes("/api/news") ? { refreshing: false, items: news }
      : url.includes("/api/salary") ? { refreshing: false, year: 2026, ratesAt: Date.now(), countries: { IND: { currency: "INR", ppp: 20, rate: 94 }, USA: { currency: "USD", ppp: 1, rate: 1 }, FRA: { currency: "EUR", ppp: 0.7, rate: null } } }
      : url.includes("/api/stocks/news") ? myNews
      : url.includes("/api/economy") ? economy : url.includes("/api/world") ? world
      : url.includes("/api/returns/") ? { returns: { "1W": -1.5, "1M": 2, "3M": 3, "1Y": 10, "2Y": 21, "3Y": 40, "5Y": null } }
      : url.includes("market=US") ? { similar: false, items: [{ id: "SHOP.US", symbol: "SHOP", name: "Shopify", exchange: "NASDAQ" }] }
      : url.includes("stocks/search") ? { similar: false, items: [{ id: "KTKBANK.NS", symbol: "KTKBANK", name: "Karnataka Bank", exchange: "NSE" }] }
      : url.includes("/api/stocks?") ? { refreshing: false, assets: { "KTKBANK.NS": price(270, { name: "Karnataka Bank" }), "SHOP.US": price(160, { name: "Shopify" }) } }
      : url.includes("chart-data")
      ? { points: [{ time: 1, price: 1 }, { time: 2, price: 2 }], growth: 100, isFull: !url.includes("5Y"), low: 1, high: 2 }
      : { updatedAt: Date.now(), refreshing: false, assets: { xau: price(13361), xau22k: price(12248), "niftybank": price(55000, { changePercent: 0.4 }), "usd-inr": price(92.93), tcs: price(2474.9, { changePercent: -1.5, pe: 17.3, marketCap: 8954403880960 }), infy: price(1083.5, { changePercent: 2, week52Low: 980.4, week52High: 1728 }), nifty50: price(25280, { stale: true }), dax: price(26305), sp500: price(6900, { marketState: "PRE" }), "us-aapl": price(345.67, { changePercent: 1, pe: 38.5, marketCap: 5.02e12 }), "us-qqq": price(680.84, { changePercent: -0.5, marketCap: 4.62e11, fee: 0.18 }) } },
  )));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const openTab = (name: string) => fireEvent.click(screen.getAllByRole("button", { name: (text) => text.replace(/\s*\d+ new$/, "") === name })[0]);

it("shows real, old and missing prices honestly", async () => {
  render(<Index />);
  expect((await screen.findAllByText("₹12,248")).length).toBeGreaterThan(0);
  expect(screen.getAllByText("0.00%").length).toBeGreaterThan(0);
  expect(screen.getByText("Old price")).toBeInTheDocument();
  expect(screen.getAllByText("Unavailable").length).toBeGreaterThan(0);
});

it("opens every tab, even when prices are missing", async () => {
  render(<Index />);
  await screen.findAllByText("₹12,248");
  openTab("Currencies");
  expect(screen.getByText("₹92.93")).toBeInTheDocument();
  openTab("Global Indices");
  expect(screen.getAllByText("26,305").length).toBeGreaterThan(0);
  expect(screen.getAllByLabelText("Flag of Germany").length).toBeGreaterThan(0);
  fireEvent.click(screen.getByText("Last Traded"));
  openTab("Fuel");
  expect(screen.getByText("Petrol")).toBeInTheDocument();
  openTab("Watchlist & Alerts");
  expect(await screen.findByText("No price alerts set")).toBeInTheDocument();
  openTab("Market News");
  expect(await screen.findByText("Story 1")).toBeInTheDocument();
  openTab("Learn");
  expect(await screen.findByText("Term insurance")).toBeInTheDocument();
  for (const [tab, title] of [["Arbitrage funds", "Arbitrage funds in 5 minutes"], ["Diversify", "How to diversify your portfolio"]]) {
    fireEvent.click(screen.getByRole("button", { name: tab }));
    expect(screen.getByText(title)).toBeInTheDocument();
  }
  fireEvent.click(await screen.findByRole("button", { name: "Market words" }));
  expect(screen.getByText("P/E ratio")).toBeInTheDocument();
  openTab("Calculators");
  expect(await screen.findByText("Gold jewellery bill")).toBeInTheDocument();
});

it("explains a stock when you open it", async () => {
  render(<Index />);
  await screen.findAllByText("₹12,248");
  openTab("Indian Stocks");
  fireEvent.click(screen.getByRole("button", { name: "TCS" }));
  expect(await screen.findByText("What is this?")).toBeInTheDocument();
  expect(screen.getByText("₹8.95 lakh crore")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Add to watchlist" }));
  expect(screen.getByText("In your watchlist")).toBeInTheDocument();
});

it("searches all markets from the dashboard", async () => {
  render(<Index />);
  await screen.findAllByText("₹12,248");
  fireEvent.change(screen.getByLabelText("Search"), { target: { value: "infosys" } });
  expect(screen.getByText("₹1,083.5")).toBeInTheDocument();
  expect(screen.queryByText("₹12,248")).not.toBeInTheDocument();
});

it("says Offline when the server cannot be reached", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(fetch).mockRejectedValue(new Error("network"));
  render(<Index />);
  expect(await screen.findByText("Offline")).toBeInTheDocument();
});

it("finds a new company, adds it with the buy price, and remembers it", async () => {
  const { unmount } = render(<Index />);
  await screen.findAllByText("₹12,248");
  fireEvent.click(screen.getByRole("button", { name: "Add stock" }));
  fireEvent.change(await screen.findByPlaceholderText(/Natco/), { target: { value: "karnataka" } });
  fireEvent.click(await screen.findByRole("button", { name: /Karnataka Bank/ }));
  fireEvent.change(await screen.findByLabelText("Shares you bought"), { target: { value: "10" } });
  expect(screen.getByText(/fill both boxes/)).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Price for one share (₹)"), { target: { value: "250" } });
  expect(await screen.findByText("₹200 (+8.00%)")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Add to My stocks" }));
  expect((await screen.findAllByText("+₹200 (+8.00%)")).length).toBe(2); // the row and the total
  expect(window.location.hash).toBe("#my-stocks");
  unmount();

  render(<Index />);
  expect((await screen.findAllByText("+₹200 (+8.00%)")).length).toBe(2);
  fireEvent.click(screen.getByRole("button", { name: "Edit Karnataka Bank" }));
  expect(await screen.findByLabelText("Shares you bought")).toHaveValue(10);
  fireEvent.click(screen.getByRole("button", { name: "Remove" }));
  expect(screen.queryByText("Karnataka Bank")).not.toBeInTheDocument();
});

it("deletes a stock, and Undo brings it back to the same place", async () => {
  localStorage.setItem("my-stocks", JSON.stringify([{ id: "tcs", quantity: 1, buyPrice: 2000 }, { id: "infy", quantity: 0, buyPrice: 0 }]));
  window.location.hash = "my-stocks";
  render(<><Index /><Toaster /></>);
  expect(await screen.findByText("H: 1,728")).toBeInTheDocument(); // 52-week bar
  fireEvent.click(await screen.findByRole("button", { name: "Delete TCS" }));
  expect(JSON.parse(localStorage.getItem("my-stocks")!)).toHaveLength(1);
  fireEvent.click(await screen.findByRole("button", { name: "Undo" }));
  expect(JSON.parse(localStorage.getItem("my-stocks")!).map((h: { id: string }) => h.id)).toEqual(["tcs", "infy"]);
});

it("shows news, results and dates only for my companies", async () => {
  localStorage.setItem("my-stocks", JSON.stringify([{ id: "tcs", quantity: 7, buyPrice: 2000 }, { id: "infy", quantity: 0, buyPrice: 0 }]));
  window.location.hash = "my-stocks";
  render(<Index />);
  fireEvent.click(await screen.findByRole("button", { name: "News & results" }));
  expect(window.location.hash).toBe("#my-stocks/news");
  expect(await screen.findByText("TCS wins a large order")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: /TCS wins/ })).toHaveAttribute("rel", "noopener noreferrer");
  expect(screen.queryByText(/was deleted/)).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Company"), { target: { value: "infy" } });
  expect(screen.queryByText("TCS wins a large order")).not.toBeInTheDocument();
  expect(screen.getByText("A quiet day for Infosys")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Dates (1)" }));
  expect(screen.getByText(/estimate, the date can change/)).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Company"), { target: { value: "" } });
  fireEvent.click(screen.getByRole("button", { name: "Results" }));
  expect(screen.getByText("Profit ₹12,000 crore")).toBeInTheDocument();
  expect(screen.getByText("+20.00% compared with one year before")).toBeInTheDocument();
  expect(screen.getByText("Loss ₹500 crore")).toBeInTheDocument();
  expect(screen.getByText("Not known: Infosys.")).toBeInTheDocument();
  const asked = vi.mocked(fetch).mock.calls.map(([url]) => String(url)).filter((url) => url.includes("stocks/news"));
  expect(asked[0]).toBe("/api/stocks/news?symbols=infy%2Ctcs"); // ids only: no quantity and no price
});

it("warns about falls with my own number, and remembers it", async () => {
  localStorage.setItem("my-stocks", JSON.stringify([{ id: "tcs", quantity: 1, buyPrice: 2800 }]));
  window.location.hash = "my-stocks";
  const { unmount } = render(<><Index /><Toaster /></>);
  expect(await screen.findByRole("button", { name: "Important news, 4 new" })).toBeInTheDocument(); // 3 + the order of TCS
  fireEvent.click(screen.getByRole("button", { name: "My warnings" }));
  const total = await screen.findByLabelText(/^All my stocks together/);
  fireEvent.change(total, { target: { value: "own" } });
  fireEvent.change(screen.getByLabelText(/^All my stocks together.*my own number/), { target: { value: "11" } }); // it is 11.6% below
  expect(await screen.findByText("Your stocks together are 11.6% below what you paid")).toBeInTheDocument();
  // An empty box or a wrong number says so, and does not switch the warning off.
  for (const wrong of ["", "0", "400"]) {
    fireEvent.change(screen.getByLabelText(/^All my stocks together.*my own number/), { target: { value: wrong } });
    expect(screen.getByText("Type a number up to 95. Until then: 11%.")).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem("fall-rules")!).total).toBe(11);
  }
  expect(screen.getByRole("button", { name: "Important news, 5 new" })).toBeInTheDocument();
  fireEvent.click(screen.getByLabelText(/Big news about my companies/));
  expect(screen.getByRole("button", { name: "Important news, 4 new" })).toBeInTheDocument();
  unmount();
  render(<Index />);
  fireEvent.click(await screen.findByRole("button", { name: "My warnings" }));
  expect(await screen.findByLabelText(/^All my stocks together.*my own number/)).toHaveValue(11);
  expect(screen.getByLabelText(/Big news about my companies/)).not.toBeChecked();
});

it("opens the right search for US stocks and mutual funds", async () => {
  window.location.hash = "my-stocks";
  render(<Index />);
  fireEvent.click(await screen.findByRole("button", { name: "Add US stock" }));
  expect(await screen.findByPlaceholderText(/Apple/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Close" }));
  fireEvent.click(screen.getByRole("button", { name: "Add mutual fund" }));
  expect(await screen.findByPlaceholderText(/Parag Parikh/)).toBeInTheDocument();
});

it("shows every calculator, also with empty boxes", async () => {
  window.location.hash = "tools";
  render(<Index />);
  expect(await screen.findByText("Tax when you sell (India)")).toBeInTheDocument();
  expect(screen.getByText("₹9,750")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "1 year or less" }));
  expect(screen.getByText("₹41,600")).toBeInTheDocument();
  for (const box of screen.getAllByRole("spinbutton")) fireEvent.change(box, { target: { value: "" } });
  expect(screen.queryByText(/NaN|Infinity|undefined/)).not.toBeInTheDocument();
  for (const box of screen.getAllByRole("spinbutton")) fireEvent.change(box, { target: { value: "99999999999" } });
  expect(screen.queryByText(/NaN|Infinity|undefined/)).not.toBeInTheDocument();
});

it("shows the Nifty 100 by sector", async () => {
  render(<Index />);
  await screen.findAllByText("₹12,248");
  openTab("Indian Stocks");
  expect(screen.getAllByRole("button", { name: /to watchlist$/ })).toHaveLength(100);
  fireEvent.click(within(screen.getByRole("group", { name: "Sectors" })).getByRole("button", { name: /^IT/ }));
  expect(window.location.hash).toBe("#stocks/it");
  expect(screen.getAllByRole("button", { name: /to watchlist$/ })).toHaveLength(6);
  expect(screen.getByText("1 up")).toBeInTheDocument(); // Infosys +2%, TCS -1.5%
  expect(screen.getAllByText("+0.25%").length).toBeGreaterThan(1);
  // Searching looks in every sector and must not lose the cursor.
  const box = screen.getByLabelText("Search");
  box.focus();
  fireEvent.change(box, { target: { value: "h" } });
  fireEvent.change(box, { target: { value: "hdfc bank" } });
  expect(document.activeElement).toBe(box);
  expect(screen.getByRole("button", { name: "HDFC Bank" })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "TCS" })).not.toBeInTheDocument();
});

it("opens normally with an unknown sector or damaged saved data", async () => {
  window.location.hash = "stocks/nothing";
  localStorage.setItem("my-stocks", "{broken");
  localStorage.setItem("watchlist", "null");
  localStorage.setItem("price-alerts", '[null, {"assetId": 5}]');
  render(<Index />);
  expect(await screen.findAllByRole("button", { name: /to watchlist$/ })).toHaveLength(100);
});

it("moves a saved company to the Nifty 100 entry", async () => {
  localStorage.setItem("my-stocks", JSON.stringify([{ id: "TCS.NS", quantity: 2, buyPrice: 2000 }, { id: "bad", quantity: -4, buyPrice: 1 }]));
  window.location.hash = "my-stocks";
  render(<Index />);
  expect((await screen.findAllByText("+₹949.8 (+23.75%)")).length).toBe(2);
  expect(screen.getAllByRole("button", { name: /^Delete / })).toHaveLength(1);
});

it("shows US companies and funds by sector, with market hours", async () => {
  render(<Index />);
  await screen.findAllByText("₹12,248");
  openTab("US Stocks & ETFs");
  expect(screen.getAllByRole("button", { name: /to watchlist$/ })).toHaveLength(131);
  expect(within(screen.getByRole("region", { name: "US market hours" })).getByText("Closed")).toBeInTheDocument();
  fireEvent.click(within(screen.getByRole("group", { name: "Sectors" })).getByRole("button", { name: /^Semiconductors/ }));
  expect(window.location.hash).toBe("#us-stocks/chips");
  expect(screen.getAllByRole("button", { name: /to watchlist$/ })).toHaveLength(20);

  fireEvent.click(screen.getByRole("button", { name: "US ETFs" }));
  expect(window.location.hash).toBe("#us-stocks/etfs");
  expect(screen.getAllByRole("button", { name: /to watchlist$/ })).toHaveLength(65);
  fireEvent.click(within(screen.getByRole("group", { name: "Sectors" })).getByRole("button", { name: /^Nasdaq/ }));
  fireEvent.click(screen.getByRole("button", { name: "Invesco QQQ (Nasdaq 100)" }));
  expect(await screen.findByText("0.18%")).toBeInTheDocument();
  expect(screen.getByText("$462.0 billion")).toBeInTheDocument();
  expect(screen.getByText("₹63,270")).toBeInTheDocument(); // 680.84 x 92.93
  fireEvent.click(screen.getByRole("button", { name: "Close" }));
  fireEvent.click(within(screen.getByRole("group", { name: "Sectors" })).getByRole("button", { name: /^All/ }));
  expect(window.location.hash).toBe("#us-stocks/etfs"); // stays with the funds
  fireEvent.click(screen.getByRole("button", { name: "India" }));
  expect(window.location.hash).toBe("#stocks");
});

it("adds a US company in dollars and counts it in rupees", async () => {
  render(<Index />);
  await screen.findAllByText("₹12,248");
  fireEvent.click(screen.getByRole("button", { name: "Add stock" }));
  fireEvent.click(await screen.findByRole("button", { name: "US" }));
  fireEvent.change(screen.getByPlaceholderText(/Apple/), { target: { value: "shopify" } });
  fireEvent.click(await screen.findByRole("button", { name: /Shopify/ }));
  fireEvent.change(await screen.findByLabelText("Shares you bought"), { target: { value: "2" } });
  fireEvent.change(screen.getByLabelText("Price for one share ($)"), { target: { value: "150" } });
  expect(await screen.findByText("$20 (+6.67%)")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Add to My stocks" }));
  expect(await screen.findByText("+$20 (+6.67%)")).toBeInTheDocument();
  expect(screen.getByText("+₹1,858.6 (+6.67%)")).toBeInTheDocument(); // 20 x 92.93
  expect(screen.getByText(/today's dollar rate/)).toBeInTheDocument();
});

it("shows the profit for each time button, and says so when a company is new", async () => {
  window.location.hash = "us-stocks/tech";
  render(<Index />);
  fireEvent.click(await screen.findByRole("button", { name: "Apple" }));
  expect(await screen.findByText("profit in 1 month")).toBeInTheDocument();
  expect(screen.getByText(/\$1,000 became about \$2,000/)).toBeInTheDocument();
  const time = within(screen.getByRole("group", { name: "Time" }));
  expect(time.getByRole("button", { name: /^1W/ })).toHaveTextContent("-1.5%");
  expect(time.getByRole("button", { name: /^5Y/ })).toHaveTextContent("–"); // not known: never a made-up number
  fireEvent.click(time.getByRole("button", { name: /^3Y/ }));
  expect(await screen.findByText(/about \+25.99% a year/)).toBeInTheDocument();
  fireEvent.click(time.getByRole("button", { name: /^5Y/ }));
  expect(await screen.findByText("profit since 1 Jan 1970")).toBeInTheDocument();
  expect(screen.getByText(/There are no older prices/)).toBeInTheDocument();
});

it("lists mutual funds by type and compares up to three", async () => {
  render(<Index />);
  await screen.findAllByText("₹12,248");
  openTab("Mutual Funds");
  expect(await screen.findByText("₹95.64", {}, { timeout: 4000 })).toBeInTheDocument();
  expect(screen.getByText("+20.00%")).toBeInTheDocument(); // 72.8% in 3 years is 20% a year
  expect(screen.getAllByText("Unavailable").length).toBeGreaterThan(0);
  fireEvent.click(within(screen.getByRole("group", { name: "Types of fund" })).getByRole("button", { name: "Flexi Cap" }));
  expect(window.location.hash).toBe("#funds/flexi");

  fireEvent.click(screen.getByRole("button", { name: "Compare Parag Parikh Flexi Cap Fund" }));
  expect(screen.getByRole("button", { name: "Choose one more" })).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "Compare HDFC Flexi Cap Fund" }));
  fireEvent.click(screen.getByRole("button", { name: "Compare Kotak Flexi Cap Fund" }));
  expect(screen.getByRole("button", { name: "Compare UTI Flexi Cap Fund" })).toBeDisabled(); // three is the most
  fireEvent.click(screen.getByRole("button", { name: "Compare 3 funds" }));
  expect(window.location.hash).toBe("#funds/122639,118955,120166");
  expect(await screen.findByText("₹17,280", {}, { timeout: 4000 })).toBeInTheDocument();
  expect(screen.getAllByText("₹9,000")).toHaveLength(2);
  expect(screen.queryByLabelText("Search")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Remove Fund 120166" }));
  expect(window.location.hash).toBe("#funds/122639,118955");

  fireEvent.change(await screen.findByLabelText("Search"), { target: { value: "hdfc mid" } });
  fireEvent.click(await screen.findByRole("button", { name: /HDFC Mid Cap Fund/ }));
  expect(window.location.hash).toBe("#funds/122639,118955,118989");
  fireEvent.click(await screen.findByRole("button", { name: "All mutual funds" }));
  expect(window.location.hash).toBe("#funds/flexi"); // back where you were
});

it("tries a fund chart again when its source is slow, but not a wrong question", async () => {
  const normal = vi.mocked(fetch).getMockImplementation()!;
  const answers = [503, 200, 404];
  const asked = () => vi.mocked(fetch).mock.calls.filter(([url]) => String(url).includes("funds/chart")).length;
  vi.mocked(fetch).mockImplementation(async (url, init) => {
    if (!String(url).includes("funds/chart")) return normal(url, init);
    const status = answers.shift() ?? 404;
    return status === 200 ? normal(url, init) : Response.json({ error: status === 503 ? "Older fund prices need more time." : "Unknown fund." }, { status });
  });
  vi.useFakeTimers({ shouldAdvanceTime: true });
  try {
    window.location.hash = "funds/122639";
    render(<Index />);
    expect(await screen.findByText("Older fund prices need more time. We try again by ourselves.", {}, { timeout: 4000 })).toBeInTheDocument();
    await act(() => vi.advanceTimersByTimeAsync(6100));
    expect(screen.queryByText(/Older fund prices/)).not.toBeInTheDocument();
    expect(asked()).toBe(2);
    fireEvent.click(screen.getByRole("button", { name: /^1Y/ }));
    expect(await screen.findByText("Unknown fund.")).toBeInTheDocument();
    await act(() => vi.advanceTimersByTimeAsync(20_000));
    expect(asked()).toBe(3);
  } finally {
    vi.useRealTimers();
  }
});

it("starts the salary page with the salary of somebody who lives abroad", async () => {
  localStorage.setItem("my-country", "US");
  window.location.hash = "salary/USA";
  render(<Index />);
  expect(await screen.findByLabelText("My country")).toHaveValue("USA");
  expect(screen.getByLabelText("Compare with")).toHaveValue("IND");
  expect(screen.getByLabelText(/My salary/)).toHaveValue(50000);
});

it("shows somebody in Ireland their own market, money and time, and remembers it", async () => {
  localStorage.setItem("my-stocks", JSON.stringify([{ id: "tcs", quantity: 10, buyPrice: 2000 }]));
  const normal = vi.mocked(fetch).getMockImplementation()!;
  vi.mocked(fetch).mockImplementation(async (url, init) => {
    const answer = await normal(url, init);
    if (!String(url).includes("market-data")) return answer;
    const data = await answer.json();
    return Response.json({ ...data, assets: { ...data.assets, iseq: price(14810), "eur-inr": price(100) } });
  });
  const { unmount } = render(<Index />);
  expect(await screen.findByRole("region", { name: "Indian share market" })).toBeInTheDocument();
  expect(await screen.findByText("₹24,749")).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("I live in"), { target: { value: "IE" } });
  expect(within(screen.getByRole("region", { name: "Share markets" })).getAllByRole("button")[0]).toHaveTextContent("ISEQ All Share14,810");
  expect(within(screen.getByRole("region", { name: "World markets" })).getAllByRole("listitem")[0]).toHaveTextContent("Ireland");
  expect(screen.getByText("€247.49")).toHaveTextContent("₹24,749"); // rupees stay below, for people from India
  expect(screen.getByRole("region", { name: "India's economy" })).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /Ireland or India/ }));
  expect(window.location.hash).toBe("#salary/IRL");
  openTab("My Stocks");
  expect(screen.getByRole("button", { name: "Add Indian stock" })).toBeInTheDocument();
  expect(screen.getByText(/The totals are in euros/)).toBeInTheDocument();
  openTab("Global Indices");
  expect(screen.getByText(/When markets open, in your time/)).toBeInTheDocument();
  unmount();
  window.location.hash = "";
  render(<Index />);
  expect(await screen.findByRole("region", { name: "Share markets" })).toBeInTheDocument();
});

it("opens a strange fund address without a white page", async () => {
  window.location.hash = "funds/<b>,abc,99999999999";
  render(<Index />);
  expect(await screen.findByRole("heading", { name: "Mutual Funds" })).toBeInTheDocument();
});

it("finds Samsung when you add a stock, with its price in won", async () => {
  render(<Index />);
  await screen.findAllByText("₹12,248");
  fireEvent.click(screen.getByRole("button", { name: "Add stock" }));
  fireEvent.click(await screen.findByRole("button", { name: "US" }));
  fireEvent.change(screen.getByPlaceholderText(/Apple/), { target: { value: "samsung" } });
  fireEvent.click(await screen.findByRole("button", { name: /Samsung Electronics/ }));
  expect(await screen.findByLabelText("Price for one share (₩)")).toBeInTheDocument();
});

it("shows a short dashboard with the main numbers", async () => {
  render(<Index />);
  await screen.findByText("₹12,248");
  expect(screen.queryByRole("button", { name: /to watchlist$/ })).not.toBeInTheDocument(); // no long lists that have their own page
  const indices = within(screen.getByRole("region", { name: "Indian share market" }));
  expect(indices.getAllByRole("button").map((b) => b.textContent!.match(/^Nifty (50|100|Bank|IT|Pharma)/)?.[0])).toEqual(["Nifty 50", "Nifty 100", "Nifty Bank", "Nifty IT", "Nifty Pharma"]);
  const goods = within(screen.getByRole("region", { name: "Gold, silver, oil and dollar" }));
  expect(goods.getAllByRole("button")).toHaveLength(5);
  expect(goods.getByText("Gold (22K)")).toBeInTheDocument();
  const abroad = within(screen.getByRole("region", { name: "World markets" }));
  expect(abroad.getAllByRole("listitem")).toHaveLength(9);
  expect(abroad.getByRole("button", { name: /India Nifty 50/ })).toBeInTheDocument();
  expect(abroad.getByRole("button", { name: /Ireland ISEQ/ })).toBeInTheDocument();
  expect(abroad.getAllByText("–").length).toBeGreaterThan(0); // a missing price is never shown as 0%
  expect(await screen.findByText("5.75%")).toBeInTheDocument();
  expect(await screen.findByText("Number 2 in the world")).toBeInTheDocument(); // groups of countries do not count
  const market = within(screen.getByRole("region", { name: "Share market" }));
  expect(market.getByText("Infosys")).toBeInTheDocument();
  fireEvent.click(market.getByRole("button", { name: "US" }));
  expect(market.getByText("Apple")).toBeInTheDocument();
  expect(market.queryByText("Infosys")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /RBI repo rate/ }));
  expect(window.location.hash).toBe("#bonds");
});

it("explains bonds and shows a new repo rate by itself", async () => {
  window.location.hash = "bonds";
  render(<Index />);
  expect(await screen.findByText("5.75%", {}, { timeout: 4000 })).toBeInTheDocument();
  expect(screen.getByText("Cut by 0.25 just now")).toBeInTheDocument(); // newer than our own list, which ends with 6%
  expect(screen.getByRole("link", { name: /Reserve Bank of India/ })).toHaveAttribute("href", "https://www.rbi.org.in");
  expect(screen.getByText("The 10-year bond")).toBeInTheDocument();
  expect(screen.getByText("₹93,205")).toBeInTheDocument(); // a 7% bond when new ones pay 8%
  fireEvent.change(screen.getByLabelText("New bonds pay (%)"), { target: { value: "" } });
  expect(screen.queryByText(/NaN|Infinity/)).not.toBeInTheDocument();
  expect(screen.getAllByRole("button", { name: /Bharat Bond|EBBETF/ }).length).toBeGreaterThan(0);
  fireEvent.click(screen.getByRole("button", { name: /simple guide/ }));
  expect(window.location.hash).toBe("#learn/bonds");
  expect(await screen.findByText("Bonds in 5 minutes")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Mutual funds" }));
  expect(screen.getByText("Mutual funds in 5 minutes")).toBeInTheDocument();
});

it("shows GDP and gold by country, on the map and in the list", async () => {
  window.location.hash = "world";
  const { container } = render(<Index />);
  const list = within(await screen.findByRole("region", { name: "Countries" }, { timeout: 4000 }));
  expect(await list.findByText("$32.60 trillion")).toBeInTheDocument();
  expect(list.getAllByRole("listitem")).toHaveLength(3);
  expect(screen.getByRole("link", { name: /International Monetary Fund/ })).toBeInTheDocument();
  const facts = within(screen.getByRole("region", { name: "Chosen country" }));
  expect(facts.getByText("India")).toBeInTheDocument();
  fireEvent.click(container.querySelector('[data-code="USA"]')!);
  expect(facts.getByText("United States")).toBeInTheDocument();
  expect(facts.getByText("Number 1")).toBeInTheDocument();
  fireEvent.click(container.querySelector('[data-code="GRL"]')!); // only two tax rates are known for Greenland
  expect(facts.getAllByText("–")).toHaveLength(9);

  fireEvent.click(screen.getByRole("button", { name: "Gold bought, 1 year" }));
  expect(window.location.hash).toBe("#world/gold-year");
  expect(list.getAllByRole("listitem")).toHaveLength(2); // the US did not buy or sell
  expect(list.getByText("−74.3 t")).toBeInTheDocument();
  fireEvent.change(list.getByLabelText("Search"), { target: { value: "zzz" } });
  expect(list.getByText(/No country found/)).toBeInTheDocument();
});

it("opens strange addresses of the new pages, and works when the server has no numbers", async () => {
  vi.mocked(fetch).mockImplementation(async (url) => (String(url).includes("/api/market-data") ? Response.json({ updatedAt: null, refreshing: false, assets: {} }) : new Response("", { status: 500 })));
  window.location.hash = "world/<script>";
  const { unmount } = render(<Index />);
  expect(await screen.findByText(/not available right now/, {}, { timeout: 4000 })).toBeInTheDocument();
  unmount();
  window.location.hash = "bonds/constructor";
  render(<Index />);
  expect(await screen.findByText("Unavailable", { selector: "p" }, { timeout: 4000 })).toBeInTheDocument();
});

it("shows news by topic, each story once, with safe links", async () => {
  window.location.hash = "news";
  render(<Index />);
  const markets = within(await screen.findByRole("region", { name: "Markets" }, { timeout: 4000 }));
  expect(markets.getAllByRole("link")).toHaveLength(4);
  const top = within(screen.getByRole("region", { name: "Top stories" }));
  expect(top.getAllByRole("listitem")).toHaveLength(2); // the one with two publishers, then the newest of Markets
  expect(top.getAllByRole("listitem")[0]).toHaveTextContent(/Story 5What happened in story fiveMint·5 hours agoAlso in BBC/);
  expect(top.getByRole("link", { name: "BBC" })).toHaveAttribute("href", "https://www.bbc.com/5");
  expect(within(screen.getByRole("region", { name: "Official" })).getByRole("listitem")).toHaveTextContent(/Story 29RBI·.+·rbi\.org\.in/);
  for (const link of screen.getAllByRole("link", { name: /Story|BBC/ })) expect(link).toHaveAttribute("rel", "noopener noreferrer");
  expect(screen.getAllByText("Story 0")).toHaveLength(1);
  expect(within(screen.getByRole("region", { name: "Important now" })).getByText("Big war news")).toBeInTheDocument();
  fireEvent.click(within(screen.getByRole("group", { name: "Topics" })).getByRole("button", { name: "Markets" }));
  expect(window.location.hash).toBe("#news/markets");
  expect(within(screen.getByRole("region", { name: "Markets" })).getAllByRole("listitem")).toHaveLength(14);
  expect(screen.queryByRole("button", { name: /^Show \d+ more/ })).not.toBeInTheDocument();
  fireEvent.click(within(screen.getByRole("group", { name: "Topics" })).getByRole("button", { name: "AI & Tech" }));
  fireEvent.click(screen.getByRole("button", { name: "Show 1 more" }));
  expect(within(screen.getByRole("region", { name: "AI & Tech" })).getAllByRole("listitem")).toHaveLength(15);

  fireEvent.change(screen.getByLabelText("Search the news"), { target: { value: "story five" } });
  expect(screen.getByText(/No headlines with "story five" in AI & Tech/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Search in all news" }));
  expect(within(screen.getByRole("region", { name: "Search results" })).getAllByRole("listitem")).toHaveLength(1);
  fireEvent.click(screen.getByRole("button", { name: "Clear the search" }));
  expect(screen.getByRole("region", { name: "Top stories" })).toBeInTheDocument();
});

it("counts important news on the bell until you look, and remembers it", async () => {
  const { unmount } = render(<><Index /><Toaster /></>);
  fireEvent.click(await screen.findByRole("button", { name: "Important news, 3 new" }));
  expect((await screen.findAllByText("New")).length).toBe(3);
  expect(screen.getAllByText("Big war news")).toHaveLength(1); // no extra message for news that was there before
  fireEvent.click(screen.getByRole("button", { name: /Infosys fell/ }));
  expect(await screen.findByText("What is this?")).toBeInTheDocument();
  unmount();
  render(<Index />);
  await screen.findByText("₹12,248");
  expect(screen.getByRole("button", { name: "Important news" })).toBeInTheDocument();
});

it("shows a message when important news arrives while the app is open", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  try {
    let list: typeof alerts = [];
    const normal = vi.mocked(fetch).getMockImplementation()!;
    vi.mocked(fetch).mockImplementation(async (url, options) => (String(url).includes("/api/alerts") ? Response.json({ refreshing: false, alerts: list }) : normal(url, options)));
    render(<><Index /><Toaster /></>);
    await screen.findByText("₹12,248");
    await vi.advanceTimersByTimeAsync(1000);
    list = alerts.slice(0, 1);
    await vi.advanceTimersByTimeAsync(125_000);
    expect(await screen.findByText("Big war news")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Important news, 1 new" })).toBeInTheDocument();
  } finally {
    vi.useRealTimers();
  }
});

it("compares a salary with another country, before and after tax", async () => {
  window.location.hash = "salary";
  render(<Index />);
  const result = within(await screen.findByRole("region", { name: "Result" }, { timeout: 4000 }));
  expect(result.getByText(/\$60,000/)).toBeInTheDocument();
  expect(result.getByText(/\$12,766/)).toBeInTheDocument();
  expect(within(screen.getByRole("region", { name: "India, now" })).getByText("Nothing is taken out.")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Per month" }));
  expect(screen.getByLabelText(/My salary/)).toHaveValue(100000);
  fireEvent.change(screen.getByLabelText("Compare with"), { target: { value: "FRA" } });
  expect(window.location.hash).toBe("#salary/FRA");
  expect(screen.getByText(/We do not have the exact tax rules of France/)).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText(/My salary/), { target: { value: "" } });
  expect(screen.getByText("Type your salary to see the result.")).toBeInTheDocument();
});

it("opens the salary page with a strange address, and changes the countries around", async () => {
  window.location.hash = "salary/__proto__";
  render(<Index />);
  await screen.findByRole("region", { name: "Result" }, { timeout: 4000 });
  fireEvent.click(screen.getByRole("button", { name: "Change the two countries around" }));
  expect(screen.getByLabelText("My country")).toHaveValue("USA");
  expect(screen.getByLabelText("Compare with")).toHaveValue("IND");
  expect(screen.getByLabelText(/My salary/)).toHaveValue(60000);
});

it("checks the money health, and keeps the answers in the browser only", async () => {
  render(<Index />);
  fireEvent.click(screen.getByRole("button", { name: /Is your money healthy/ }));
  expect(window.location.hash).toBe("#check");
  const click = async (name: string | RegExp) => fireEvent.click(await screen.findByRole("button", { name }));
  await click("6 months or more");
  await click(/^Credit card bill/);
  await click("Home loan");
  await click("Back");
  await click("6 months or more");
  expect(screen.getByRole("button", { name: "Home loan" })).toHaveAttribute("aria-pressed", "true"); // still ticked
  await click("Next");
  await click("40% to 50%");
  await click("No");
  await click("No one depends on my income");
  await click("I do not pay for anyone else");
  await click("More than 20%");
  await click("In 3 or more kinds");
  await click(/^Nominees everywhere/);
  const score = await screen.findByRole("region", { name: "Your score" });
  expect(within(score).getByText("57")).toBeInTheDocument(); // 43 of 75 points
  expect(within(screen.getByRole("region", { name: "What to do next" })).getAllByRole("listitem")).toHaveLength(3);
  const link = screen.getByRole("link", { name: /WhatsApp/ }).getAttribute("href")!;
  expect(decodeURIComponent(link)).toContain("57/100");
  expect(decodeURIComponent(link)).not.toMatch(/loan|card/i);
  expect((fetch as unknown as { mock: { calls: [string, RequestInit?][] } }).mock.calls.every(([url, init]) => !url.includes("check") && !init?.body)).toBe(true);
  cleanup();
  window.location.hash = "";
  render(<Index />);
  fireEvent.click(screen.getByRole("button", { name: /57\/100/ }));
  await click("Delete my answers");
  expect(localStorage.getItem("money-check")).toBeNull();
});

it("plans the loans and saves them, but not the example", async () => {
  window.location.hash = "loans";
  render(<Index />);
  fireEvent.click(await screen.findByRole("button", { name: "Show an example" }));
  expect(within(screen.getByRole("region", { name: "Pay in this order" })).getAllByRole("listitem")[0]).toHaveTextContent("Credit card bill");
  expect(JSON.parse(localStorage.getItem("loans") ?? "[]")).toEqual([]);
  fireEvent.click(screen.getByRole("button", { name: "Remove the example" }));
  fireEvent.click(screen.getByRole("button", { name: "Add a loan" }));
  fireEvent.change(screen.getByLabelText(/Still to pay/), { target: { value: "100000" } });
  fireEvent.change(screen.getByLabelText(/Interest a year/), { target: { value: "42" } });
  fireEvent.change(screen.getByLabelText(/EMI a month/), { target: { value: "3000" } });
  expect(screen.getByText(/this loan never ends/)).toBeInTheDocument();
  expect(screen.getByText("Never, like this")).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText(/Take-home pay/), { target: { value: "6000" } });
  expect(screen.getByText("50% of your pay")).toBeInTheDocument();
  expect(JSON.parse(localStorage.getItem("loans")!)).toHaveLength(1);
  fireEvent.change(screen.getByLabelText(/Interest a year/), { target: { value: "0" } }); // "no cost EMI"
  cleanup();
  render(<Index />);
  expect(await screen.findByLabelText(/Interest a year/)).toHaveValue(0);
  expect(screen.getByText("2 years 10 months", { selector: "dd" })).toBeInTheDocument();
});

it("compares a foreign job offer after tax, costs and EMIs", async () => {
  window.location.hash = "offer/USA";
  render(<Index />);
  expect(await screen.findByText("Type the offer to see the result.")).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText(/Salary a year, before tax \(USD\)/), { target: { value: "120000" } });
  const result = within(screen.getByRole("region", { name: "Result" }));
  expect(result.getByText("a month than in India")).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText(/EMIs and card bills/), { target: { value: "30000" } });
  expect(screen.getByText("EMIs in India")).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Country"), { target: { value: "FRA" } });
  expect(screen.getByText("Type the offer after tax to see the result.")).toBeInTheDocument();
  expect(screen.getByLabelText(/Salary a year, before tax \(EUR\)/)).toHaveValue(null); // not the dollars
  fireEvent.change(screen.getByLabelText(/Pay a year, after tax/), { target: { value: "40000" } });
  expect(screen.getByText(/no exchange rate we can trust for France/)).toBeInTheDocument();
});

it("shows how the money is spread by sector and by type", async () => {
  localStorage.setItem("my-stocks", JSON.stringify([{ id: "tcs", quantity: 1, buyPrice: 2000 }, { id: "us-aapl", quantity: 1, buyPrice: 100 }, { id: "infy", quantity: 0, buyPrice: 0 }]));
  window.location.hash = "my-stocks";
  render(<Index />);
  await screen.findAllByText("₹2,474.9");
  const card = within(screen.getByRole("region", { name: "How your money is spread" }));
  expect(card.getAllByText("Technology").length).toBeGreaterThan(0);
  fireEvent.click(card.getByRole("button", { name: "By type" }));
  expect(card.getByRole("button", { name: /Foreign shares/ })).toBeInTheDocument();
  expect(card.queryByText(/Infosys/)).toBeNull();
});

it("shows tax rates on the world map", async () => {
  window.location.hash = "world/vat";
  render(<Index />);
  expect(await screen.findByText("Countries, highest first", {}, { timeout: 4000 })).toBeInTheDocument();
  expect(within(screen.getByRole("region", { name: "Chosen country" })).getByText("39%")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Work out the tax on a salary" }));
  expect(window.location.hash).toBe("#salary");
});

it("shows the states of India: facts, industries and one state", async () => {
  render(<Index />);
  fireEvent.click(await screen.findByRole("button", { name: "See all states" }));
  expect(window.location.hash).toBe("#india");
  const container = document.body;
  const list = within(await screen.findByRole("region", { name: "States" }, { timeout: 4000 }));
  expect(list.getAllByRole("listitem")).toHaveLength(12);
  const facts = within(screen.getByRole("region", { name: "Chosen state" }));
  expect(facts.getByText("All of India")).toBeInTheDocument();
  expect(facts.getByText("142.3 crore")).toBeInTheDocument();
  fireEvent.click(container.querySelector('path[data-code="TN"]')!);
  expect(facts.getByText("Tamil Nadu")).toBeInTheDocument();
  expect(facts.getByText("Number 2 by GDP")).toBeInTheDocument();
  expect(facts.getByText("Cars & trucks")).toBeInTheDocument();
  fireEvent.click(container.querySelector('circle[data-code="LD"]')!); // no GDP number and almost no factories
  expect(facts.getByText("No official GDP number")).toBeInTheDocument();
  expect(facts.queryByText("What its factories make")).not.toBeInTheDocument();
  fireEvent.click(facts.getByRole("button", { name: "All of India" }));
  expect(facts.getByText(/Tap a state/)).toBeInTheDocument();

  fireEvent.click(screen.getByRole("tab", { name: "Industries" }));
  expect(window.location.hash).toBe("#india/software");
  fireEvent.click(screen.getByRole("button", { name: "Cars & trucks" }));
  expect(window.location.hash).toBe("#india/cars");
  fireEvent.click(list.getByRole("button", { name: /Haryana/ }));
  expect(screen.getByText(/Haryana: 20\.4%/)).toBeInTheDocument();
  fireEvent.change(list.getByLabelText("Search"), { target: { value: "zzz" } });
  expect(list.getByText(/No state found/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "See Indian car and bike companies" }));
  expect(window.location.hash).toBe("#stocks/auto");
});

it("changes between India and the world, and opens a strange state address", async () => {
  window.location.hash = "india/__proto__";
  render(<Index />);
  const choice = within(await screen.findByRole("group", { name: "India or world" }, { timeout: 4000 }));
  expect(screen.getByText("GDP of each state")).toBeInTheDocument();
  fireEvent.click(choice.getByRole("button", { name: "World" }));
  expect(window.location.hash).toBe("#world");
  fireEvent.click(within(await screen.findByRole("group", { name: "India or world" }, { timeout: 4000 })).getByRole("button", { name: "India" }));
  expect(window.location.hash).toBe("#india");
});
