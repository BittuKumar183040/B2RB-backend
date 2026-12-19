# B2RB - Backend

Includes API Server utilities:

- [morgan](https://www.npmjs.com/package/morgan)
  - HTTP request logger middleware for node.js
- [helmet](https://www.npmjs.com/package/helmet)
  - Helmet helps you secure your Express apps by setting various HTTP headers. It's not a silver bullet, but it can help!
- [cors](https://www.npmjs.com/package/cors)
  - CORS is a node.js package for providing a Connect/Express middleware that can be used to enable CORS with various options.

Development utilities:

- [eslint](https://www.npmjs.com/package/eslint)
  - ESLint is a tool for identifying and reporting on patterns found in ECMAScript/JavaScript code.
- [vitest](https://www.npmjs.com/package/vitest)
  - Next generation testing framework powered by Vite.
- [zod](https://www.npmjs.com/package/zod)
  - Validated env with zod schema
- [supertest](https://www.npmjs.com/package/supertest)
  - HTTP assertions made easy via superagent.

## Setup

```
npm ci
```

## Lint

```
npm run lint
```

## Test

```
npm test
```

## Development

```
npm run dev
```

## Connecting the frontend

Set `VITE_API_URL` in the frontend build to the backend origin. Set `FRONTEND_URL` and `BACKEND_URL` on the backend to the respective origins. Use HTTPS sibling domains in production so the browser can send the session cookie. If the two origins are on separate sites, set `COOKIE_SAME_SITE=none` and use HTTPS. Browsers that block third-party cookies require same-site domains. Register the backend’s `/auth/google/callback` URL with Google.

Vercel installs from `package-lock.json`. Configure the PostgreSQL, Google OAuth and JWT environment variables listed in `src/env.js`. Apply migrations with `npm run knex -- migrate:latest` against the deployment database before serving traffic. The standalone server runs migrations at startup.

On Vercel the default origins are `https://b2rb.betoo.co.in` and `https://b2rb-api.betoo.co.in`, with same-site cookies. Custom origins and cookie settings override those defaults. Set `DATABASE_URL` or the individual `DB_*` variables and `JWT_SECRET` to enable accounts. Google sign-in additionally requires `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`. The template catalog is public.

### Production PostgreSQL

Set `DATABASE_URL` to the application role URL and `DATABASE_CA_CERT` to the Aiven project CA in PEM format. With a custom CA the connection verifies the hostname and certificate chain. URL SSL flags are removed so they cannot override the CA.

The production role `b2rb_app` uses the `b2rb` schema and only has application data permissions there. Run migrations separately with a schema owner connection and `search_path=b2rb`. Check `SELECT current_schema()` before migrating. Keep owner credentials out of the runtime environment.

### Monitoring and API testing

- `GET /status` returns JSON. A healthy check returns 200. A failed core check returns 503. A network failure or timeout can mean the API itself is down.
- `GET /status/view` displays the same result as HTML. Results are shared per instance for up to ten seconds. The frontend check fetches the HTML and checks the script response. The database check resolves the runtime tables and columns without returning rows. Neither check writes data or tests an interactive login.
- `GET /docs` opens Swagger UI. Use **Try it out** on `POST /auth/login`, then execute `GET /auth/me`. The browser supplies the session cookie. Test mutations with disposable drafts, then execute `POST /auth/logout` and reload. Google authentication requires a browser redirect.
- `GET /openapi.json` returns the OpenAPI 3.1 specification.
