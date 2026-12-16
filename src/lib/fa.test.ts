import { describe, expect, it } from "vitest";
import { isValidUsername, normalizeUsername, toFaDigits, usernameToEmail } from "./fa";

describe("username accounts", () => {
  it("maps a username to its fixed internal sign-in address", () => {
    expect(usernameToEmail("  Ali.Rezaei ")).toBe("ali.rezaei@barsoo.local");
  });

  it("accepts Persian digits typed in a username", () => {
    expect(normalizeUsername("driver۰۱")).toBe("driver01");
  });

  it("rejects usernames that are too short or use Persian letters", () => {
    expect(isValidUsername("ab")).toBe(false);
    expect(isValidUsername("علی")).toBe(false);
    expect(isValidUsername("driver_01")).toBe(true);
  });
});

describe("Persian digits", () => {
  it("converts latin digits to Persian", () => {
    expect(toFaDigits(2026)).toBe("۲۰۲۶");
  });
});
