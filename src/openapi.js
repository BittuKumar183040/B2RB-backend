import { z } from "zod/v4";
import { resumeSchema, templates } from "./resumes/index.js";

const string = { type: "string" };
const boolean = { type: "boolean" };
const integer = { type: "integer" };
const id = { type: "string", format: "uuid" };
const password = { type: "string", format: "password", writeOnly: true };
const email = { type: "string", format: "email", example: "test@example.com" };
const object = properties => ({ type: "object", properties });
const required = properties => ({ ...object(properties), required: Object.keys(properties) });
const array = items => ({ type: "array", items });
const json = schema => ({ "application/json": { schema } });
const ref = name => ({ $ref: `#/components/schemas/${name}` });
const check = object({ ok: boolean, detail: string, latencyMs: integer });
const message = object({ success: boolean, message: string });
const share = object({ token: { type: ["string", "null"] } });
const metadata = { id, title: string, template: string, created_at: integer, updated_at: integer };
const resume = object({ resume: object({ ...metadata, content: ref("Content") }) });
const { properties } = z.toJSONSchema(resumeSchema, { io: "input" });
const input = required({
  title: properties.title,
  template: { ...properties.template, enum: templates.map(item => item.id) },
  content: ref("Content"),
});
input.example = {
  title: "API test draft",
  template: "folio",
  content: {
    header: {},
    experiences: [],
    projects: [],
    skills: [],
    education: [],
    certifications: [],
    blocks: [{ kind: "name", text: "Alex Morgan", date: "" }, { kind: "section", text: "Experience", date: "" }, { kind: "bullet", text: "Built a **resume editor**.", date: "" }],
  },
};

const errors = {
  400: "Invalid request",
  401: "Invalid credentials or missing session",
  404: "Resume not found",
  500: "Internal server error",
  503: "Service unavailable",
};

function operation(tag, summary, schema, { body, auth, code = 200, failures = [], description } = {}) {
  const responses = { [code]: { description: summary, ...(schema && { content: json(schema) }) } };
  for (const status of new Set([...failures, ...(auth ? [401, 503] : []), 500]))
    responses[status] = { description: errors[status], content: json(message) };
  return {
    tags: [tag],
    summary,
    description,
    ...(auth && { security: [{ session: [] }] }),
    ...(body && { requestBody: { required: true, content: json(body) } }),
    responses,
  };
}

const health = object({
  status: { enum: ["healthy", "degraded"] },
  checkedAt: { type: "string", format: "date-time" },
  backend: check,
  database: check,
  frontend: check,
  accountsConfigured: boolean,
  googleSignInConfigured: boolean,
});
const status = operation("Service", "Check the API, database and frontend", health, {
  description: "Checks the frontend HTML and script, plus read access to the application tables. Results may be shared for 10 seconds. Configuration flags do not test a user login.",
});
status.responses[503] = { description: "One or more required checks failed", content: json(health) };
const oauth = { code: 302, failures: [503], description: "Browser redirect flow. Open /auth/google in a new tab instead of using Execute." };

export default {
  openapi: "3.1.0",
  info: {
    title: "B2RB Resume Builder API",
    version: "2.0.0",
    description: "These requests run against the current API and change real data. Use a test account. Start with POST /auth/login, then GET /auth/me. Your browser sends the HttpOnly cookie automatically. Use GET /api/resumes to find IDs. Log out and reload the page after testing.",
  },
  servers: [{ url: "/" }],
  components: {
    securitySchemes: { session: { type: "apiKey", in: "cookie", name: "token", description: "Sign in using POST /auth/login." } },
    schemas: { Content: properties.content, ResumeInput: input },
  },
  paths: {
    "/status": { get: status },
    "/": { get: operation("Service", "Get API information", message) },
    "/auth": { get: operation("Accounts", "Get authentication service information", message, { failures: [503] }) },
    "/auth/login": { post: operation("Accounts", "Sign in and set the session cookie", message, { body: required({ email, password }), failures: [400, 401, 503] }) },
    "/auth/me": { get: operation("Accounts", "Read the signed-in profile", object({ success: boolean, user: object({ id, email, name: string, picture: { type: ["string", "null"] }, createdAt: integer, updatedAt: integer }) }), { auth: true }) },
    "/auth/register": { post: operation("Accounts", "Create an account", message, { code: 201, body: required({ name: string, email, password }), failures: [400, 503] }) },
    "/auth/logout": { post: operation("Accounts", "Clear the session cookie", message, { failures: [503] }) },
    "/api/resumes/templates": { get: operation("Resumes", "List available templates", object({ templates: array(object({ id: string, name: string, description: string, accent: string, category: string })) })) },
    "/api/resumes": {
      get: operation("Resumes", "List my resumes", object({ resumes: array(object({ ...metadata, shared: boolean })) }), { auth: true }),
      post: operation("Resumes", "Create a resume", resume, { body: ref("ResumeInput"), code: 201, auth: true, failures: [400] }),
    },
    "/api/resumes/{id}/share": {
      parameters: [{ name: "id", in: "path", required: true, schema: id }],
      get: operation("Sharing", "Get the current share token or null", share, { auth: true, failures: [404] }),
      post: operation("Sharing", "Enable sharing or replace the existing link", share, { auth: true, failures: [404], description: "Anyone with the token can read future saved versions. Append the token to /share# on the frontend." }),
      delete: operation("Sharing", "Revoke the public link", share, { auth: true, failures: [404] }),
    },
    "/api/resumes/shared/{token}": {
      parameters: [{ name: "token", in: "path", required: true, schema: string }],
      get: operation("Sharing", "View a shared resume without signing in", object({ resume: object({ template: string, content: object({}), updated_at: integer }) }), { failures: [404] }),
    },
    "/api/resumes/{id}": {
      parameters: [{ name: "id", in: "path", required: true, schema: id }],
      get: operation("Resumes", "Read a resume", resume, { auth: true, failures: [404] }),
      put: operation("Resumes", "Replace a resume", resume, { auth: true, body: ref("ResumeInput"), failures: [400, 404], description: "Replaces all content. Use a test draft." }),
      delete: operation("Resumes", "Permanently delete a resume", null, { auth: true, code: 204, failures: [404] }),
    },
    "/auth/google": { get: operation("Google sign-in", "Start Google sign-in", null, oauth) },
    "/auth/google/callback": { get: {
      ...operation("Google sign-in", "Handle Google's redirect", null, { ...oauth, description: "Called by Google with the authorization code and state from the same browser session." }),
      parameters: ["code", "state"].map(name => ({ name, in: "query", schema: string })),
    } },
  },
};
