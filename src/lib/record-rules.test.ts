import { describe, expect, it } from "vitest";
import { folderDriver, expiryState } from "./record-rules";
describe("driver folder ownership", () => {
  it("registers only for the driver in the open folder", () => {
    expect(folderDriver("heidari", "heidari")).toBe("heidari");
    expect(() => folderDriver("heidari", "asadi")).toThrow();
  });
});
describe("advance document warnings", () => {
  it("warns before expiry using the document lead time", () => {
    expect(expiryState("2026-12-21", 15, "2026-12-06").status).toBe("warning");
    expect(expiryState("2026-12-22", 15, "2026-12-06").status).toBe("valid");
  });
  it("continues warning about expired documents", () => {
    expect(expiryState("2026-12-05", 15, "2026-12-06")).toEqual({ days: -1, status: "expired" });
  });
});
