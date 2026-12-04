
/**
 * App auth environment configuration. Cognito is gone (see the auth
 * rework this replaced) — the platform authenticates with our own
 * email+password + JWT session now.
 */
export const authConfig = {
  appUrl: process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000',
  apiUrl: process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001',
  authSecret: process.env.AUTH_SECRET ?? 'dev-insecure-secret-change-me',
}
