import { describe, expect, it } from "vitest";
import { MARKETS, US_HOLIDAYS, hoursOn, howLong, dayIn, timeIn, nextUsHoliday, usSession } from "./hours";

const at = (text: string) => Date.parse(text);
const iso = (time: number) => new Date(time).toISOString().slice(0, 16);

describe("US market hours", () => {
  it("opens at 8 pm India time in winter and 7 pm in summer", () => {
    expect(timeIn("Asia/Kolkata", usSession(at("2026-12-28T06:00Z")).open)).toMatch(/^8:00.pm$/i);
    expect(timeIn("Asia/Kolkata", usSession(at("2027-07-07T06:00Z")).open)).toMatch(/^7:00.pm$/i);
  });
  it("follows the change to summer time, on Sunday 14 March 2027", () => {
    expect(iso(usSession(at("2027-03-12T10:00Z")).open)).toBe("2027-03-12T14:30");
    expect(iso(usSession(at("2027-03-13T10:00Z")).open)).toBe("2027-03-15T13:30");
  });
  it("stays on the running day until it closes, then moves on", () => {
    expect(iso(usSession(at("2026-12-28T20:59Z")).open)).toBe("2026-12-28T14:30");
    expect(iso(usSession(at("2026-12-28T21:00Z")).open)).toBe("2026-12-29T14:30");
    expect(iso(usSession(at("2026-12-29T01:00Z")).open)).toBe("2026-12-29T14:30"); // evening in New York
  });
  it("skips a holiday and the weekend after it", () => {
    expect(iso(usSession(at("2026-12-31T22:00Z")).open)).toBe("2027-01-04T14:30");
    expect(nextUsHoliday(at("2026-12-28T06:00Z"))).toEqual({ date: "2027-01-01", name: "New Year's Day" });
    expect(nextUsHoliday(at("2031-01-01T06:00Z"))).toBeNull();
  });
  it("knows the short day after Thanksgiving", () => {
    expect(usSession(at("2027-11-26T10:00Z"))).toMatchObject({ isShort: true, close: at("2027-11-26T18:00Z") });
  });
  it("has no holiday on a weekend, which would be a typing mistake", () => {
    expect(Object.keys(US_HOLIDAYS).filter((d) => new Date(d).getUTCDay() % 6 === 0)).toEqual([]);
  });
});

it("shows every market in India time", () => {
  const winter = MARKETS.map((m) => { const h = hoursOn(m, at("2026-12-28T06:00Z")); return `${m.flag} ${iso(h.open + 5.5 * 3600_000).slice(11)}-${iso(h.close + 5.5 * 3600_000).slice(11)}`; });
  expect(winter).toEqual(["IN 09:15-15:30", "US 20:00-02:30", "GB 13:30-22:00", "IE 13:30-22:00", "DE 13:30-22:00", "NL 13:30-22:00", "JP 05:30-12:00", "HK 07:00-13:30", "CN 07:00-12:30"]);
});

it("writes days and waiting times simply", () => {
  const now = at("2026-12-28T06:00Z");
  expect(dayIn("Asia/Kolkata", at("2026-12-28T14:30Z"), now)).toBe("today");
  expect(dayIn("Asia/Kolkata", at("2026-12-28T21:00Z"), now)).toBe("tomorrow"); // 2:30 am in India
  expect(dayIn("Asia/Kolkata", at("2027-01-04T14:30Z"), now)).toMatch(/^Mon, 4 Jan$/);
  expect([howLong(1), howLong(90 * 60_000), howLong(50 * 3600_000)]).toEqual(["1 min", "1 h 30 min", "2 d 2 h"]);
});
