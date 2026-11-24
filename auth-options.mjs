import { username } from "better-auth/plugins";
/**
 * @param {import("pg").Pool} pool
 * @returns {import("better-auth").BetterAuthOptions}
 */
export function createAuthOptions(pool) {
  const production = process.env.NODE_ENV === "production";
  return {
    appName: "知英语",
    database: pool,
    secret: process.env.BETTER_AUTH_SECRET,
    baseURL: process.env.AUTH_PUBLIC_URL || {
      allowedHosts: (
        process.env.AUTH_ALLOWED_HOSTS ||
        "localhost:*,127.0.0.1:*,192.168.*.*:*,10.*.*.*:*"
      ).split(","),
      protocol: production ? "https" : "http",
      fallback: production ? undefined : "http://localhost:3100",
    },
    emailAndPassword: { enabled: true, minPasswordLength: 10 },
    plugins: [
      username({
        minUsernameLength: 3,
        maxUsernameLength: 24,
        usernameValidator: (value) => /^[a-zA-Z0-9_]+$/.test(value),
      }),
    ],
    rateLimit: { enabled: true, window: 60, max: 60 },
    session: { expiresIn: 60 * 60 * 24 * 30, updateAge: 60 * 60 * 24 },
  };
}
