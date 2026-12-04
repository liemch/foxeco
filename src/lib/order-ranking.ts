import { asLocalInput, UserError, uuid } from "./config";

const orderColumns = [
  "ma_giao_dich", "dich_vu", "trang_thai", "thoi_gian_theo_tin", "bat_dau_luc", "ket_thuc_luc", "hoan_thanh_luc",
  "nguoi_ho_tro_ma_nv", "nguoi_ho_tro_ten", "nguoi_tham_gia_ma_nv", "nguoi_tham_gia_ten",
] as const;
const gpsColumns = [
  "gps_bd_lat", "gps_bd_lng", "gps_kt_lat", "gps_kt_lng", "gps_bd_cach_diem_di_m", "gps_kt_cach_diem_den_m",
] as const;
type OrderColumn = typeof orderColumns[number] | typeof gpsColumns[number];
type Order = Record<OrderColumn, string>;
type Service = "delivery" | "carpool";
type Source = Service | "combined";

const exportColumns: Record<Service, Partial<Record<OrderColumn, string>>> = {
  delivery: {
    ma_giao_dich: "interaction_id",
    bat_dau_luc: "lay_hang_luc",
    ket_thuc_luc: "giao_hang_luc",
    nguoi_ho_tro_ma_nv: "nguoi_mang_hang_ma_nv",
    nguoi_ho_tro_ten: "nguoi_mang_hang_ten",
    nguoi_tham_gia_ma_nv: "nguoi_gui_ma_nv",
    nguoi_tham_gia_ten: "nguoi_gui_ten",
    gps_bd_lat: "gps_lay_hang_lat",
    gps_bd_lng: "gps_lay_hang_lng",
    gps_kt_lat: "gps_giao_hang_lat",
    gps_kt_lng: "gps_giao_hang_lng",
    gps_bd_cach_diem_di_m: "gps_lay_hang_cach_diem_lay_m",
    gps_kt_cach_diem_den_m: "gps_giao_hang_cach_diem_giao_m",
  },
  carpool: {
    ma_giao_dich: "request_id",
    hoan_thanh_luc: "ket_thuc_luc",
    nguoi_ho_tro_ma_nv: "nguoi_cho_ma_nv",
    nguoi_ho_tro_ten: "nguoi_cho_ten",
    nguoi_tham_gia_ma_nv: "nguoi_di_nho_ma_nv",
    nguoi_tham_gia_ten: "nguoi_di_nho_ten",
    gps_bd_cach_diem_di_m: "gps_bd_cach_diem_don_m",
  },
};
const sourceLabel: Record<Source, string> = {
  combined: "Tệp CSV gộp", delivery: "Tệp Giao hàng", carpool: "Tệp Đi chung xe",
};
const scheduleColumns: Record<Service, string[]> = {
  delivery: ["tu_ngay", "den_ngay"], carpool: ["lich", "ngay_tin", "gio_tin"],
};

export const orderTopLimit = 10;
export const orderFileLimit = 900 * 1024;

export type OrderEntry = { rank: number; name: string; orders: number; delivery?: number; carpool?: number };
type ReviewEntry = OrderEntry & {
  employee: string; delivery: number; carpool: number; gpsOrders: number | null; reachedAt: string;
};
export type OrderReview = {
  entries: ReviewEntry[];
  total: number;
  delivery: number;
  carpool: number;
  outside: number;
  invalidTime: number;
  invalidParticipant: number;
  incomplete: number;
  duplicates: number;
  sourceTotals?: Record<Service, number | null>;
};

function csvRows(text: string, label: string) {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  let closed = false;
  const nextCell = () => {
    row.push(cell.trim());
    cell = "";
    closed = false;
  };
  const nextRow = () => {
    nextCell();
    if (row.some(Boolean)) rows.push(row);
    row = [];
  };
  const malformed = () => new UserError(`${label} sai định dạng tại bản ghi ${rows.length + 1}.`);
  for (let index = 0; index < text.length; index++) {
    const char = text[index];
    if (quoted) {
      if (char !== '"') cell += char;
      else if (text[index + 1] === '"') {
        cell += '"';
        index++;
      } else {
        quoted = false;
        closed = true;
      }
    } else if (char === ",") {
      nextCell();
    } else if (char === "\n" || char === "\r") {
      nextRow();
      if (char === "\r" && text[index + 1] === "\n") index++;
    } else if (closed) {
      if (char !== " " && char !== "\t") throw malformed();
    } else if (char === '"') {
      if (cell.trim()) throw malformed();
      cell = "";
      quoted = true;
    } else {
      cell += char;
    }
  }
  if (quoted) throw malformed();
  nextRow();
  return rows;
}

function carpoolSchedule(read: (column: string) => string) {
  const schedule = read("lich").toUpperCase();
  const time = read("gio_tin");
  if (schedule === "WEEKLY_MON_FRI") return `T2-T6 ${time}`;
  if (schedule !== "TODAY" && schedule !== "TOMORROW" && schedule !== "SPECIFIC_DATE") return "";
  const date = /^(20\d{2})-(\d{2})-(\d{2})$/.exec(read("ngay_tin"));
  if (!date) return "";
  const [, year, month, day] = date;
  return `${day}/${month}/${year} ${time}`;
}

function readOrders(input: string, source: Source) {
  const label = sourceLabel[source];
  const [header, ...rows] = csvRows(input.replace(/^\uFEFF/, ""), label);
  if (!header) throw new UserError(`${label} thiếu hàng tiêu đề.`);
  const columns = new Map(header.map((name, index) => [name.toLowerCase(), index]));
  if (columns.size !== header.length) throw new UserError(`${label} có tên cột bị trùng.`);

  const fieldName = (key: OrderColumn) => (source === "combined" ? key : exportColumns[source][key] ?? key);
  const required = source === "combined" ? orderColumns : [
    ...orderColumns.filter(key => key !== "dich_vu" && key !== "thoi_gian_theo_tin").map(fieldName),
    ...scheduleColumns[source],
  ];
  for (const key of new Set(required)) {
    if (!columns.has(key)) throw new UserError(`${label} thiếu cột ${key}.`);
  }
  const indexed = [...orderColumns, ...gpsColumns].map(key => [key, columns.get(fieldName(key))] as const);
  return rows.map((row, index) => {
    const record = `${label}, bản ghi ${index + 2}`;
    if (row.length !== header.length) throw new UserError(`${record} có số cột khác hàng tiêu đề.`);
    const order = Object.fromEntries(indexed.map(([key, column]) => [key, column === undefined ? "" : row[column]])) as Order;
    if (source !== "combined") {
      const read = (column: string) => row[columns.get(column)!];
      order.dich_vu = source === "delivery" ? "GIAO HANG" : "DI CHUNG XE";
      order.thoi_gian_theo_tin = source === "delivery"
        ? `${read("tu_ngay")} -> ${read("den_ngay")}`
        : carpoolSchedule(read);
    }
    return { order, record };
  });
}

const utf8 = new TextDecoder("utf-8", { fatal: true });
const windows1252 = new TextDecoder("windows-1252");
const windowsBytes = new Map(Array.from({ length: 32 }, (_, index) => {
  const byte = index + 128;
  return [windows1252.decode(Uint8Array.of(byte)), byte] as const;
}));

function displayName(raw: string) {
  let name = raw;
  if (/[^\x00-\x7f]/.test(raw)) {
    // Some exports contain UTF-8 bytes that were read as Windows-1252 before saving.
    const bytes = Array.from(raw, char => windowsBytes.get(char) ?? char.codePointAt(0)!);
    if (bytes.every(byte => byte <= 255)) {
      try { name = utf8.decode(Uint8Array.from(bytes)); } catch { /* already Unicode */ }
    }
  }
  return name && name.toUpperCase() !== "NULL" && [...name].length <= 100 &&
    !/[\p{Cc}\p{Cf}@]/u.test(name) ? name.normalize("NFC") : null;
}

function timestamp(raw: string) {
  const match = /^(20\d{2}-\d{2}-\d{2})[ T]([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d)(?:\.(\d{1,6}))?)?(?:\+07(?::?00)?)?$/.exec(raw);
  if (!match) return null;
  const [, day, hour, minute, second = "00", fraction = ""] = match;
  const local = `${day}T${hour}:${minute}`;
  const millis = Date.parse(`${local}:${second}+07:00`);
  if (!Number.isFinite(millis) || asLocalInput(new Date(millis)) !== local) return null;
  return millis * 1000 + Number(fraction.padEnd(6, "0"));
}

const minuteMicros = 60_000_000;

function hasValidTiming(order: Order, service: Service, completed: number) {
  const start = timestamp(order.bat_dau_luc);
  const finish = timestamp(order.ket_thuc_luc);
  if (start === null || finish === null || start >= finish || finish > completed) return false;

  if (service === "delivery") {
    const window = /^(20\d{2}-\d{2}-\d{2})\s*->\s*(20\d{2}-\d{2}-\d{2})(?:\s+\[.*\])?$/.exec(order.thoi_gian_theo_tin);
    if (!window) return false;
    const from = timestamp(window[1] + " 00:00");
    const through = timestamp(window[2] + " 00:00");
    return from !== null && through !== null && from <= through &&
      finish >= from && finish < through + 24 * 60 * minuteMicros;
  }

  const duration = (finish - start) / minuteMicros;
  if (duration < 5 || duration > 240) return false;
  const schedule = /^(?:(T2-T6)|(\d{2})\/(\d{2})\/(20\d{2}))\s+(\d{2}:\d{2}(?::\d{2})?)$/i.exec(order.thoi_gian_theo_tin);
  if (!schedule) return false;
  const [, weekly, day, month, year, time] = schedule;
  const localDay = weekly ? asLocalInput(new Date(Math.floor(start / 1000))).slice(0, 10) : `${year}-${month}-${day}`;
  if (weekly) {
    const weekday = new Date(localDay + "T00:00:00Z").getUTCDay();
    if (weekday === 0 || weekday === 6) return false;
  }
  const scheduled = timestamp(`${localDay} ${time}`);
  return scheduled !== null && Math.abs(start - scheduled) <= 45 * minuteMicros;
}

function within(raw: string, min: number, max: number) {
  if (!/^-?\d+(?:\.\d+)?$/.test(raw)) return false;
  const value = Number(raw);
  return value >= min && value <= max;
}

function verifiedGps(order: Order) {
  return within(order.gps_bd_lat, -90, 90) && within(order.gps_bd_lng, -180, 180) &&
    within(order.gps_kt_lat, -90, 90) && within(order.gps_kt_lng, -180, 180) &&
    within(order.gps_bd_cach_diem_di_m, 0, 500) && within(order.gps_kt_cach_diem_den_m, 0, 500);
}

export function rankOrderCsv(input: string | Record<Service, string | null>, period: { starts_at: Date; ends_at: Date }): OrderReview {
  let rows: ReturnType<typeof readOrders>;
  let sourceTotals: OrderReview["sourceTotals"];
  if (typeof input === "string") {
    rows = readOrders(input, "combined");
  } else {
    const delivery = input.delivery === null ? null : readOrders(input.delivery, "delivery");
    const carpool = input.carpool === null ? null : readOrders(input.carpool, "carpool");
    rows = [...(delivery ?? []), ...(carpool ?? [])];
    sourceTotals = { delivery: delivery?.length ?? null, carpool: carpool?.length ?? null };
  }
  if (!rows.length) throw new UserError("Tệp CSV chưa có dữ liệu giao dịch.");
  const review: OrderReview = {
    entries: [], total: rows.length, delivery: 0, carpool: 0, outside: 0, invalidTime: 0,
    invalidParticipant: 0, incomplete: 0, duplicates: 0,
  };
  if (sourceTotals) review.sourceTotals = sourceTotals;
  type Person = { employee: string; name: string; reached: number; delivery: number; carpool: number; orders: Order[] };
  const people = new Map<string, Person>();
  const seen = new Map<string, string>();
  const startBoundary = period.starts_at.getTime() * 1000;
  const endBoundary = period.ends_at.getTime() * 1000;
  for (const { order, record } of rows) {
    const service = order.dich_vu.normalize("NFD").replace(/\p{Diacritic}/gu, "").toUpperCase().replace(/Đ/g, "D");
    if (service !== "GIAO HANG" && service !== "DI CHUNG XE") {
      throw new UserError(`${record} có dịch vụ chưa được hỗ trợ.`);
    }
    const kind = service === "GIAO HANG" ? "delivery" : "carpool";
    const status = order.trang_thai.toUpperCase();
    if (!(kind === "delivery" ? status === "DELIVERED" || status === "COMPLETED" :
        status === "ARRIVED" || status === "THANKED")) {
      review.incomplete++;
      continue;
    }
    const completed = timestamp(order.hoan_thanh_luc);
    if (completed === null) {
      review.invalidTime++;
      continue;
    }
    if (completed < startBoundary || completed >= endBoundary) {
      review.outside++;
      continue;
    }

    const id = order.ma_giao_dich.toLowerCase();
    const helper = order.nguoi_ho_tro_ma_nv;
    const participant = order.nguoi_tham_gia_ma_nv;
    const helperName = displayName(order.nguoi_ho_tro_ten);
    const participantName = displayName(order.nguoi_tham_gia_ten);
    if (!uuid(id) || !/^\d{1,16}$/.test(helper) || !/^\d{1,16}$/.test(participant) ||
        helper === participant || !helperName || !participantName) {
      review.invalidParticipant++;
      continue;
    }

    // A post can generate several transactions. A status transition can repeat a transaction.
    const key = kind + ":" + id;
    const fingerprint = JSON.stringify({ ...order, ma_giao_dich: id, dich_vu: service,
      nguoi_ho_tro_ten: helperName, nguoi_tham_gia_ten: participantName, trang_thai: undefined });
    const previous = seen.get(key);
    if (previous !== undefined) {
      if (previous !== fingerprint) throw new UserError(`${record} có mã giao dịch trùng nhưng dữ liệu khác nhau.`);
      review.duplicates++;
      continue;
    }
    seen.set(key, fingerprint);
    if (!hasValidTiming(order, kind, completed)) {
      review.invalidTime++;
      continue;
    }

    review[kind]++;
    for (const [employee, name] of [[helper, helperName], [participant, participantName]]) {
      const person: Person = people.get(employee) ?? { employee, name, reached: completed, delivery: 0, carpool: 0, orders: [] };
      person.orders.push(order);
      person[kind]++;
      if (completed > person.reached || (completed === person.reached && name < person.name)) {
        person.reached = completed;
        person.name = name;
      }
      people.set(employee, person);
    }
  }

  const byOrders = new Map<number, Person[]>();
  for (const person of people.values()) {
    const group = byOrders.get(person.orders.length) ?? [];
    group.push(person);
    byOrders.set(person.orders.length, group);
  }
  const names = new Intl.Collator("vi");
  for (const [orders, group] of [...byOrders].sort(([a], [b]) => b - a)) {
    const ranked = group.map(person => ({
      ...person, gpsOrders: group.length > 1 ? person.orders.filter(verifiedGps).length : null,
    })).sort((a, b) => (b.gpsOrders ?? 0) - (a.gpsOrders ?? 0) || a.reached - b.reached ||
      names.compare(a.name, b.name) || a.employee.localeCompare(b.employee));
    let rank = review.entries.length + 1;
    for (const [index, person] of ranked.entries()) {
      const previous = ranked[index - 1];
      if (previous && (previous.gpsOrders !== person.gpsOrders || previous.reached !== person.reached)) {
        rank = review.entries.length + 1;
      }
      review.entries.push({
        rank, name: person.name, employee: person.employee, orders, delivery: person.delivery, carpool: person.carpool,
        gpsOrders: person.gpsOrders, reachedAt: new Date(Math.floor(person.reached / 1000)).toISOString(),
      });
    }
  }
  return review;
}
