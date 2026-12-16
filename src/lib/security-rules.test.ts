import { describe, expect, it } from "vitest";
import { ownedAvatarPath, personDatabaseError } from "./security-rules";

describe("privileged avatar cleanup", () => {
  it("keeps another person's avatar out of privileged deletion", () => {
    expect(ownedAvatarPath("other-user/photo.png", "target-user")).toBeNull();
  });
  it("accepts only the target's own object folder", () => {
    expect(ownedAvatarPath("target-user/photo.png", "target-user")).toBe("target-user/photo.png");
    expect(ownedAvatarPath("target-user-extra/photo.png", "target-user")).toBeNull();
  });
  it("rejects path traversal and encoded object paths", () => {
    for (const path of ["target-user/../other/photo.png", "target-user/%2e%2e/photo.png", "target-user/\\other.png", "https://example.com/photo.png"])
      expect(ownedAvatarPath(path, "target-user")).toBeNull();
  });
});

describe("account errors", () => {
  it("does not expose foreign-key constraint details", () => {
    expect(personDatabaseError('insert on table "drivers" violates constraint "drivers_vehicle_id_fkey"')).not.toMatch(/drivers|constraint|fkey/);
  });
});