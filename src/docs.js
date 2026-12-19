import { createRequire } from "node:module";
import { Router } from "express";
import spec from "./openapi.js";

const docs = Router();
const require = createRequire(import.meta.url);
const css = require.resolve("swagger-ui-dist/swagger-ui.css");
const js = require.resolve("swagger-ui-dist/swagger-ui-bundle.js");

docs.get("/openapi.json", (_req, res) => res.json(spec));
docs.get("/docs/swagger-ui.css", (_req, res) => res.sendFile(css));
docs.get("/docs/swagger-ui-bundle.js", (_req, res) => res.sendFile(js));
docs.get("/docs/init.js", (_req, res) => {
  res.type("js").send(`
    SwaggerUIBundle({
      dom_id: "#swagger-ui",
      url: "/openapi.json",
      validatorUrl: null,
      deepLinking: true,
      withCredentials: true,
      defaultModelsExpandDepth: -1,
      requestInterceptor: request => {
        if (new URL(request.url, location.href).origin !== location.origin)
          throw new Error("Only same-origin requests are supported.");
        return request;
      }
    });
  `);
});

docs.get("/docs", (_req, res) => {
  res.type("html").send(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>B2RB API documentation</title>
  <link rel="icon" href="data:,">
  <link rel="stylesheet" href="/docs/swagger-ui.css">
  <style>
    body { margin:0; background:#fafafa; }
    nav { background:#102d2a; color:white; padding:18px 5%; display:flex; align-items:center; gap:20px; font:600 14px system-ui; flex-wrap:wrap; }
    nav strong { margin-right:auto; font-size:18px; }
    nav a { color:#acffdf; }
  </style>
</head>
<body>
  <nav><strong>B2RB / API</strong><a href="/status/view">System status</a><a href="/openapi.json">OpenAPI JSON</a></nav>
  <main id="swagger-ui"></main>
  <script src="/docs/swagger-ui-bundle.js"></script>
  <script src="/docs/init.js"></script>
</body>
</html>`);
});

export default docs;
