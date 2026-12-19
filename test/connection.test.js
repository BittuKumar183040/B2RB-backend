import { expect, it } from "vitest";
import { databaseConnection } from "../src/db/connection.js";

it("keeps the project CA when the supplied URL contains SSL options", () => {
  const connection = databaseConnection({
    DATABASE_URL: "postgres://app@db.example/defaultdb?sslmode=require&application_name=b2rb",
    DATABASE_CA_CERT: "first\\nsecond",
  });
  expect(connection.connectionString).toBe("postgres://app@db.example/defaultdb?application_name=b2rb");
  expect(connection.ssl).toEqual({ ca: "first\nsecond", rejectUnauthorized: true });
});

it("preserves URL settings without a custom CA", () => {
  const url = "postgres://localhost/b2rb?sslmode=disable";
  expect(databaseConnection({ DATABASE_URL: url })).toEqual({ connectionString: url });
});
