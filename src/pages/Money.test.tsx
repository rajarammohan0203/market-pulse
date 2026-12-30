import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { GoalsPage } from "@/components/GoalsPage";
import { ImportDialog } from "@/components/ImportDialog";
import { OverlapPage } from "@/components/OverlapPage";
import { WealthPage } from "@/components/WealthPage";
import { ASSETS, Asset, emptyAsset } from "@/lib/market";

const assets: Asset[] = ASSETS.map((info) => ({ ...emptyAsset(info), status: "live", price: ({ xau22k: 12_000, tcs: 2500 } as Record<string, number>)[info.id] ?? null }));
beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
const type = (label: RegExp | string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

it("adds up the wealth, saves it, and takes the loans from the Loan Planner", () => {
  localStorage.setItem("loans", JSON.stringify([{ id: "a", kind: "home", balance: 100_000, rate: 8, emi: 1000 }]));
  localStorage.setItem("wealth-history", JSON.stringify([{ month: "2020-01", net: 50_000 }]));
  const page = () => <WealthPage holdings={[{ id: "tcs", quantity: 10, buyPrice: 1 }]} assets={assets} onOpen={vi.fn()} onImport={vi.fn()} />;
  render(page());
  const total = () => within(screen.getByRole("region", { name: "Your total" }));
  expect(total().getByText("-₹75,000")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Gold, 22K (jewellery)" }));
  type("Weight (grams)", "10");
  expect(total().getByText("₹45,000")).toBeInTheDocument(); // 25,000 + 1,20,000 - 1,00,000
  expect(total().getByText(/-₹5,000 since January 2020/)).toBeInTheDocument();
  type("Kind", "cash");
  expect(screen.getByLabelText("Worth now (₹)")).toHaveValue(null); // 10 grams are not 10 rupees
  type("Worth now (₹)", "80000");
  cleanup();
  render(page());
  expect(screen.getByLabelText("Worth now (₹)")).toHaveValue(80000);
  fireEvent.click(screen.getByRole("button", { name: "Delete Bank account or cash" }));
  expect(JSON.parse(localStorage.getItem("wealth")!)).toEqual([]);
});

it("does not remember a total while a price is missing", async () => {
  vi.useFakeTimers();
  render(<WealthPage holdings={[{ id: "infy", quantity: 1, buyPrice: 1 }]} assets={assets} onOpen={vi.fn()} onImport={vi.fn()} />);
  expect(screen.getByText(/1 without a price right now/)).toBeInTheDocument();
  vi.advanceTimersByTime(5000);
  vi.useRealTimers();
  expect(localStorage.getItem("wealth-history")).toBeNull();
});

it("plans a goal, explains it, and does not save the example", () => {
  const onOpen = vi.fn();
  render(<GoalsPage onOpen={onOpen} />);
  fireEvent.click(screen.getByRole("button", { name: /Show an example/ }));
  const result = within(screen.getByRole("region", { name: "Result" }));
  expect(result.getByText(/To have ₹31.9 lakh in 8 years/)).toBeInTheDocument();
  expect(JSON.parse(localStorage.getItem("goals") ?? "[]")).toEqual([]);
  expect(screen.getByText("Flexi cap fund")).toBeInTheDocument();
  expect(screen.getByText(/only an adviser registered with SEBI/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Parag Parikh Flexi Cap Fund" }));
  expect(onOpen).toHaveBeenCalledWith("funds", "122639");

  fireEvent.click(screen.getByRole("button", { name: "Remove the example" }));
  fireEvent.click(screen.getByRole("button", { name: "Car" }));
  expect(screen.getByText("Type the amount and the years to see your plan.")).toBeInTheDocument();
  type("What it costs today (₹)", "500000");
  type("In how many years", "2");
  expect(screen.getByText("Liquid fund, or a fixed deposit")).toBeInTheDocument();
  type("Already saved for it (₹)", "900000");
  expect(screen.getByText(/the money you already have is enough/)).toBeInTheDocument();
  type("In how many years", "999");
  expect(screen.getByText(/40 years at most/)).toBeInTheDocument();
  expect(JSON.parse(localStorage.getItem("goals")!)).toMatchObject([{ name: "Car", amount: 500000, years: 40, have: 900000 }]);
  fireEvent.click(screen.getByRole("button", { name: "Add a goal" }));
  expect(within(screen.getByRole("group", { name: "Your goals" })).getAllByRole("button")).toHaveLength(3);
  fireEvent.click(screen.getByRole("button", { name: "Delete goal Other goal" }));
  expect(screen.getByLabelText("What it costs today (₹)")).toHaveValue(500000);
});

const share = (id: string, weight: number, industry = "Banks") => ({ id, name: id, industry, isForeign: false, weight });
const fund = (code: number, name: string, shares: unknown[] | null) => ({ code, name, plan: "Direct", category: "x", holdings: shares && { month: "2026-11", source: "https://example.com/a.xlsx", hedged: 0, shares } });
const overlap = (part: string, onOpen = vi.fn()) => <OverlapPage part={part} onOpen={onOpen} onOpenPage={vi.fn()} holdings={[{ id: "122639.MF", quantity: 0, buyPrice: 0 }]} assets={[]} />;

it("shows what two funds have in common", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => Response.json({ funds: [fund(1, "Fund A", [share("HDFC Bank", 8), share("TCS", 4, "IT - Software")]), fund(2, "Fund B", [share("HDFC Bank", 5), share("ITC", 3, "Beverages")])] })));
  render(overlap("1,2"));
  const result = within(await screen.findByRole("region", { name: "Result" }));
  expect(result.getByText("5.0%")).toBeInTheDocument();
  expect(result.getByText(/about ₹500 of the second buys the same company again/)).toBeInTheDocument();
  expect(within(screen.getByRole("region", { name: "Companies in both" })).getAllByRole("row")).toHaveLength(2);
  expect(within(screen.getByRole("region", { name: "What you really own" })).getAllByRole("listitem")[0]).toHaveTextContent("HDFC Bank6.5%");
  expect(screen.getByRole("link", { name: "Fund A" })).toHaveAttribute("href", "https://example.com/a.xlsx");
});

it("says so when a fund has no shares or no list, and tries again after an error", async () => {
  const fetch = vi.fn(async () => Response.json({ error: "Please try again in a moment." }, { status: 502 }));
  vi.stubGlobal("fetch", fetch);
  render(overlap("1,2"));
  expect(await screen.findByText("Please try again in a moment.")).toBeInTheDocument();
  fetch.mockImplementation(async () => Response.json({ funds: [fund(1, "Gold Fund", []), fund(2, "New Fund", null)] }));
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByText(/Gold Fund owns no company shares itself/)).toBeInTheDocument();
  expect(screen.getByText(/We do not have the list of New Fund/)).toBeInTheDocument();
  expect(screen.queryByRole("region", { name: "Result" })).toBeNull();
});

it("asks again by itself while the server is still collecting", async () => {
  let calls = 0;
  vi.stubGlobal("fetch", vi.fn(async () => (++calls < 2 ? Response.json({ error: "wait" }, { status: 503 }) : Response.json({ funds: [fund(1, "Fund A", [share("TCS", 4)])] }))));
  render(overlap("1"));
  expect(await screen.findByRole("region", { name: "Biggest companies" }, { timeout: 3000 })).toHaveTextContent("TCS4.00%");
});

it("starts with your own funds and an example, also with a strange address", () => {
  const onOpen = vi.fn();
  render(overlap("<b>,abc", onOpen));
  fireEvent.click(screen.getByRole("button", { name: "Parag Parikh Flexi Cap Fund" }));
  expect(onOpen).toHaveBeenLastCalledWith("122639");
  fireEvent.click(screen.getByRole("button", { name: "Two flexi cap funds" }));
  expect(onOpen).toHaveBeenLastCalledWith("122639,118955");
});

it("imports a broker file after you checked it", async () => {
  const onSave = vi.fn();
  const network = vi.fn();
  vi.stubGlobal("fetch", network);
  render(<ImportDialog holdings={[{ id: "tcs", quantity: 10, buyPrice: 100 }]} onSave={onSave} onClose={vi.fn()} />);
  const choose = (text: string) => {
    const file = new File([text], "h.csv");
    if (!file.arrayBuffer) Object.assign(file, { arrayBuffer: async () => new Uint8Array(new TextEncoder().encode(text)).buffer });
    fireEvent.change(screen.getByLabelText(/Choose/), { target: { files: [file] } });
  };
  choose("hello");
  expect(await screen.findByRole("alert")).toHaveTextContent("no list of holdings");
  choose("Symbol,Quantity,Average Price\nTCS,30,200\nINFY,5,1000");
  fireEvent.click(await screen.findByRole("checkbox", { name: /INFY/ }));
  fireEvent.click(screen.getByRole("button", { name: "Add both" }));
  fireEvent.click(screen.getByRole("button", { name: "Add 1 to My Stocks" }));
  await waitFor(() => expect(onSave.mock.calls).toEqual([[{ id: "tcs", quantity: 40, buyPrice: 175 }]]));
  expect(network).not.toHaveBeenCalled(); // the file never leaves the browser
});
