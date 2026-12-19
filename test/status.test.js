import express from "express";
import request from "supertest";
import { afterEach, describe, expect, it, vi } from "vitest";
import app from "../src/app.js";
import db from "../src/db/knex/knex.js";
import { resumeSchema } from "../src/resumes/index.js";
import { statusHandler } from "../src/status.js";

function monitor() {
  return express().get("/status", statusHandler());
}

function probes() {
  const sql = vi.spyOn(db, "raw").mockReturnValue({ timeout: () => Promise.resolve() });
  const web = vi.fn()
    .mockResolvedValueOnce(new Response("<div id=\"root\"></div><script type=\"module\" src=\"/assets/app.js\"></script>"))
    .mockResolvedValueOnce(new Response(null, { headers: { "Content-Type": "text/javascript" } }));
  vi.stubGlobal("fetch", web);
  return { sql, web };
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("status", () => {
  it("shows the same checks on the human-readable page", async () => {
    probes();
    await request(app).get("/status/view").expect(200).expect("Content-Type", /html/).expect(/All core checks passed/);
  });

  it("shares a read-only probe and checks the frontend bundle", async () => {
    const { sql, web } = probes();
    const api = monitor();
    const { body } = await request(api).get("/status").expect("Cache-Control", "no-store").expect(200);
    expect(body).toMatchObject({ status: "healthy", backend: { ok: true }, database: { ok: true }, frontend: { ok: true } });
    await request(api).get("/status").expect(200);
    expect(sql).toHaveBeenCalledTimes(1);
    expect(web).toHaveBeenCalledTimes(2);
  });

  it("returns a safe database diagnostic without leaking connection details", async () => {
    const { sql } = probes();
    sql.mockImplementation(() => {
      throw Object.assign(new Error("sensitive SQL"), { code: "42P01" });
    });
    const { body, text } = await request(monitor()).get("/status").expect(503);
    expect(body.database.detail).toBe("Missing table");
    expect(body.frontend.ok).toBe(true);
    expect(text).not.toContain("sensitive SQL");
  });

  it("distinguishes a frontend failure from a database outage", async () => {
    const { web } = probes();
    web.mockReset().mockResolvedValue(new Response(null, { status: 502 }));
    const { body } = await request(monitor()).get("/status").expect(503);
    expect(body.frontend.detail).toBe("HTTP 502");
    expect(body.database.ok).toBe(true);
  });

  it("rejects a fallback HTML page served in place of the script", async () => {
    const { web } = probes();
    web.mockReset().mockResolvedValueOnce(new Response("<div id=\"root\"></div><script src=\"/index.js\"></script>")).mockResolvedValueOnce(new Response(null, { headers: { "Content-Type": "text/html" } }));
    const { body } = await request(monitor()).get("/status").expect(503);
    expect(body.frontend.detail).toBe("Script missing");
  });
});

describe("API documentation", () => {
  it("serves a same-origin UI and assets", async () => {
    await request(app).get("/docs").expect(200).expect(/swagger-ui/);
    await request(app).get("/docs/init.js").expect(200).expect(/validatorUrl: null/);
    await request(app).head("/docs/swagger-ui-bundle.js").expect(200).expect("Content-Type", /javascript/);
    await request(app).head("/docs/swagger-ui.css").expect(200).expect("Content-Type", /css/);
  });

  it("documents the session cookie and a valid editable draft", async () => {
    const { body } = await request(app).get("/openapi.json").expect(200);
    expect(body.paths["/auth/me"].get.security).toEqual([{ session: [] }]);
    expect(body.components.securitySchemes.session.in).toBe("cookie");
    expect(body.paths["/api/resumes/{id}"].delete.responses[204]).toBeDefined();
    expect(resumeSchema.safeParse(body.components.schemas.ResumeInput.example).success).toBe(true);
  });
});
