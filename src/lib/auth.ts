import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { isAllowedEmail, parseAllowedEmails } from "@/lib/allowed-emails";
import { prisma } from "@/lib/prisma";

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
  // Google's tokens are kept encrypted with BETTER_AUTH_SECRET.
  account: { encryptOAuthTokens: true },
  // A new account only for an email on ALLOWED_EMAILS (src/lib/allowed-emails.ts).
  // Returning false cancels the sign-up (the sign-in ends on an error page).
  databaseHooks: {
    user: {
      create: {
        before: async (user) => isAllowedEmail(user.email, parseAllowedEmails(process.env.ALLOWED_EMAILS)),
      },
    },
  },
  // Lets Better Auth set cookies from Server Actions. Must stay the last plugin.
  plugins: [nextCookies()],
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID as string,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET as string,
    },
  },
});
