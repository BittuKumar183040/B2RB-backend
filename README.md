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

On Vercel the default origins are `https://b2-rb.vercel.app` and `https://b2-rb-backend.vercel.app`, with cross-site cookies enabled. Custom origins and cookie settings override those defaults. Set `DATABASE_URL` or the individual `DB_*` variables and `JWT_SECRET` to enable accounts. Google sign-in additionally requires `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`. The template catalog is public.
