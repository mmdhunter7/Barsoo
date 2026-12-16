import { describe, expect, it } from "vitest";
import { buildDriverSms, buildPassengerSms, normalizeIranMobile, type SmsMission } from "@/lib/sms";

const mission: SmsMission = {
  kind: "mission",
  date: "2026-11-24",
  departureTime: "08:30",
  originLabel: "دفتر کرمان",
  destinationLabel: "کارخانه فولاد گهرزمین",
  driverName: "رضا احمدی",
  driverPhone: "09120000000",
  vehicleLabel: "ون — ۱۲ ب ۳۴۵",
  stops: [{ name: "علی کریمی" }, { name: "مریم صادقی" }],
};

describe("mission SMS", () => {
  it("driver SMS has origin, destination, departure time and passenger names", () => {
    const t = buildDriverSms(mission);
    expect(t).toContain("مبدا: دفتر کرمان");
    expect(t).toContain("مقصد: کارخانه فولاد گهرزمین");
    expect(t).toContain("ساعت حرکت: ۰۸:۳۰");
    expect(t).toContain("علی کریمی");
    expect(t).toContain("مریم صادقی");
  });
  it("passenger SMS names the passenger, driver and times", () => {
    const t = buildPassengerSms(mission, mission.stops[0]!);
    expect(t).toContain("علی کریمی");
    expect(t).toContain("راننده: رضا احمدی");
    expect(t).toContain("ساعت حرکت: ۰۸:۳۰");
  });
  it("normalizes Iranian mobile numbers", () => {
    expect(normalizeIranMobile("+98 912 000 0000")).toBe("09120000000");
    expect(normalizeIranMobile("۰۹۱۲۰۰۰۰۰۰۰")).toBe("09120000000");
    expect(normalizeIranMobile("021-1234")).toBeNull();
  });
});
