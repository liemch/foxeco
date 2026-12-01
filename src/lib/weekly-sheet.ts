import { sign } from "node:crypto";
import { currentWeek, dateAfter, UserError, validWeek } from "./config";
import { forumUrl, sampleForumHost, usesSampleTop } from "./forum";

const columns = ["week_start", "rank", "title", "display_name", "forum_post_url", "score", "published", "valid_orders"] as const;
const tokenEndpoint = "https://oauth2.googleapis.com/token";

export type TopEntry = {
  rank: number; title: string; display_name: string; forum_post_url: string | null; score: number | null; valid_orders?: number;
};

function cellText(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function publicText(value: unknown, limit: number) {
  const text = cellText(value);
  return text && Array.from(text).length <= limit && !text.includes("\u0000") &&
    !/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/.test(text) ? text : null;
}

function cellNumber(value: unknown) {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  const text = cellText(value);
  return /^-?\d+(?:\.\d+)?$/.test(text) && Number.isFinite(Number(text)) ? Number(text) : null;
}

function hasValue(value: unknown) {
  return value != null && !(typeof value === "string" && !value.trim());
}

export function parseWeeklySheet(values: unknown) {
  if (!Array.isArray(values)) throw new UserError("Google Sheets trả dữ liệu không hợp lệ.");
  const weeks = new Map<string, Map<number, TopEntry>>();
  if (!values.length) return new Map<string, TopEntry[]>();
  const [header, ...rows] = values;
  if (!Array.isArray(header)) throw new UserError("Google Sheets thiếu hàng tiêu đề.");
  const names = header.map(cellText);
  const optional = new Set(["score", "valid_orders"]);
  if (names.includes("valid_orders")) {
    optional.add("title");
    optional.add("forum_post_url");
  }
  const indexes = Object.fromEntries(columns.map(name => {
    const matches = names.flatMap((cell, index) => cell === name ? [index] : []);
    if (matches.length > 1) throw new UserError(`Google Sheets có cột trùng: ${name}.`);
    if (!matches.length && !optional.has(name)) throw new UserError(`Google Sheets thiếu cột ${name}.`);
    return [name, matches[0]];
  }));
  for (const [index, row] of rows.entries()) {
    if (!Array.isArray(row)) throw new UserError(`Dòng ${index + 2} không hợp lệ.`);
    const published = row[indexes.published];
    const flag = cellText(published).toUpperCase();
    if (published == null || published === false || (typeof published === "string" && (!flag || flag === "FALSE"))) continue;
    const invalid = (field: string) => new UserError(`Dòng ${index + 2}: ${field} không hợp lệ.`);
    if (published !== true && flag !== "TRUE") throw invalid("published");

    const week = validWeek(cellText(row[indexes.week_start]));
    if (!week) throw invalid("week_start (cần ngày thứ Hai dạng YYYY-MM-DD)");
    const rank = cellNumber(row[indexes.rank]);
    if (rank == null || !Number.isSafeInteger(rank) || rank < 1) throw invalid("rank");
    const displayName = publicText(row[indexes.display_name], 100);
    if (!displayName) throw invalid("display_name");
    const rawOrders = row[indexes.valid_orders];
    const validOrders = cellNumber(rawOrders);
    if (hasValue(rawOrders) && (validOrders == null || !Number.isSafeInteger(validOrders) || validOrders < 1)) {
      throw invalid("valid_orders (cần số nguyên dương)");
    }
    const rawTitle = row[indexes.title];
    const title = publicText(rawTitle, 200);
    if (!title && (validOrders == null || hasValue(rawTitle))) throw invalid("title");
    const rawUrl = row[indexes.forum_post_url];
    const url = forumUrl(cellText(rawUrl));
    if (!url && (validOrders == null || hasValue(rawUrl))) throw invalid("forum_post_url (cần HTTPS trên tên miền được BTC xác nhận)");
    const rawScore = row[indexes.score];
    const score = cellNumber(rawScore);
    if (hasValue(rawScore) && score == null) throw invalid("score");

    const entries = weeks.get(week) ?? new Map<number, TopEntry>();
    if (entries.has(rank)) throw new UserError(`Dòng ${index + 2}: trùng hạng ${rank} cho mốc ${week}.`);
    const entry: TopEntry = { rank, title: title ?? displayName, display_name: displayName, forum_post_url: url, score };
    if (validOrders != null) entry.valid_orders = validOrders;
    entries.set(rank, entry);
    weeks.set(week, entries);
  }

  return new Map(Array.from(weeks, ([week, entries]) => {
    const sorted = [...entries.values()].sort((first, second) => first.rank - second.rank);
    if (sorted.some(entry => entry.valid_orders != null)) {
      for (const [index, entry] of sorted.entries()) {
        const previous = sorted[index - 1]?.valid_orders;
        if (entry.valid_orders == null || entry.rank !== index + 1 || (previous != null && previous < entry.valid_orders)) {
          throw new UserError(`Mốc ${week}: Top đơn cần đủ số lượt hợp lệ, hạng liên tiếp từ 1 và số lượt xếp từ nhiều đến ít.`);
        }
      }
    }
    return [week, sorted.slice(0, 10)] as const;
  }));
}

async function googleJson(url: string, init: RequestInit): Promise<unknown> {
  try {
    const response = await fetch(url, { ...init, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(6000) });
    if (!response.ok) {
      const status = response.status;
      if (status === 401 || status === 403) throw new UserError("Không có quyền đọc Google Sheets. Kiểm tra tài khoản đọc, quyền Viewer và Sheets API.");
      if (status === 404) throw new UserError("Không tìm thấy Google Sheets. Kiểm tra ID và quyền Viewer.");
      if (status === 400) throw new UserError("Google từ chối cấu hình. Kiểm tra khóa tài khoản đọc, ID và tên tab.");
      throw new UserError(`Google Sheets chưa phản hồi thành công (HTTP ${status}).`);
    }
    return await response.json();
  } catch (error) {
    if (error instanceof UserError) throw error;
    throw new UserError("Không kết nối được Google Sheets. Vui lòng thử lại.");
  }
}

async function accessToken(email: string, key: string) {
  const now = Math.floor(Date.now() / 1000);
  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const message = [
    encode({ alg: "RS256", typ: "JWT" }),
    encode({
      iss: email, scope: "https://www.googleapis.com/auth/spreadsheets.readonly",
      aud: tokenEndpoint, iat: now, exp: now + 3600,
    }),
  ].join(".");
  let signature: string;
  try {
    signature = sign("RSA-SHA256", Buffer.from(message), key.replace(/\\n/g, "\n")).toString("base64url");
  } catch {
    throw new UserError("Khóa tài khoản đọc Google Sheets không hợp lệ.");
  }
  const result = await googleJson(tokenEndpoint, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: message + "." + signature }),
  });
  if (!result || typeof result !== "object" || !("access_token" in result) ||
    typeof result.access_token !== "string" || !result.access_token) {
    throw new UserError("Google không cấp mã truy cập Sheets.");
  }
  return result.access_token;
}

export async function readWeeklySheet(sample?: { key: string; firstKey: string }) {
  if (usesSampleTop()) {
    const week = sample?.key ?? currentWeek();
    return [
      [...columns],
      [week, 2, "", "Nam (mẫu)", "", "", true, 8],
      [week, 1, "", "Linh (mẫu)", "", "", true, 12],
      [week, 3, "Bài nháp dùng để kiểm thử", "An (mẫu)", "", null, false],
      [dateAfter(sample?.firstKey ?? week, -7), 1, "Hẹn nhau ở sảnh", "An (mẫu)", `https://${sampleForumHost}/bai/3`, 8, true],
    ];
  }
  const id = process.env.FOX_GOOGLE_SHEET_ID?.trim();
  const tab = process.env.FOX_GOOGLE_SHEET_TAB?.trim();
  const email = process.env.FOX_GOOGLE_SERVICE_ACCOUNT_EMAIL?.trim();
  const key = process.env.FOX_GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY?.trim();
  if (!id || !/^[\w-]+$/.test(id) || !tab || !email || !key) {
    throw new UserError("Chưa cấu hình đầy đủ Google Sheets cho Top theo đợt.");
  }
  const token = await accessToken(email, key);
  const range = "'" + tab.replaceAll("'", "''") + "'!A:H";
  const url = new URL(`https://sheets.googleapis.com/v4/spreadsheets/${id}/values/${encodeURIComponent(range)}`);
  url.search = new URLSearchParams({
    valueRenderOption: "UNFORMATTED_VALUE", dateTimeRenderOption: "FORMATTED_STRING", fields: "values",
  }).toString();
  const result = await googleJson(url.href, { headers: { Authorization: "Bearer " + token } });
  if (!result || typeof result !== "object" || Array.isArray(result)) {
    throw new UserError("Google Sheets trả dữ liệu không hợp lệ.");
  }
  return "values" in result ? result.values : [];
}
