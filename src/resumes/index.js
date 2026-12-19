import { randomBytes } from "node:crypto";
import express from "express";
import { z } from "zod/v4";
import db from "../db/knex/knex.js";
import { hasAccounts } from "../env.js";
import { verifyToken } from "../middleware/verify-token.js";

const router = express.Router();
export const templates = [
  { id: "folio", name: "Folio", description: "A compact A4 layout with serif typography, inline links and detailed project highlights.", accent: "slate", category: "Compact serif" },
  { id: "executive", name: "Executive", description: "A Letter layout with a summary, ruled headings and editable page breaks for longer careers.", accent: "blue", category: "Multi-page" },
  { id: "minimal", name: "Minimal", description: "A clean, ATS-friendly single-column layout.", accent: "slate", category: "Classic" },
  { id: "modern", name: "Modern", description: "A polished contemporary layout with clear section hierarchy.", accent: "blue", category: "Professional" },
  { id: "sharp", name: "Sharp", description: "Strong typography and confident section headings.", accent: "violet", category: "Professional" },
  { id: "compact", name: "Compact", description: "Space-efficient formatting for detailed career histories.", accent: "amber", category: "Compact" },
];
const contentSchema = z.object({
  style: z.object({
    font: z.string().regex(/^[\w -]{1,60}$/).optional(),
    size: z.number().min(8).max(16).optional(),
    spacing: z.number().min(1).max(2).optional(),
    accent: z.string().regex(/^#[\da-f]{6}$/i).optional(),
    paper: z.enum(["a4", "letter", "legal"]).optional(),
    margin: z.number().min(8).max(60).optional(),
  }).strict().optional(),
  blocks: z.array(z.object({
    kind: z.enum(["name", "contact", "section", "summary", "skill", "role", "location", "intro", "topic", "bullet", "project", "degree", "school", "certificate", "break"]),
    text: z.string().max(5000),
    date: z.string().max(160),
  })).max(400).optional(),
  header: z.record(z.string(), z.unknown()),
  experiences: z.array(z.unknown()),
  projects: z.array(z.unknown()),
  skills: z.array(z.unknown()),
  education: z.array(z.unknown()),
  certifications: z.array(z.unknown()),
}).strict();
export const resumeSchema = z.object({
  title: z.string().trim().min(1).max(160),
  template: z.string().trim().min(1).max(80),
  content: contentSchema,
}).strict();

router.get("/templates", (_req, res) => res.json({ templates }));
// Keep the capability separate from user-editable content on every read and write.
function fields() {
  return ["id", "title", "template", db.raw("content - '_share' as content"), "created_at", "updated_at"];
}

router.use((_req, res, next) => {
  res.set({ "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow" });
  next();
});
router.get("/shared/:token", async (req, res) => {
  const [id, key, ...extra] = req.params.token.split(".");
  const missing = () => res.status(404).json({ message: "This link is unavailable." });
  if (!z.uuid().safeParse(id).success || !/^[\da-f]{64}$/.test(key ?? "") || extra.length)
    return missing();
  const resume = await db("resumes").where({ id }).whereRaw("content->>'_share' = ?", [key]).first("template", db.raw("content - '_share' as content"), "updated_at");
  if (!resume)
    return missing();
  const { blocks = [], style, ...classic } = resume.content;
  resume.content = ["folio", "executive"].includes(resume.template)
    ? { style, blocks: blocks.map(row => row.kind === "break" ? { kind: "break", text: "", date: "" } : row) }
    : { ...classic, style };
  return res.json({ resume });
});
router.use(hasAccounts ? verifyToken : (_req, res) => res.status(503).json({ message: "Saved resumes are unavailable until the backend database and signing key are configured." }));
router.param("id", (req, res, next, id) => {
  if (!z.uuid().safeParse(id).success)
    return res.status(404).json({ message: "Resume not found" });
  return next();
});
router.route("/:id/share").all(async (req, res, next) => {
  const { id } = req.params;
  const query = db("resumes").where({ id, user_email: req.user.email });
  const field = db.raw("content->>'_share' as key");
  let row;
  if (req.method === "GET" || req.method === "HEAD") {
    row = await query.first(field);
  }
  else if (req.method === "POST" || req.method === "DELETE") {
    const content = req.method === "POST"
      ? db.raw("jsonb_set(content, '{_share}', to_jsonb(?::text))", [randomBytes(32).toString("hex")])
      : db.raw("content - '_share'");
    [row] = await query.update({ content }).returning([field]);
  }
  else {
    return next();
  }
  if (!row)
    return res.status(404).json({ message: "Resume not found" });
  return res.json({ token: row.key ? `${id}.${row.key}` : null });
});
router.get("/", async (req, res, next) => {
  try {
    const resumes = await db("resumes").select("id", "title", "template", "created_at", "updated_at", db.raw("(content->>'_share' is not null) as shared")).where({ user_email: req.user.email }).orderBy("updated_at", "desc");
    res.json({ resumes });
  }
  catch (error) { next(error); }
});
router.post("/", async (req, res, next) => {
  try {
    const parsed = resumeSchema.safeParse(req.body);
    if (!parsed.success)
      return res.status(400).json({ message: "Invalid resume data", errors: parsed.error.issues });
    if (!templates.some(item => item.id === parsed.data.template))
      return res.status(400).json({ message: "Unknown resume template" });
    const [resume] = await db("resumes").insert({ ...parsed.data, user_email: req.user.email }).returning(["id", "title", "template", "content", "created_at", "updated_at"]);
    return res.status(201).json({ resume });
  }
  catch (error) { return next(error); }
});
router.get("/:id", async (req, res, next) => {
  try {
    const resume = await db("resumes").where({ id: req.params.id, user_email: req.user.email }).first(fields());
    if (!resume)
      return res.status(404).json({ message: "Resume not found" });
    return res.json({ resume });
  }
  catch (error) { return next(error); }
});
router.put("/:id", async (req, res, next) => {
  try {
    const parsed = resumeSchema.safeParse(req.body);
    if (!parsed.success)
      return res.status(400).json({ message: "Invalid resume data", errors: parsed.error.issues });
    if (!templates.some(item => item.id === parsed.data.template))
      return res.status(400).json({ message: "Unknown resume template" });
    // Preserve the current grant atomically, including a revoke concurrent with autosave.
    const content = db.raw(`?::jsonb || jsonb_strip_nulls(jsonb_build_object('_share', content->'_share'))`, [JSON.stringify(parsed.data.content)]);
    const [resume] = await db("resumes").where({ id: req.params.id, user_email: req.user.email }).update({ ...parsed.data, content, updated_at: db.raw("EXTRACT(EPOCH FROM NOW())::INTEGER") }).returning(fields());
    if (!resume)
      return res.status(404).json({ message: "Resume not found" });
    return res.json({ resume });
  }
  catch (error) { return next(error); }
});
router.delete("/:id", async (req, res, next) => {
  try {
    const deleted = await db("resumes").where({ id: req.params.id, user_email: req.user.email }).del();
    if (!deleted)
      return res.status(404).json({ message: "Resume not found" });
    return res.status(204).end();
  }
  catch (error) { return next(error); }
});

export default router;
