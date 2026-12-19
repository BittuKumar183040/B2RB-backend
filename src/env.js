import dotenv from "dotenv";
import { z } from "zod/v4";

if (process.env.NODE_ENV !== "production") {
  dotenv.config();
}

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  PORT: z.coerce.number().default(3000),

  JWT_SECRET: z.string().optional(),
  FRONTEND_URL: z.url(),
  COOKIE_SAME_SITE: z.enum(["lax", "none"]).default("lax"),
  BACKEND_URL: z.url(),

  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),

  DATABASE_URL: z.string().optional(),
  DATABASE_CA_CERT: z.string().optional(),
  DB_HOST: z.string().optional(),
  DB_PORT: z.coerce.number().default(5432),
  DB_NAME: z.string().optional(),
  DB_USER: z.string().optional(),
  DB_PASSWORD: z.string().optional(),
});

// eslint-disable-next-line import/no-mutable-exports
let env;

try {
  const defaults = process.env.VERCEL
    ? {
        FRONTEND_URL: "https://b2rb.betoo.co.in",
        BACKEND_URL: "https://b2rb-api.betoo.co.in",
      }
    : {};
  env = envSchema.parse({ ...defaults, ...process.env });
}
catch (error) {
  if (error instanceof z.ZodError) {
    console.error(
      "Environment validation failed:\n",
      error.issues.map(i => `• ${i.path}: ${i.message}`).join("\n"),
    );
  }
  else {
    console.error(error);
  }
  process.exit(1);
}

export const hasDatabase = Boolean(env.DATABASE_URL || (env.DB_HOST && env.DB_NAME && env.DB_USER && env.DB_PASSWORD));
export const hasAccounts = Boolean(hasDatabase && env.JWT_SECRET);
export const hasGoogle = Boolean(hasAccounts && env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
export { env };
