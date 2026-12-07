import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import session from "express-session";
import helmet from "helmet";
import morgan from "morgan";
import googleAuth from "./auth/google-auth.js";
import passport from "./auth/google-strategy.js";
import auth from "./auth/index.js";
import { env } from "./env.js";
import logger from "./logger/index.js";
import * as middlewares from "./middlewares.js";
import resumes from "./resumes/index.js";

const app = express();

app.use(morgan(":method :status :response-time ms"));
app.use(helmet());
app.use(cookieParser());

app.use(cors({
  origin: [new URL(env.FRONTEND_URL).origin, "http://localhost:5173", "https://resume.betoo.co.in"],
  credentials: true,
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "userId"],
}));

app.use(
  session({
    secret: env.JWT_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: { secure: env.NODE_ENV === "production", sameSite: "lax", maxAge: 10 * 60 * 1000 },
  }),
);

app.use(express.json());
app.use(passport.initialize());
app.use(passport.session());
app.set("trust proxy", 1);

passport.serializeUser((user, done) => done(null, user));
passport.deserializeUser((user, done) => done(null, user));

app.get("/", (req, res) => {
  logger.info("Root endpoint hit");
  res.json({
    message: "B2RB Resume Builder API",
  });
});

app.use("/auth/google", googleAuth);
app.use("/auth", auth);
app.use("/api/resumes", resumes);

app.use(middlewares.notFound);
app.use(middlewares.errorHandler);

export default app;
