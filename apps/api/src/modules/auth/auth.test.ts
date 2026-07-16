import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "./password.js";
import { signAccessToken, signRefreshToken, verifyAccessToken, verifyRefreshToken } from "./jwt.js";

describe("password hashing", () => {
  it("verifies a matching password and rejects a wrong one", async () => {
    const hash = await hashPassword("correct-horse-battery-staple");
    await expect(verifyPassword("correct-horse-battery-staple", hash)).resolves.toBe(true);
    await expect(verifyPassword("wrong-password", hash)).resolves.toBe(false);
  });

  it("never stores the plaintext password in the hash", async () => {
    const plain = "correct-horse-battery-staple";
    const hash = await hashPassword(plain);
    expect(hash).not.toContain(plain);
  });
});

describe("JWT access/refresh tokens", () => {
  it("round-trips an access token payload", () => {
    const token = signAccessToken({ sub: "user-1", role: "admin" });
    const payload = verifyAccessToken(token);
    expect(payload.sub).toBe("user-1");
    expect(payload.role).toBe("admin");
  });

  it("round-trips a refresh token payload", () => {
    const token = signRefreshToken({ sub: "user-2" });
    const payload = verifyRefreshToken(token);
    expect(payload.sub).toBe("user-2");
  });

  it("rejects a tampered token", () => {
    const token = signAccessToken({ sub: "user-1", role: "user" });
    const tampered = token.slice(0, -2) + "xx";
    expect(() => verifyAccessToken(tampered)).toThrow();
  });

  it("does not accept a refresh token as an access token (different secrets)", () => {
    const refreshToken = signRefreshToken({ sub: "user-3" });
    expect(() => verifyAccessToken(refreshToken)).toThrow();
  });
});
