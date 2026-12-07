import request from "supertest";
import { describe, it } from "vitest";
import app from "../src/app.js";

describe("public API", () => {
  it("lists templates", () => request(app).get("/api/resumes/templates").expect(200).expect(({ body }) => {
    if (!body.templates.some(template => template.id === "minimal"))
      throw new Error("Missing minimal template");
  }));
  it("requires authentication for saved resumes", () => request(app).get("/api/resumes").expect(401));
  it("rejects incomplete registration", () => request(app).post("/auth/register").send({}).expect(400));
  it("rejects missing login data", () => request(app).post("/auth/login").expect(400));
});
