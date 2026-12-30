import { useEffect, useState } from "react";
import { Clock } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Flag } from "@/components/Flag";
import { Asset } from "@/lib/market";
import { MARKETS, US_MARKET, ownFirst, dayIn, hoursOn, howLong, momentOf, nextUsHoliday, timeIn, usSession } from "@/lib/hours";
import { Region, zoneName, zoneOf } from "@/lib/region";

/** The time now, updated twice a minute. */
function useNow() {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}

const Status = ({ isOpen }: { isOpen: boolean }) => (
  <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${isOpen ? "bg-positive/15 text-positive" : "bg-muted text-muted-foreground"}`}>{isOpen ? "Open" : "Closed"}</span>
);

/** When the US market opens and closes, in the time of the user. state comes from Yahoo with the S&P 500 price. */
export const UsMarketHours = ({ state, region }: { state: string | null; region: Region }) => {
  const now = useNow();
  const zone = zoneOf(region);
  const place = zoneName(region);
  const session = usSession(now);
  const holiday = nextUsHoliday(now);
  const normal = hoursOn(US_MARKET, session.open);
  const isTime = now >= session.open;
  // Yahoo also knows about sudden closures. Without its answer, use the timetable.
  const isOpen = state === null ? isTime : state === "REGULAR";

  return (
    <Card role="region" aria-label="US market hours" className="flex flex-col gap-2 border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="flex items-center gap-2 font-bold text-foreground"><Flag code="US" className="h-4" /> US market <Status isOpen={isOpen} /></p>
        <p className="mt-1 text-sm text-foreground">
          {isOpen
            ? isTime && <>Closes at <b>{timeIn(zone, session.close)}</b> {place}, in {howLong(session.close - now)}</>
            : isTime
              ? "Should be open at this time. The price source may be late, or trading may be stopped."
              : <>Opens <b>{dayIn(zone, session.open, now)}, {timeIn(zone, session.open)}</b> {place}, in {howLong(session.open - now)}</>}
          {session.isShort && " (short day)"}
        </p>
      </div>
      <p className="text-xs leading-5 text-muted-foreground sm:text-right">
        Normal hours: {timeIn(zone, normal.open)} to {timeIn(zone, normal.close)} {place}, Mon to Fri
        <br />In New York: 9:30 am to 4:00 pm
        {holiday && <><br />Next holiday: {new Date(`${holiday.date}T12:00:00Z`).toLocaleDateString("en-IN", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" })} ({holiday.name})</>}
      </p>
    </Card>
  );
};

/** Opening times of the big markets, in the time of the user. */
export const WorldMarketHours = ({ assets, region }: { assets: Asset[]; region: Region }) => {
  const now = useNow();
  const zone = zoneOf(region);
  return (
    <Card role="region" aria-label="Market hours" className="border-border bg-card p-4">
      <h3 className="flex items-center gap-2 font-bold text-foreground"><Clock className="h-4 w-4 text-primary" /> When markets open, in {zoneName(region)}</h3>
      <ul className="mt-2 divide-y divide-border">
        {ownFirst(MARKETS, region.market).map((market) => {
          const { open, close } = hoursOn(market, now);
          const day = new Date(open).toISOString().slice(0, 10); // every market here opens and has lunch on the same UTC date
          const state = assets.find((a) => a.id === market.id)?.marketState;
          return (
            <li key={market.id} className="flex items-center justify-between gap-3 py-2.5">
              <span className="flex min-w-0 items-center gap-3">
                <Flag code={market.flag} />
                <span className="min-w-0">
                  <span className="block text-sm font-medium text-foreground">{market.name}</span>
                  <span className="block text-xs text-muted-foreground">{market.exchange}</span>
                </span>
              </span>
              <span className="flex items-center gap-3 text-right">
                <span>
                  <span className="block whitespace-nowrap font-mono text-xs text-foreground sm:text-sm">{timeIn(zone, open)} – {timeIn(zone, close)}</span>
                  {market.lunch && <span className="block text-xs text-muted-foreground">Break {market.lunch.map((time) => timeIn(zone, momentOf(day, time, market.zone))).join(" – ")}</span>}
                </span>
                {state && <span className="w-14 shrink-0"><Status isOpen={state === "REGULAR"} /></span>}
              </span>
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-xs text-muted-foreground">Monday to Friday, except holidays. Summer and winter time are counted by itself.</p>
    </Card>
  );
};
