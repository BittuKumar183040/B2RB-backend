import express from "express";
import { env } from "../env.js";
import passport from "./google-strategy.js";

import { tokenCookie, tokenLifetime } from "./token-cookie.js";

const router = express.Router();

router.get(
  "/",
  passport.authenticate("google", { scope: ["profile", "email"] }),
);

router.get(
  "/callback",
  passport.authenticate("google", {
    session: false,
    failureRedirect: `${env.FRONTEND_URL}/login`,
  }),
  (req, res) => {
    req.session = null;
    const token = req.user.token;
    res.cookie("token", token, {
      ...tokenCookie,
      maxAge: tokenLifetime,
    });

    res.redirect(`${env.FRONTEND_URL}/dashboard`);
  },
);

export default router;
