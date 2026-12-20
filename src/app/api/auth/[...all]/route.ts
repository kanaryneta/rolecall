import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "@/lib/auth";

// Handles every request under /api/auth/* (sign in, Google callback, sign out, ...).
export const { GET, POST } = toNextJsHandler(auth);
