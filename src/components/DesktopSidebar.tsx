import { NAV_GROUPS, Section } from "@/lib/nav";

interface DesktopSidebarProps {
  section: Section;
  onOpen: (section: Section) => void;
  newsCount: number;
}

export const DesktopSidebar = ({ section, onOpen, newsCount }: DesktopSidebarProps) => (
  <aside className="hidden md:block w-52 lg:w-60 shrink-0 border-r border-border bg-sidebar h-[calc(100dvh-3.5rem)] sticky top-14 overflow-y-auto">
    <nav aria-label="Main menu" className="p-3 space-y-4">
      {NAV_GROUPS.map((group) => (
        <div key={group.name} role="group" aria-label={group.name} className="space-y-0.5">
          <p className="px-3 pb-1 text-xs text-muted-foreground">{group.name}</p>
          {group.items.map((item) => {
        const isActive = section === item.id;
        return (
          <button
            key={item.id}
            onClick={() => onOpen(item.id)}
            aria-current={isActive ? "page" : undefined}
            className={`flex items-center gap-3 w-full min-h-10 px-3 py-2 rounded-lg text-sm font-medium text-left transition-all ${
              isActive ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground"
            }`}
          >
            <item.icon className="h-4 w-4 shrink-0" />
            {item.label}
            {item.id === "news" && newsCount > 0 && <span aria-label={`${newsCount} new`} className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1 text-[11px] font-bold text-destructive-foreground">{newsCount > 9 ? "9+" : newsCount}</span>}
          </button>
        );
          })}
        </div>
      ))}
    </nav>
  </aside>
);
