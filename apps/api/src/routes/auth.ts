import { Router } from "express";
import { z } from "zod";
import type { User as PrismaUser } from "@prisma/client";
import { env, hasDB } from "../config/env.js";
import { hashPassword, verifyPassword } from "../modules/auth/password.js";
import {
  REFRESH_COOKIE_NAME,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from "../modules/auth/jwt.js";
import { requireAuth } from "../modules/auth/middleware.js";
import { passport, googleOAuthEnabled, githubOAuthEnabled } from "../modules/auth/passportStrategies.js";
import { createUserWithPassword, findUserByEmail, findUserById, toPublicUser } from "../db/repositories/userRepository.js";
import { grantSignupBonus } from "../db/repositories/creditRepository.js";

const router = Router();

router.use((req, res, next) => {
  if (!hasDB()) return res.status(503).json({ error: "Auth is unavailable: DATABASE_URL is not configured" });
  next();
});

function setRefreshCookie(res: import("express").Response, token: string) {
  res.cookie(REFRESH_COOKIE_NAME, token, {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: env.cookieSecure ? "none" : "lax",
    domain: env.cookieDomain,
    maxAge: env.refreshTokenTtlSec * 1000,
    path: "/api/auth",
  });
}

async function issueTokensAndRespond(res: import("express").Response, user: PrismaUser, status = 200) {
  const accessToken = signAccessToken({ sub: user.id, role: user.role });
  const refreshToken = signRefreshToken({ sub: user.id });
  setRefreshCookie(res, refreshToken);
  res.status(status).json({
    user: await toPublicUser(user),
    accessToken,
    expiresIn: env.accessTokenTtlSec,
  });
}

const SignupSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(200),
  name: z.string().min(1).max(120),
});

router.post("/signup", async (req, res) => {
  const parsed = SignupSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid input", details: parsed.error.flatten() });

  const existing = await findUserByEmail(parsed.data.email);
  if (existing) return res.status(409).json({ error: "An account with this email already exists" });

  const passwordHash = await hashPassword(parsed.data.password);
  const user = await createUserWithPassword({ email: parsed.data.email, name: parsed.data.name, passwordHash });
  await grantSignupBonus(user.id);

  await issueTokensAndRespond(res, user, 201);
});

const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

router.post("/login", async (req, res) => {
  const parsed = LoginSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid input" });

  const user = await findUserByEmail(parsed.data.email);
  if (!user || !user.passwordHash) return res.status(401).json({ error: "Invalid email or password" });

  const ok = await verifyPassword(parsed.data.password, user.passwordHash);
  if (!ok) return res.status(401).json({ error: "Invalid email or password" });

  await issueTokensAndRespond(res, user);
});

router.post("/refresh", async (req, res) => {
  const token = req.cookies?.[REFRESH_COOKIE_NAME];
  if (!token) return res.status(401).json({ error: "Missing refresh token" });

  try {
    const payload = verifyRefreshToken(token);
    const user = await findUserById(payload.sub);
    if (!user) return res.status(401).json({ error: "User no longer exists" });
    await issueTokensAndRespond(res, user);
  } catch {
    return res.status(401).json({ error: "Invalid or expired refresh token" });
  }
});

router.post("/logout", (_req, res) => {
  res.clearCookie(REFRESH_COOKIE_NAME, { path: "/api/auth" });
  res.status(204).end();
});

router.get("/me", requireAuth, async (req, res) => {
  const user = await findUserById(req.auth!.userId);
  if (!user) return res.status(404).json({ error: "User not found" });
  res.json(await toPublicUser(user));
});

// --- OAuth ---

if (googleOAuthEnabled) {
  router.get("/google", passport.authenticate("google", { session: false, scope: ["profile", "email"] }));
  router.get(
    "/google/callback",
    passport.authenticate("google", { session: false, failureRedirect: `${env.webAppUrl}/login?error=oauth` }),
    async (req, res) => {
      const user = req.user as PrismaUser;
      const refreshToken = signRefreshToken({ sub: user.id });
      setRefreshCookie(res, refreshToken);
      res.redirect(`${env.webAppUrl}/auth/callback`);
    },
  );
}

if (githubOAuthEnabled) {
  router.get("/github", passport.authenticate("github", { session: false, scope: ["user:email"] }));
  router.get(
    "/github/callback",
    passport.authenticate("github", { session: false, failureRedirect: `${env.webAppUrl}/login?error=oauth` }),
    async (req, res) => {
      const user = req.user as PrismaUser;
      const refreshToken = signRefreshToken({ sub: user.id });
      setRefreshCookie(res, refreshToken);
      res.redirect(`${env.webAppUrl}/auth/callback`);
    },
  );
}

router.get("/providers", (_req, res) => {
  res.json({ google: googleOAuthEnabled, github: githubOAuthEnabled });
});

export default router;
