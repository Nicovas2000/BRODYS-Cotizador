import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export const ADMIN_SESSION_COOKIE = "brodys_admin_session";
export const ADMIN_SESSION_MAX_AGE = 60 * 60 * 8;
export const ADMIN_PASSWORD_MIN_LENGTH = 8;

export type AdminAuthConfig = {
  password: string;
  sessionSecret: string;
};

export function getAdminAuthConfig(): AdminAuthConfig | null {
  const password = process.env.ADMIN_PASSWORD;
  const sessionSecret = process.env.ADMIN_SESSION_SECRET;

  if (
    !password ||
    password.length < ADMIN_PASSWORD_MIN_LENGTH ||
    !sessionSecret ||
    sessionSecret.length < 32
  ) {
    return null;
  }

  return { password, sessionSecret };
}

export function isAdminPasswordValid(submitted: string, expected: string): boolean {
  const submittedHash = createHash("sha256").update(submitted).digest();
  const expectedHash = createHash("sha256").update(expected).digest();
  return timingSafeEqual(submittedHash, expectedHash);
}

export function createAdminSessionToken(secret: string): string {
  const expiresAt = Math.floor(Date.now() / 1000) + ADMIN_SESSION_MAX_AGE;
  const nonce = randomBytes(16).toString("base64url");
  const payload = `${expiresAt}.${nonce}`;
  const signature = createHmac("sha256", secret).update(payload).digest("base64url");

  return `${payload}.${signature}`;
}

export function isAdminSessionValid(token: string, secret: string): boolean {
  const [expiresAtText, nonce, signature, extra] = token.split(".");
  if (!expiresAtText || !nonce || !signature || extra !== undefined) return false;

  const expiresAt = Number(expiresAtText);
  if (!Number.isSafeInteger(expiresAt) || expiresAt * 1000 <= Date.now()) return false;

  const expected = createHmac("sha256", secret)
    .update(`${expiresAtText}.${nonce}`)
    .digest();
  const received = Buffer.from(signature, "base64url");

  return received.length === expected.length && timingSafeEqual(received, expected);
}
