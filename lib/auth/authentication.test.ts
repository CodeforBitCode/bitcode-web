import { randomBytes, scryptSync } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { authenticateCredentials, type AuthenticationRepository } from "./authentication";
import { hashPassword } from "./password";

function repository(overrides: Partial<AuthenticationRepository> = {}) {
  return {
    findCredentialByEmail: vi.fn(),
    resetLoginFailures: vi.fn(),
    recordLoginFailure: vi.fn(),
    upgradePassword: vi.fn(),
    createSession: vi.fn().mockResolvedValue(true),
    ...overrides,
  } satisfies AuthenticationRepository;
}

describe("credential authentication", () => {
  it("creates a hashed, expiring session for a valid password", async () => {
    const passwordHash = await hashPassword("correct horse battery staple");
    const store = repository({
      findCredentialByEmail: vi.fn().mockResolvedValue({
        userId: "user-1",
        status: "active",
        passwordHash,
        failedLoginAttempts: 0,
        lockedUntil: null,
      }),
    });
    const now = new Date("2026-08-29T10:00:00.000Z");

    const result = await authenticateCredentials(
      { email: "staff@example.com", password: "correct horse battery staple" },
      store,
      now,
    );

    expect(result.ok).toBe(true);
    expect(store.resetLoginFailures).toHaveBeenCalledWith("user-1", now);
    expect(store.createSession).toHaveBeenCalledWith(
      "user-1",
      expect.stringMatching(/^[a-f0-9]{64}$/),
      new Date("2026-08-29T22:00:00.000Z"),
      now,
      passwordHash,
    );
    if (result.ok) {
      expect(result.token).not.toMatch(/^[a-f0-9]{64}$/);
    }
  });

  it("rejects a bad password and records the failure", async () => {
    const passwordHash = await hashPassword("correct horse battery staple");
    const store = repository({
      findCredentialByEmail: vi.fn().mockResolvedValue({
        userId: "user-1",
        status: "active",
        passwordHash,
        failedLoginAttempts: 1,
        lockedUntil: null,
      }),
    });
    const now = new Date("2026-08-29T10:00:00.000Z");

    await expect(
      authenticateCredentials(
        { email: "staff@example.com", password: "incorrect password here" },
        store,
        now,
      ),
    ).resolves.toEqual({ ok: false });
    expect(store.recordLoginFailure).toHaveBeenCalledWith(
      "user-1",
      new Date("2026-08-29T10:15:00.000Z"),
      now,
    );
    expect(store.createSession).not.toHaveBeenCalled();
  });
});

it("upgrades scrypt only after verification and stops on a concurrent change", async () => {
  const salt = randomBytes(16);
  const password = "local test passphrase";
  const key = scryptSync(password, salt, 64, { N: 16384, r: 8, p: 5 });
  const passwordHash = ["scrypt", 16384, 8, 5, salt.toString("base64url"), key.toString("base64url")].join("$");
  const store = repository({
    findCredentialByEmail: vi.fn().mockResolvedValue({
      userId: "user-1", status: "active", passwordHash, failedLoginAttempts: 0, lockedUntil: null,
    }),
  });
  const login = (value: string) => authenticateCredentials({ email: "staff@example.com", password: value }, store);
  expect((await login("wrong passphrase")).ok).toBe(false);
  expect(store.upgradePassword).not.toHaveBeenCalled();
  vi.mocked(store.upgradePassword).mockResolvedValueOnce(false).mockResolvedValueOnce(true);
  expect((await login(password)).ok).toBe(false);
  expect(store.createSession).not.toHaveBeenCalled();
  expect((await login(password)).ok).toBe(true);
  expect(store.upgradePassword).toHaveBeenCalledWith("user-1", passwordHash, expect.stringContaining("$argon2id$"));
});

it("uses independent salts", async () => {
  const a = await hashPassword("same test password");
  const b = await hashPassword("same test password");
  expect(a.split("$")[4] === b.split("$")[4]).toBe(false);
});
