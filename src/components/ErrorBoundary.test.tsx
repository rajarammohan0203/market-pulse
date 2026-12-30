import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ErrorBoundary } from "@/components/ErrorBoundary";

const reload = vi.fn();
const Broken = ({ message }: { message: string }) => { throw new Error(message); };
const show = (message: string) => render(<ErrorBoundary><Broken message={message} /></ErrorBoundary>).unmount();
const GONE = "Failed to fetch dynamically imported module: https://x/assets/NewsPanel-1.js";

beforeEach(() => {
  sessionStorage.clear();
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubGlobal("location", { ...window.location, reload });
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); reload.mockClear(); });

it("loads the page again after a new version, but only once", () => {
  show(GONE);
  show(GONE);
  expect(reload).toHaveBeenCalledTimes(1);
});

it("does not load again by itself for other errors, or without internet", () => {
  show("x is not a function");
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
  show(GONE);
  expect(reload).not.toHaveBeenCalled();
});

it("shows a message and a button instead of a white page", () => {
  render(<ErrorBoundary><Broken message="x" /></ErrorBoundary>);
  expect(screen.getByRole("alert")).toHaveTextContent("This page could not open");
  screen.getByRole("button", { name: "Load again" }).click();
  expect(reload).toHaveBeenCalledTimes(1);
});
