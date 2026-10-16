import { describe, expect, it } from "vitest";
import { addDays, dateInTz, isValidDateStr, isValidTimezone, lastNDays } from "@/lib/dates";

describe("timezone-aware day boundaries", () => {
  const instant = new Date("2026-10-16T04:30:00Z"); // late evening Oct 15 in Chicago, morning Oct 16 in India
  it("assigns the same instant to different calendar days per timezone", () => {
    expect(dateInTz(instant, "America/Chicago")).toBe("2026-10-15");
    expect(dateInTz(instant, "Asia/Kolkata")).toBe("2026-10-16");
    expect(dateInTz(instant, "UTC")).toBe("2026-10-16");
  });
  it("handles the day boundary exactly at local midnight", () => {
    expect(dateInTz(new Date("2026-10-15T18:29:59Z"), "Asia/Kolkata")).toBe("2026-10-15");
    expect(dateInTz(new Date("2026-10-15T18:30:00Z"), "Asia/Kolkata")).toBe("2026-10-16");
  });
  it("handles DST changes", () => { expect(dateInTz(new Date("2026-11-01T06:30:00Z"), "America/New_York")).toBe("2026-11-01"); });
  it("falls back to UTC for an invalid timezone", () => { expect(dateInTz(instant, "Not/AZone")).toBe("2026-10-16"); });
});
describe("date helpers", () => {
  it("validates dates and timezones", () => {
    expect(isValidDateStr("2026-02-29")).toBe(false); expect(isValidDateStr("2028-02-29")).toBe(true); expect(isValidDateStr("2026-1-1")).toBe(false);
    expect(isValidTimezone("Asia/Kolkata")).toBe(true); expect(isValidTimezone("Mars/Base")).toBe(false);
  });
  it("adds days across month/year boundaries", () => { expect(addDays("2026-12-31", 1)).toBe("2027-01-01"); expect(addDays("2026-03-01", -1)).toBe("2026-02-28"); });
  it("builds inclusive N-day ranges oldest first", () => { expect(lastNDays("2026-10-15", 3)).toEqual(["2026-10-13", "2026-10-14", "2026-10-15"]); });
});
