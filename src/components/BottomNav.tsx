import { useState } from "react";
import { Menu, X } from "lucide-react";
import { NAV_GROUPS, NAV_ITEMS, NavItem, Section } from "@/lib/nav";

interface BottomNavProps {
  section: Section;
  onOpen: (section: Section) => void;
  newsCount: number;
}

/** Phone menu: four main pages, and "More" for the rest. */
export const BottomNav = ({ section, onOpen, newsCount }: BottomNavProps) => {
  const [showMore, setShowMore] = useState(false);
  const main = NAV_ITEMS.filter((item) => item.short);
  const more = NAV_ITEMS.filter((item) => !item.short);
  // The US and fund pages open from the Stocks page, so they belong to that button.
  const current = section === "us-stocks" || section === "funds" ? "stocks" : section;
  const isInMore = more.some((item) => item.id === current);

  const go = (item: NavItem) => {
    setShowMore(false);
    onOpen(item.id);
  };
  const tabClass = (active: boolean) =>
    `flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl ${active ? "text-primary" : "text-muted-foreground"}`;

  return (
    <div className="md:hidden">
      {showMore && <div className="fixed inset-0 z-40 bg-black/60" onClick={() => setShowMore(false)} />}
      <nav aria-label="Main menu" className="fixed inset-x-0 bottom-0 z-50 border-t border-border bg-card/95 backdrop-blur-xl pb-safe">
        {showMore && (
          <div className="max-h-[calc(100dvh-8rem)] space-y-3 overflow-y-auto overscroll-contain border-b border-border p-3">
            {NAV_GROUPS.map((group) => ({ ...group, items: group.items.filter((item) => !item.short) })).filter((group) => group.items.length > 0).map((group) => (
              <div key={group.name} role="group" aria-label={group.name}>
                <p className="px-1 pb-1.5 text-xs text-muted-foreground">{group.name}</p>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {group.items.map((item) => (
              <button
                key={item.id}
                onClick={() => go(item)}
                className={`flex min-h-12 items-center gap-3 rounded-lg px-3 text-left text-sm font-medium ${section === item.id ? "bg-primary/10 text-primary" : "bg-muted/50 text-foreground"}`}
              >
                <item.icon className="h-4 w-4 shrink-0" />
                {item.label}
                {item.id === "news" && newsCount > 0 && <span aria-label={`${newsCount} new`} className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1 text-[11px] font-bold text-destructive-foreground">{newsCount > 9 ? "9+" : newsCount}</span>}
              </button>
            ))}
                </div>
              </div>
            ))}
          </div>
        )}
        <div className="flex px-1 py-1">
          {main.map((item) => (
            <button key={item.id} onClick={() => go(item)} aria-current={current === item.id ? "page" : undefined} className={tabClass(current === item.id && !showMore)}>
              <item.icon className="h-5 w-5" />
              <span className="text-[11px] font-semibold">{item.short}</span>
            </button>
          ))}
          <button onClick={() => setShowMore(!showMore)} aria-expanded={showMore} className={tabClass(showMore || isInMore)}>
            {showMore ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            <span className="text-[11px] font-semibold">More</span>
          </button>
        </div>
      </nav>
    </div>
  );
};
