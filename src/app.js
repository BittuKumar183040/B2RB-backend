import cookieParser from "cookie-parser";
import cookieSession from "cookie-session";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import morgan from "morgan";
import googleAuth from "./auth/google-auth.js";
import passport from "./auth/google-strategy.js";
import auth from "./auth/index.js";
import docs from "./docs.js";
import { env, hasAccounts, hasGoogle } from "./env.js";
import logger from "./logger/index.js";
import * as middlewares from "./middlewares.js";
import resumes from "./resumes/index.js";
import { statusHandler } from "./status.js";

const app = express();

app.use(morgan(":method :status :response-time ms"));
app.use(helmet());
app.use(cookieParser());

app.use(cors({
  origin: new URL(env.FRONTEND_URL).origin,
  credentials: true,
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "userId"],
}));

// Cross-site cookies require an origin check on browser writes.
app.use((req, res, next) => {
  const origin = req.get("origin");
  if (env.COOKIE_SAME_SITE === "none" && !["GET", "HEAD", "OPTIONS"].includes(req.method)
    && origin && origin !== new URL(env.FRONTEND_URL).origin && origin !== new URL(env.BACKEND_URL).origin) {
    return res.sendStatus(403);
  }
  return next();
});

app.set("trust proxy", 1);
if (hasGoogle) {
  app.use("/auth/google", cookieSession({
    name: "oauth_state",
    keys: [env.JWT_SECRET],
    path: "/auth/google",
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 10 * 60 * 1000,
  }));
}

app.use(express.json());
app.use(passport.initialize());
app.get(["/status", "/status/view"], statusHandler());
app.use(docs);

app.get("/", (req, res) => {
  logger.info("Root endpoint hit");
  res.json({
    message: "B2RB Resume Builder API",
  });
});

app.use("/auth/google", hasGoogle
  ? googleAuth
  : (_req, res) =>
      res.status(503).json({ message: "Google sign-in is unavailable." }));
app.use("/auth", hasAccounts
  ? auth
  : (_req, res) =>
      res.status(503).json({ message: "Accounts are unavailable until the backend database and signing key are configured." }));
app.use("/api/resumes", resumes);

app.use(middlewares.notFound);
app.use(middlewares.errorHandler);

export default app;
