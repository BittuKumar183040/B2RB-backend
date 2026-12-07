import { env } from "../env.js";

export const tokenCookie = {
  httpOnly: true,
  secure: env.NODE_ENV === "production" || env.COOKIE_SAME_SITE === "none",
  sameSite: env.COOKIE_SAME_SITE,
};

export const tokenLifetime = 7 * 24 * 60 * 60 * 1000;
