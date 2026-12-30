export interface Market {
  /** The index whose price tells us if this market is open. */
  id: string;
  flag: string;
  name: string;
  exchange: string;
  zone: string;
  /** Local time, 24 hours. */
  open: string;
  close: string;
  lunch?: [from: string, to: string];
}

/** Normal trading hours, without the early and late sessions. */
export const MARKETS: Market[] = [
  { id: "nifty50", flag: "IN", name: "India", exchange: "NSE, BSE", zone: "Asia/Kolkata", open: "09:15", close: "15:30" },
  { id: "sp500", flag: "US", name: "US", exchange: "NYSE, Nasdaq", zone: "America/New_York", open: "09:30", close: "16:00" },
  { id: "ftse", flag: "GB", name: "UK", exchange: "London", zone: "Europe/London", open: "08:00", close: "16:30" },
  { id: "iseq", flag: "IE", name: "Ireland", exchange: "Euronext Dublin", zone: "Europe/Dublin", open: "08:00", close: "16:30" },
  { id: "dax", flag: "DE", name: "Germany", exchange: "Xetra", zone: "Europe/Berlin", open: "09:00", close: "17:30" },
  { id: "aex", flag: "NL", name: "Netherlands", exchange: "Euronext Amsterdam", zone: "Europe/Amsterdam", open: "09:00", close: "17:30" },
  { id: "nikkei", flag: "JP", name: "Japan", exchange: "Tokyo", zone: "Asia/Tokyo", open: "09:00", close: "15:30", lunch: ["11:30", "12:30"] },
  { id: "hangseng", flag: "HK", name: "Hong Kong", exchange: "HKEX", zone: "Asia/Hong_Kong", open: "09:30", close: "16:00", lunch: ["12:00", "13:00"] },
  { id: "shanghai", flag: "CN", name: "China", exchange: "Shanghai", zone: "Asia/Shanghai", open: "09:30", close: "15:00", lunch: ["11:30", "13:00"] },
];

/** The market of the own country first, the others in their usual order. */
export const ownFirst = (markets: Market[], id: string) => [...markets].sort((a, b) => Number(b.id === id) - Number(a.id === id));

export const US_MARKET = MARKETS[1];

/** From nyse.com/markets/hours-calendars, checked in December 2026. Add 2030 when NYSE publishes it. */
export const US_HOLIDAYS: Record<string, string> = {
  "2027-01-01": "New Year's Day", "2027-01-18": "Martin Luther King Day", "2027-02-15": "Presidents' Day", "2027-03-26": "Good Friday",
  "2027-05-31": "Memorial Day", "2027-06-18": "Juneteenth", "2027-07-05": "Independence Day", "2027-09-06": "Labor Day",
  "2027-11-25": "Thanksgiving", "2027-12-24": "Christmas",
  "2028-01-17": "Martin Luther King Day", "2028-02-21": "Presidents' Day", "2028-04-14": "Good Friday", "2028-05-29": "Memorial Day",
  "2028-06-19": "Juneteenth", "2028-07-04": "Independence Day", "2028-09-04": "Labor Day", "2028-11-23": "Thanksgiving", "2028-12-25": "Christmas",
  "2029-01-01": "New Year's Day", "2029-01-15": "Martin Luther King Day", "2029-02-19": "Presidents' Day", "2029-03-30": "Good Friday",
  "2029-05-28": "Memorial Day", "2029-06-19": "Juneteenth", "2029-07-04": "Independence Day", "2029-09-03": "Labor Day",
  "2029-11-22": "Thanksgiving", "2029-12-25": "Christmas",
};
/** The US market closes at 1 pm on these days. */
const US_SHORT_DAYS = ["2027-11-26", "2028-07-03", "2028-11-24", "2029-07-03", "2029-11-23"];

const DAY = 24 * 60 * 60 * 1000;

/** Date and time of a moment on the clock of another place, such as "2026-12-28" and "09:30". */
function clock(time: number, zone: string | undefined) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-US", {
    timeZone: zone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
  }).formatToParts(time).map((p) => [p.type, p.value]));
  return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` };
}

/** The moment when the clock of that place shows this date and time. Handles summer and winter time. */
export function momentOf(date: string, time: string, zone: string) {
  const wanted = Date.parse(`${date}T${time}:00Z`);
  let moment = wanted;
  for (let i = 0; i < 2; i++) {
    const shown = clock(moment, zone);
    moment += wanted - Date.parse(`${shown.date}T${shown.time}:00Z`);
  }
  return moment;
}

/** Opening and closing moments today, on the calendar of that place. */
export function hoursOn(market: Market, now: number) {
  const { date } = clock(now, market.zone);
  return { open: momentOf(date, market.open, market.zone), close: momentOf(date, market.close, market.zone) };
}

export interface UsSession { open: number; close: number; isShort: boolean }

/** The US trading day that is running now, or the next one. Skips weekends and holidays. */
export function usSession(now: number): UsSession {
  const { zone, open, close } = US_MARKET;
  // Count days on the calendar, not in hours, because two days a year have 23 or 25 hours.
  const today = Date.parse(`${clock(now, zone).date}T00:00:00Z`);
  for (let i = 0; ; i++) {
    const day = new Date(today + i * DAY);
    const date = day.toISOString().slice(0, 10);
    if (day.getUTCDay() % 6 === 0 || US_HOLIDAYS[date]) continue;
    const isShort = US_SHORT_DAYS.includes(date);
    const end = momentOf(date, isShort ? "13:00" : close, zone);
    if (end > now) return { open: momentOf(date, open, zone), close: end, isShort };
  }
}

export function nextUsHoliday(now: number) {
  const { date: today } = clock(now, US_MARKET.zone);
  const date = Object.keys(US_HOLIDAYS).sort().find((d) => d >= today);
  return date ? { date, name: US_HOLIDAYS[date] } : null;
}

/** zone: undefined is the clock of the device. */
export const timeIn = (zone: string | undefined, time: number) =>
  new Intl.DateTimeFormat("en-IN", { timeZone: zone, hour: "numeric", minute: "2-digit", hour12: true }).format(time);

/** "today", "tomorrow" or "Mon, 4 Jan", on the calendar of that place. */
export function dayIn(zone: string | undefined, time: number, now: number) {
  const day = clock(time, zone).date;
  if (day === clock(now, zone).date) return "today";
  if (day === clock(now + DAY, zone).date) return "tomorrow";
  return new Intl.DateTimeFormat("en-IN", { timeZone: zone, weekday: "short", day: "numeric", month: "short" }).format(time);
}

/** 5400000 -> "1 h 30 min" */
export function howLong(ms: number) {
  const minutes = Math.max(1, Math.ceil(ms / 60_000));
  const hours = Math.floor(minutes / 60);
  if (hours >= 24) return `${Math.floor(hours / 24)} d ${hours % 24} h`;
  return hours ? `${hours} h ${minutes % 60} min` : `${minutes} min`;
}
