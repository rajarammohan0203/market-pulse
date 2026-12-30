import "@testing-library/jest-dom";
import { configure } from "@testing-library/react";

// Pages load when they are opened. On a busy computer that can take more than the normal 1 second.
configure({ asyncUtilTimeout: 5000 });

// Server tests run without a browser window.
if (typeof window !== "undefined") Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => {},
  }),
});
