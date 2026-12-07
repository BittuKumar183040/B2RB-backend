import { describe, expect, it, vi } from "vitest";
import migration from "../migrations/003-password-hashes.cjs";
import db from "../src/db/knex/knex.js";
import { checkEmailPassword } from "../src/repo/user.js";

vi.mock("../src/db/knex/knex.js", () => ({ default: vi.fn() }));

describe("existing credentials", () => {
  it("preserves long passwords and leaves Google-only accounts without password access", async () => {
    const password = "a".repeat(72);
    const legacy = { email: "member@example.test", password: password + "b" };
    const google = { email: "google@example.test", password: null };
    const accounts = [legacy, google];
    const table = {
      select: () => table,
      whereNotNull: () => table,
      limit: n => accounts.filter(row => row.password !== null).slice(0, n),
      where: ({ email }) => ({
        first: () => accounts.find(row => row.email === email),
        update: fields => Object.assign(accounts.find(row => row.email === email), fields),
      }),
    };
    db.mockReturnValue(table);
    db.schema = { alterTable: vi.fn() };

    await migration.up(db);
    expect(legacy.password).toBeNull();
    expect(legacy.password_hash).toMatch(/^\$2/);
    expect(await checkEmailPassword(legacy.email, password + "b")).toEqual({ valid: true });
    expect(await checkEmailPassword(legacy.email, password + "c")).toEqual({ valid: false });
    expect(await checkEmailPassword(google.email, password)).toEqual({ valid: false });
  });
});
