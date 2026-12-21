import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { anonymous, username } from "better-auth/plugins";
import { existingAccountEmail, resetPasswordEmail, verifyEmail } from "@/lib/auth-emails";
import { GUEST_NAME } from "@/lib/demo-data";
import { countNewGuest, deleteOldGuests, fillGuestAccount } from "@/lib/guest";
import { MIN_PASSWORD } from "@/lib/login";
import { sendEmail } from "@/lib/mail";
import { prisma } from "@/lib/prisma";

// Signing in (Neta's choice, 20.12.2026): a username or an email and a
// password by default, like GitHub, and Google as a second option. Anyone can
// sign up; the cost of Claude is held by a daily limit (src/lib/ai-limit.ts).
export const auth = betterAuth({
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  // Keep a signed copy of the session in a cookie for 5 minutes, so most
  // requests don't ask the database "is this session valid?". The trade-off:
  // a session deleted in the database still works for up to 5 minutes.
  session: {
    cookieCache: { enabled: true, maxAge: 5 * 60 },
    // Stay signed in on the phone for 60 days (renewed while in use): the
    // point of the app is opening it the moment a recruiter calls.
    expiresIn: 60 * 60 * 24 * 60,
  },
  emailAndPassword: {
    enabled: true,
    minPasswordLength: MIN_PASSWORD,
    // A new account signs in only after confirming its email, so nobody can
    // open an account in someone else's name.
    requireEmailVerification: true,
    // After a reset, every device that was signed in has to sign in again.
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) => sendEmail(user.email, resetPasswordEmail(user.name, url)),
    // Sign-up with an email that has an account looks like any sign-up (so it
    // doesn't tell strangers who is registered); the owner gets an email.
    onExistingUserSignUp: async ({ user }) =>
      sendEmail(user.email, existingAccountEmail(user.name, process.env.BETTER_AUTH_URL ?? "")),
  },
  emailVerification: {
    sendOnSignUp: true,
    // Signing in before confirming sends the link again.
    sendOnSignIn: true,
    autoSignInAfterVerification: true,
    sendVerificationEmail: async ({ user, url }) => sendEmail(user.email, verifyEmail(user.name, url)),
  },
  // Google's tokens are kept encrypted with BETTER_AUTH_SECRET.
  account: { encryptOAuthTokens: true },
  // Better Auth limits attempts per address (sign-in and sign-up: 3 in 10
  // seconds; reset and verification emails: 3 a minute). Kept in the
  // database, because each Vercel instance has its own memory.
  rateLimit: {
    enabled: true,
    storage: "database",
    customRules: {
      // At most 10 sign-in attempts in 15 minutes from one address, like
      // Semel's lock after a few wrong passwords.
      "/sign-in/username": { window: 15 * 60, max: 10 },
      "/sign-in/email": { window: 15 * 60, max: 10 },
      // An email costs a little and can annoy its owner: 3 an hour.
      "/request-password-reset": { window: 60 * 60, max: 3 },
      "/send-verification-email": { window: 60 * 60, max: 3 },
      // "כניסה כאורח": each one opens an account with Claude calls of its
      // own, so 10 an hour from one address.
      "/sign-in/anonymous": { window: 60 * 60, max: 10 },
    },
  },
  databaseHooks: {
    user: {
      create: {
        // A new guest gets the demo job hunt, and guests older than
        // GUEST_DAYS are deleted (src/lib/guest.ts). If this fails the guest
        // still gets in, to an empty account.
        after: async (user) => {
          if (!(user as { isAnonymous?: boolean | null }).isAnonymous) return;
          try {
            await fillGuestAccount(user.id);
            await countNewGuest();
            await deleteOldGuests();
          } catch (error) {
            console.error("guest account", error);
          }
        },
      },
    },
  },
  plugins: [
    // Sign in with a username; saved in lower case.
    username(),
    // "כניסה כאורח" (src/lib/guest.ts): an account with no email or password.
    // If a guest later signs in to a real account on the same browser, the
    // guest account is deleted.
    anonymous({ generateName: () => GUEST_NAME }),
    // Lets Better Auth set cookies from Server Actions. Must stay the last plugin.
    nextCookies(),
  ],
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID as string,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET as string,
    },
  },
});
