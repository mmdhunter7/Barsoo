import { describe, expect, it } from "vitest";
import {
  buildPayrollPayload,
  calculatePayroll,
  currentJalaliMonth,
  jalaliMonthRange,
  recentJalaliMonths,
  shiftJalaliMonth,
} from "./accounting";

describe("Jalali accounting months", () => {
  it("uses the exact Gregorian bounds of Farvardin 1404", () => {
    expect(jalaliMonthRange("1404-01")).toEqual({ from: "2025-03-21", to: "2025-04-20", label: "فروردین 1404" });
  });

  it("uses the exact Gregorian bounds of Azar 1404", () => {
    expect(jalaliMonthRange("1404-09")).toEqual({ from: "2025-11-22", to: "2025-12-21", label: "آذر 1404" });
  });

  it("crosses the Jalali year without skipping a month", () => {
    expect(shiftJalaliMonth("1404-12", 1)).toBe("1405-01");
    expect(recentJalaliMonths(2, new Date("2026-12-14T12:00:00Z"))).toEqual(["1405-09", "1405-08"]);
    expect(currentJalaliMonth(new Date("2026-03-21T12:00:00Z"))).toBe("1405-01");
  });
});

describe("driver payroll formula", () => {
  it("adds fixed salary, each mission fee and each standby fee", () => {
    expect(calculatePayroll(20_000_000, [{ fee: 2_000_000 }, { fee: 3_500_000 }], [{ fee: 500_000 }, { fee: 500_000 }])).toMatchObject({
      fixedSalary: 20_000_000,
      missionCount: 2,
      missionTotal: 5_500_000,
      standbyCount: 2,
      standbyTotal: 1_000_000,
      grandTotal: 26_500_000,
    });
  });

  it("does not invent amounts for unpriced records and reports them", () => {
    const result = calculatePayroll(10_000_000, [{ fee: null }, { fee: 1_000_000 }], [{ fee: null }]);
    expect(result.grandTotal).toBe(11_000_000);
    expect(result.unpricedMissionCount).toBe(1);
    expect(result.unpricedStandbyCount).toBe(1);
  });

  it("stores the same calculated details in the driver's monthly statement", () => {
    const payload = buildPayrollPayload({
      driverId: "driver-1",
      driverName: "راننده آزمایشی",
      month: "1404-09",
      salary: 12_000_000,
      missions: [{ id: "m1", mission_date: "2025-11-22", origin_label: "کرمان", destination_label: "بردسیر", fee: 800_000 }],
      standby: [{ id: "s1", duty_date: "2025-11-23", notes: null, fee: 200_000 }],
    });
    expect(payload.grandTotal).toBe(13_000_000);
    expect(payload.driverId).toBe("driver-1");
    expect(payload.monthLabel).toBe("آذر 1404");
  });
});
