import request from "supertest";
import { expect, it } from "vitest";
import app from "../src/app.js";
import { resumeSchema } from "../src/resumes/index.js";

const content = { header: {}, experiences: [], projects: [], skills: [], education: [], certifications: [] };
const resume = { title: "Example", template: "minimal", content };

it("accepts classic drafts and bounded layout settings", () => {
  expect(resumeSchema.parse(resume)).toEqual(resume);
  const style = { size: 10.5, spacing: 1.5, paper: "letter", accent: "#057841", font: "Source Serif 4", margin: 28 };
  expect(resumeSchema.parse({ ...resume, content: { ...content, style } }).content.style).toEqual(style);
  for (const patch of [{ _share: "untrusted" }, { style: { size: 100 } }, { style: { accent: "invalid" } }])
    expect(resumeSchema.safeParse({ ...resume, content: { ...content, ...patch } }).success).toBe(false);
});

it("requires the owner's session to manage sharing", async () => {
  const path = "/api/resumes/f289dd65-a4ad-4920-8455-b9c1cf3d28c8/share";
  await request(app).get(path).expect(401);
  await request(app).post(path).expect(401);
  await request(app).delete(path).expect(401);
});

it("never opens a public draft by ID alone", async () => {
  await request(app).get("/api/resumes/shared/f289dd65-a4ad-4920-8455-b9c1cf3d28c8").expect(404).expect("Cache-Control", /no-store/);
});
