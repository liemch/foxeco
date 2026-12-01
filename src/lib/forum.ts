import { isDemo, webUrl } from "./config";

export const sampleForumHost = "forum.example.test";

export function usesSampleTop() {
  return (isDemo() && !process.env.FOX_GOOGLE_SHEET_ID?.trim()) ||
    (process.env.VERCEL_ENV === "preview" && process.env.FOX_WEEKLY_TOP_SAMPLE === "1");
}

export function forumUrl(value: string | null | undefined) {
  if (!value || value.length > 2048 || !/^https:\/\//i.test(value) || /[\\\s\x00-\x1f\x7f]/.test(value)) return null;
  const url = webUrl(value);
  if (!url || url.port) return null;
  const hosts = (process.env.FOX_FPT_FORUM_HOSTS ?? "").toLowerCase().split(",").map(host => host.trim());
  if (isDemo() || usesSampleTop()) hosts.push(sampleForumHost);
  return hosts.includes(url.hostname) ? url.href : null;
}
