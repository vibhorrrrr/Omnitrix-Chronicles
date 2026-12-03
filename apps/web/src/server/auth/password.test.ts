import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "./password";

describe("password hashing", () => {
  it("verifies the correct password", async () => {
    const hash = await hashPassword("correct horse 1");
    expect(await verifyPassword("correct horse 1", hash)).toBe(true);
  });

  it("rejects a wrong password", async () => {
    const hash = await hashPassword("correct horse 1");
    expect(await verifyPassword("wrong horse 1", hash)).toBe(false);
  });

  it("never stores the plaintext and salts each hash", async () => {
    const a = await hashPassword("same-password-1");
    const b = await hashPassword("same-password-1");
    expect(a).not.toContain("same-password-1");
    expect(a).not.toBe(b);
    expect(a.startsWith("scrypt$")).toBe(true);
  });

  it.each(["", "garbage", "bcrypt$1$2$3$4$5", "scrypt$x$8$1$abc$def", "scrypt$16384$8$1$abc$"])(
    "returns false for malformed stored hash %j",
    async (stored) => {
      expect(await verifyPassword("anything1", stored)).toBe(false);
    },
  );
});
