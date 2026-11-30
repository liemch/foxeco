import { createHash, createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { isDemo, uuid, UserError } from "./config";
import { database } from "./db";

export const browserCookie = "foxeco_browser";
export const privateCookie = "foxeco_demo_admin";
const secure = () => process.env.NODE_ENV === "production" && !isDemo();

function sign(value: string) {
  const secret = process.env.FOX_SESSION_SECRET;
  if (secret && secret.length >= 32) return createHmac("sha256", secret).update(value).digest("base64url");
  if (isDemo()) return createHmac("sha256", "foxeco-local-demo-key-public-by-design").update(value).digest("base64url");
  throw new Error("FOX_SESSION_SECRET must contain at least 32 characters.");
}

export function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function sameValue(left: string, right: string) {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function signValue(scope: string, value: string) {
  return value + "." + sign(scope + ":" + value);
}

export function verifyValue(scope: string, signed: string | undefined) {
  if (!signed || signed.length > 240) return null;
  const point = signed.lastIndexOf(".");
  if (point < 0) return null;
  const value = signed.slice(0, point);
  return sameValue(signValue(scope, value), signed) ? value : null;
}

export function cookieOptions(maxAge: number) {
  return { httpOnly: true, sameSite: "lax" as const, secure: secure(), path: "/", maxAge };
}

export async function readBrowser() {
  const signed = (await cookies()).get(browserCookie)?.value;
  const browser = verifyValue("visitor", signed);
  return uuid(browser) ? browser : null;
}

export async function getBrowser() {
  const existing = await readBrowser();
  if (existing) return existing;
  const id = randomUUID();
  (await cookies()).set(browserCookie, signValue("visitor", id), cookieOptions(60 * 60 * 24 * 90));
  return id;
}

export async function limitRequest(scope: string, browser: string, perBrowser: number, perAddress: number) {
  const address = process.env.VERCEL ? (await headers()).get("x-vercel-forwarded-for")?.split(",")[0]?.trim() : null;
  const subjects: [string, number][] = [[sign("browser:" + browser), perBrowser]];
  if (address) subjects.push([sign("address:" + address), perAddress]);
  const entries = subjects.map((_, i) => `($1, $${2 + i}, date_bin('10 minutes', statement_timestamp(), '2000-01-01'::timestamptz))`);
  const counts = await database().query<{ subject: string; hits: number }>(`
    insert into foxeco.request_limits (scope, subject, window_start)
    values ${entries.join(",")}
    on conflict (scope,subject,window_start) do update set hits = foxeco.request_limits.hits + 1
    returning subject, hits`, [scope, ...subjects.map(([subject]) => subject)]);
  if (counts.some(row => row.hits > subjects.find(([subject]) => subject === row.subject)![1])) {
    throw new UserError("Bạn đã thao tác nhiều lần. Vui lòng thử lại sau vài phút.");
  }
}

export function sameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  try { return !!origin && new URL(origin).host === (host ?? new URL(request.url).host); }
  catch { return false; }
}
