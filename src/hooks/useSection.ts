import { useCallback, useEffect, useState } from "react";
import { NAV_ITEMS, Section } from "@/lib/nav";

/** "#stocks/banks" -> page "stocks", part "banks" */
function read(): { section: Section; part: string } {
  const [page, part = ""] = window.location.hash.slice(1).split("/");
  const section = NAV_ITEMS.find((item) => item.id === page)?.id ?? "all";
  return { section, part };
}

/** Keeps the open page in the address, so Back, reload and sharing a link all work. */
export function useSection() {
  const [current, setCurrent] = useState(read);

  useEffect(() => {
    const onChange = () => { setCurrent(read()); window.scrollTo(0, 0); };
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);

  const open = useCallback((section: Section, part = "") => {
    setCurrent({ section, part });
    window.location.hash = section === "all" ? "" : part ? `${section}/${part}` : section;
  }, []);

  return [current.section, open, current.part] as const;
}
