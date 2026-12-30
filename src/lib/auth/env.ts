import { z } from "zod";

const authEnvSchema = z.object({
  GITHUB_CLIENT_ID: z.string().trim().min(1),
  GITHUB_CLIENT_SECRET: z.string().trim().min(1),
  /** iron-session needs at least 32 characters to encrypt safely. */
  SESSION_SECRET: z.string().min(32),
  APP_URL: z.url({ protocol: /^https?$/ }),
});

export interface AuthEnv {
  clientId: string;
  clientSecret: string;
  sessionSecret: string;
  /** Scheme and host only, such as "http://localhost:3000". */
  appUrl: string;
}

/**
 * Sign-in settings, or null when any is missing or invalid.
 * null is normal: the demo works without them.
 */
export function getAuthEnv(source: Record<string, string | undefined> = process.env) {
  const parsed = authEnvSchema.safeParse(source);
  if (!parsed.success) return null;
  const env: AuthEnv = {
    clientId: parsed.data.GITHUB_CLIENT_ID,
    clientSecret: parsed.data.GITHUB_CLIENT_SECRET,
    sessionSecret: parsed.data.SESSION_SECRET,
    appUrl: new URL(parsed.data.APP_URL).origin,
  };
  return env;
}
