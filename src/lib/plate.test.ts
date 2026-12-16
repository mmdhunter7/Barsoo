import { describe, expect, it } from "vitest";
import { formatPlate, parsePlate, plateDigits } from "./plate";

describe("Iranian vehicle plates", () => {
  it("splits the reference plate into its four physical segments", () => {
    expect(parsePlate("۱۲ ب ۳۴۵ ایران ۱۱")).toEqual({ first: "12", letter: "ب", serial: "345", region: "11" });
  });
  it("preserves existing plate values through editing", () => {
    const value = "45 ع 321 ایران 65";
    const parts = parsePlate(value);
    if (!parts) throw new Error("Expected recognized plate");
    expect(formatPlate(parts)).toBe(value);
  });
  it("keeps partial entry and leading zeroes without losing a segment", () => {
    expect(parsePlate(formatPlate({ first: "01", letter: "ب", serial: "", region: "11" }))).toEqual({ first: "01", letter: "ب", serial: "", region: "11" });
  });
  it("recognizes existing plates entered from right to left", () => {
    expect(parsePlate("۴۵ ایران ۶۳۵ م ۸۸")).toEqual({ first: "88", letter: "م", serial: "635", region: "45" });
    expect(parsePlate("۶۵ ایران ۸۶۱ م۵۳")).toEqual({ first: "53", letter: "م", serial: "861", region: "65" });
  });
  it("normalizes number entry and excludes nonnumeric characters", () => {
    expect(plateDigits("۰۱a۲۳", 2)).toBe("01");
    expect(plateDigits("٣٤٥", 3)).toBe("345");
  });
});