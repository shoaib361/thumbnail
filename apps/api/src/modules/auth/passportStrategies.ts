import passport from "passport";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import { Strategy as GitHubStrategy } from "passport-github2";
import { env } from "../../config/env.js";
import { findOrCreateOAuthUser } from "../../db/repositories/userRepository.js";
import { grantSignupBonus } from "../../db/repositories/creditRepository.js";

export const googleOAuthEnabled = Boolean(env.googleClientId && env.googleClientSecret);
export const githubOAuthEnabled = Boolean(env.githubClientId && env.githubClientSecret);

async function findOrCreateAndMaybeBonus(input: Parameters<typeof findOrCreateOAuthUser>[0]) {
  const { user, isNew } = await findOrCreateOAuthUser(input);
  if (isNew) await grantSignupBonus(user.id);
  return user;
}

if (googleOAuthEnabled) {
  passport.use(
    new GoogleStrategy(
      {
        clientID: env.googleClientId,
        clientSecret: env.googleClientSecret,
        callbackURL: env.googleCallbackUrl,
      },
      (_accessToken, _refreshToken, profile, done) => {
        const email = profile.emails?.[0]?.value;
        if (!email) return done(new Error("Google account has no email"));
        findOrCreateAndMaybeBonus({
          provider: "google",
          providerUserId: profile.id,
          email,
          name: profile.displayName ?? email,
          avatarUrl: profile.photos?.[0]?.value,
        })
          .then((user) => done(null, user))
          .catch(done);
      },
    ),
  );
}

if (githubOAuthEnabled) {
  passport.use(
    new GitHubStrategy(
      {
        clientID: env.githubClientId,
        clientSecret: env.githubClientSecret,
        callbackURL: env.githubCallbackUrl,
      },
      (_accessToken: string, _refreshToken: string, profile: any, done: any) => {
        const email = profile.emails?.[0]?.value ?? `${profile.username}@users.noreply.github.com`;
        findOrCreateAndMaybeBonus({
          provider: "github",
          providerUserId: String(profile.id),
          email,
          name: profile.displayName || profile.username || email,
          avatarUrl: profile.photos?.[0]?.value,
        })
          .then((user: any) => done(null, user))
          .catch(done);
      },
    ),
  );
}

export { passport, grantSignupBonus };
