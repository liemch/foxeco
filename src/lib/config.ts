export const campaignId = "76d1eca0-8f42-4d08-ac30-39865dfa27a1";
export const demoAdminId = "5783d454-b5d6-47aa-9020-fa8759973c01";
export const timezone = "Asia/Ho_Chi_Minh";
export const maxImageBytes = 3 * 1024 * 1024;
export const categories = { "gui-hang": "Gửi Hàng", "di-chung-xe": "Đi Chung Xe" } as const;
export type Category = keyof typeof categories;

export function isDemo() {
  if (process.env.VERCEL) return false;
  if (process.env.FOX_LOCAL_DEMO) return process.env.FOX_LOCAL_DEMO === "1";
  return process.env.NODE_ENV === "development" && ![
    process.env.DATABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    process.env.SUPABASE_SECRET_KEY,
  ].some(value => value?.trim());
}

export function webUrl(value: string | undefined) {
  try {
    const url = new URL(value ?? "");
    return url.protocol === "https:" && !url.username && !url.password ? url : null;
  } catch {
    return null;
  }
}

export function formsUrl(value: string) {
  const url = webUrl(value);
  return url && ["forms.office.com", "forms.cloud.microsoft", "forms.microsoft.com"].includes(url.hostname)
    ? url.toString() : null;
}

export function foxProLinks() {
  const raw = process.env.FOXPRO_DEEP_LINK;
  const configuredScheme = process.env.FOXPRO_DEEP_LINK_SCHEME?.toLowerCase();
  let deep = webUrl(raw)?.href ?? null;
  if (!deep && raw && configuredScheme && /^[a-z][a-z0-9+.-]*$/.test(configuredScheme) &&
      !["javascript", "vbscript", "data", "blob", "file", "http", "about"].includes(configuredScheme)) {
    try {
      const candidate = new URL(raw);
      if (candidate.protocol === configuredScheme + ":" && !candidate.username && !candidate.password) deep = candidate.href;
    } catch { /* Use the published guidance when a link has not been configured. */ }
  }
  return { deep, guide: webUrl(process.env.FOXPRO_GUIDE_URL)?.href ?? null };
}

export function formatDate(value: Date | string, includeTime = false) {
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: timezone,
    dateStyle: "medium",
    ...(includeTime ? { timeStyle: "short" } : {}),
  }).format(new Date(value));
}

export function asLocalInput(value: Date | string) {
  return new Date(new Date(value).getTime() + 7 * 3_600_000).toISOString().slice(0, 16);
}

export function dateAfter(day: string, count: number) {
  const date = new Date(day + "T00:00:00Z");
  date.setUTCDate(date.getUTCDate() + count);
  return date.toISOString().slice(0, 10);
}

export function currentWeek(now = new Date()) {
  const local = new Date(now.getTime() + 7 * 3_600_000);
  return dateAfter(local.toISOString().slice(0, 10), -((local.getUTCDay() + 6) % 7));
}

export function validWeek(value: string | undefined) {
  if (!value || !/^20\d\d-\d\d-\d\d$/.test(value)) return null;
  const day = new Date(value + "T00:00:00Z");
  return day.getUTCDay() === 1 && day.toISOString().slice(0, 10) === value ? value : null;
}

export function weekLabel(week: string) {
  const format = new Intl.DateTimeFormat("vi-VN", { timeZone: timezone, day: "numeric", month: "numeric" });
  return format.format(new Date(week)) + " – " + format.format(new Date(dateAfter(week, 6)));
}

export function cleanString(data: FormData, name: string, max: number, min = 0) {
  const value = data.get(name);
  if (typeof value !== "string") throw new UserError("Thiếu thông tin bắt buộc.");
  const cleaned = value.trim();
  if (cleaned.includes("\u0000") || Array.from(cleaned).length > max || Array.from(cleaned).length < min) {
    throw new UserError(`Nội dung cần từ ${min} đến ${max} ký tự.`);
  }
  return cleaned;
}

export function uuid(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(value);
}

export class UserError extends Error {}

export const statusLabels = { pending: "Chờ duyệt", approved: "Đã duyệt", rejected: "Cần chỉnh sửa", hidden: "Đã ẩn" } as const;
