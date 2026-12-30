import { Component, ReactNode } from "react";
import { Button } from "@/components/ui/button";

const KEY = "reloaded-at";
/** What Chrome, Firefox and Safari say when a file of the app is gone. */
const FILE_IS_GONE = /dynamically imported module|importing a module script failed|unable to preload/i;

/** After a new version, an open page still asks for the old files. Loading the page again brings the new ones. Once only, never in a circle. */
function reloadOnce(error: unknown) {
  if (!FILE_IS_GONE.test(String((error as Error)?.message)) || !navigator.onLine) return;
  try {
    if (Date.now() - Number(sessionStorage.getItem(KEY)) < 60_000) return;
    sessionStorage.setItem(KEY, String(Date.now()));
  } catch { return; } // without storage we cannot count, so the user presses the button
  window.location.reload();
}

/** Shows a message instead of a white page when something breaks. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean }> {
  state = { hasError: false };
  static getDerivedStateFromError() { return { hasError: true }; }
  componentDidCatch(error: unknown) { reloadOnce(error); }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <main role="alert" className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-background p-6 text-center">
        <h1 className="text-xl font-bold text-foreground">This page could not open</h1>
        <p className="max-w-md text-sm text-muted-foreground">Maybe there is a new version, or your internet stopped. Your saved stocks and numbers are safe in this browser.</p>
        <Button className="h-11" onClick={() => window.location.reload()}>Load again</Button>
      </main>
    );
  }
}
