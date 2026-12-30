import { lazy, Suspense } from "react";
import { Toaster } from "@/components/ui/sonner";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import Index from "./pages/Index";

const NotFound = lazy(() => import("./pages/NotFound"));

// The pages are in the part after "#" (see useSection), so there is only one real address and no router is needed.
const App = () => (
  <ErrorBoundary>
    <Toaster theme="dark" position="top-center" />
    {window.location.pathname === "/" ? <Index /> : <Suspense fallback={null}><NotFound /></Suspense>}
  </ErrorBoundary>
);

export default App;
