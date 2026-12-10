import { randomInt, randomUUID } from "node:crypto";
import { UserError, uuid } from "./config";
import { database } from "./db";

export type LuckyDraw = { id: string; names: string[]; winners: number[] };
type Revision = { id: string; turn: number };
const staleDraw = "Phiên quay đã thay đổi. Tải lại trang để tiếp tục.";

function isRevision(value: unknown): value is Revision {
  if (!value || typeof value !== "object" || !("id" in value) || !("turn" in value)) return false;
  return uuid(value.id) && typeof value.turn === "number" && Number.isSafeInteger(value.turn) && value.turn >= 0;
}

function readNames(input: unknown) {
  if (typeof input !== "string" || input.length > 125_000) throw new UserError("Danh sách quá dài hoặc sai định dạng.");
  const names: string[] = [];
  const used = new Set<string>();
  for (const [index, line] of input.split(/\r\n?|\n/).entries()) {
    const text = line.trim().normalize("NFC");
    const quoted = (text.startsWith('"') && text.endsWith('"')) || (text.startsWith("“") && text.endsWith("”"));
    const entry = quoted ? text.slice(1, -1).trim() : text;
    if (!entry) continue;
    const name = entry.replace(/@fpt\.com$/i, "").trimEnd().replace(/[ \t]+/g, " ");
    if (!name || Array.from(name).length > 120 || /[\p{Cc}\p{Cf}]/u.test(name)) {
      throw new UserError(`Kiểm tra tên ở dòng ${index + 1}. Mỗi tên tối đa 120 ký tự.`);
    }
    const key = name.toLocaleLowerCase("vi");
    if (used.has(key)) throw new UserError(`Tên ở dòng ${index + 1} bị trùng. Thêm mã phân biệt nếu là hai người khác nhau.`);
    used.add(key);
    names.push(name);
  }
  if (!names.length) throw new UserError("Nhập ít nhất một người tham gia.");
  if (names.length > 1000) throw new UserError("Mỗi phiên hỗ trợ tối đa 1.000 người.");
  return names;
}

export async function getLuckyDraw(owner: string) {
  const [draw] = await database().query<LuckyDraw>(
    "select id,names,winners from foxeco.lucky_draws where owner_id=$1", [owner]);
  return draw ?? null;
}

export async function saveLuckyDraw(owner: string, input: unknown, previous: unknown) {
  if (previous !== null && !isRevision(previous)) throw new UserError(staleDraw);
  const names = readNames(input);
  const id = randomUUID();
  const [draw] = previous === null
    ? await database().query<LuckyDraw>(`
      insert into foxeco.lucky_draws (owner_id,id,names)
      values ($1,$2,$3) on conflict (owner_id) do nothing returning id,names,winners`, [owner, id, names])
    : await database().query<LuckyDraw>(`
      update foxeco.lucky_draws set id=$2, names=$3, winners='{}'
      where owner_id=$1 and id=$4 and cardinality(winners)=$5 returning id,names,winners`,
    [owner, id, names, previous.id, previous.turn]);
  if (!draw) throw new UserError(staleDraw);
  return draw;
}

export async function pickLuckyWinner(owner: string, revision: unknown) {
  if (!isRevision(revision)) throw new UserError(staleDraw);
  return database().transaction(async query => {
    const [draw] = await query<LuckyDraw>(`
      select id,names,winners from foxeco.lucky_draws
      where owner_id=$1 and id=$2 for update`, [owner, revision.id]);
    if (!draw || revision.turn > draw.winners.length) throw new UserError(staleDraw);
    if (revision.turn < draw.winners.length) return draw;

    const winners = new Set(draw.winners);
    const remaining = Array.from(draw.names.keys()).filter(index => !winners.has(index));
    if (!remaining.length) throw new UserError("Danh sách đã quay hết.");
    const winner = remaining[randomInt(remaining.length)];
    const [updated] = await query<LuckyDraw>(`
      update foxeco.lucky_draws set winners=array_append(winners,$2::integer)
      where owner_id=$1 returning id,names,winners`, [owner, winner]);
    return updated;
  });
}
