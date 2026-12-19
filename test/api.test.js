import request from "supertest";
import { describe, it } from "vitest";
import app from "../src/app.js";

describe("public API", () => {
  it("supports direct credentialed requests from the frontend", () => {
    const origin = new URL(process.env.FRONTEND_URL).origin;
    return request(app).options("/api/resumes").set("Origin", origin).set("Access-Control-Request-Method", "PUT").expect("Access-Control-Allow-Origin", origin).expect("Access-Control-Allow-Credentials", "true").expect(204);
  });
  it("starts Google sign-in with state in a signed cookie", () =>
    request(app).get("/auth/google").expect(302).expect(({ headers }) => {
      if (!new URL(headers.location).searchParams.has("state")
        || !headers["set-cookie"]?.some(cookie => cookie.startsWith("oauth_state.sig="))) {
        throw new Error("Missing signed OAuth state");
      }
    }));
  it("lists templates", () => request(app).get("/api/resumes/templates").expect(200).expect(({ body }) => {
    for (const id of ["minimal", "folio", "executive"]) {
      if (!body.templates.some(template => template.id === id))
        throw new Error(`Missing ${id} template`);
    }
  }));
  it("requires authentication for saved resumes", () => request(app).get("/api/resumes").expect(401));
  it("rejects incomplete registration", () => request(app).post("/auth/register").send({}).expect(400));
  it("rejects missing login data", () => request(app).post("/auth/login").expect(400));
});
