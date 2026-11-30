import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { registerHooks } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "next/headers") return next("next/headers.js", context);
    if (specifier.startsWith(".") && context.parentURL?.endsWith(".ts") && !specifier.endsWith(".ts")) {
      return next(specifier + ".ts", context);
    }
    return next(specifier, context);
  },
});

process.env.NODE_ENV = "development";
for (const name of ["FOX_LOCAL_DEMO", "VERCEL", "DATABASE_URL", "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "SUPABASE_SECRET_KEY"]) delete process.env[name];
process.env.FOX_DEMO_DB_PATH = "memory://";
const storage = await mkdtemp(join(tmpdir(), "foxeco-media-"));
process.env.FOX_DEMO_MEDIA_PATH = storage;

const { campaignId, currentWeek, dateAfter, demoAdminId, isDemo, validWeek } = await import("../src/lib/config.ts");
const { database } = await import("../src/lib/db.ts");
const { getFeed, getResults, getRounds, getAnalytics, recordEvent } = await import("../src/lib/content.ts");
const { deleteRound, moderate, saveCampaign, saveResult, saveRound } = await import("../src/lib/admin.ts");
const { likePost, privatePost, submitPost, updatePost } = await import("../src/lib/posts.ts");
const { finalizeRank, getRank } = await import("../src/lib/rank.ts");
const { mediaUrl, openMedia, stageImage } = await import("../src/lib/media.ts");
const { default: sharp } = await import("sharp");
const db = database();

function form(fields) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    if (Array.isArray(value)) for (const item of value) data.append(key, String(item));
    else data.set(key, String(value));
  }
  return data;
}

const browser = randomUUID();
const guest = randomUUID();
const expectedBody = "Chuyện dự thi có ảnh, được ghi nhận trong bộ kiểm thử FoxEco.";
const rounds = await getRounds();
const round = rounds.find(item => item.accepting);
const seededRound = round.id;

function entry(extra = {}) {
  return form({ author: "Minh Anh", body: expectedBody, category: "gui-hang", roundId: seededRound, publicConsent: "on", ...extra });
}

async function decision(item, next, note = "") {
  const row = await privatePost(item.id, item.token);
  const version = new Date(row.updated_at).toISOString();
  return moderate(form({ id: item.id, decision: next, version, note }), demoAdminId);
}

async function fetchPhoto(url) {
  const parsed = new URL(url, "https://test.example");
  return await openMedia(parsed.pathname.split("/").at(-1), parsed.searchParams.get("scope"), parsed.searchParams.get("proof"));
}

test("Local development chooses the demo only without hosted configuration", () => {
  assert.equal(isDemo(), true);
  try {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://project.example.test";
    assert.equal(isDemo(), false);
    process.env.FOX_LOCAL_DEMO = "1";
    assert.equal(isDemo(), true);
    process.env.VERCEL = "1";
    assert.equal(isDemo(), false);
    delete process.env.VERCEL;
    delete process.env.FOX_LOCAL_DEMO;
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    process.env.NODE_ENV = "production";
    assert.equal(isDemo(), false);
  } finally {
    process.env.NODE_ENV = "development";
    delete process.env.VERCEL;
    delete process.env.FOX_LOCAL_DEMO;
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  }
});

test("Quy tắc đầu tuần theo giờ Việt Nam", () => {
  assert.equal(currentWeek(new Date("2026-11-29T16:59:59.999Z")), "2026-11-23");
  assert.equal(currentWeek(new Date("2026-11-29T17:00:00.000Z")), "2026-11-30");
  assert.equal(validWeek("2026-02-30"), null);
  assert.equal(validWeek("2026-11-30"), "2026-11-30");
});

test("Migrations block direct guest reads and permit scoped runtime operations", async () => {
  await db.transaction(async query => {
    await query("create role foo_visitor nologin");
    await query("set local role foo_visitor");
    await assert.rejects(query("select * from foxeco.posts"), { code: "42501" });
    throw new Error("expected abort");
  }).catch(error => { assert.equal(error.message, "expected abort"); });
  await db.transaction(async query => {
    await query("set local role foxeco_runtime");
    assert.equal((await query("select id from foxeco.rounds")).length, 4);
  });
});

test("Guests submit, attach an image privately, track, get moderated, and prevent duplicate hearts", async () => {
  const bytes = await sharp({ create: { width: 30, height: 30, channels: 3, background: "red" } })
    .jpeg().withExif({ IFD0: { Artist: "Private metadata" } }).toBuffer();
  const uploaded = await stageImage(new File([bytes], "photo.jpg"), seededRound, browser);
  await assert.rejects(submitPost(entry({ media: [uploaded] }), guest), /Phiên tải ảnh/);
  const submitted = await submitPost(entry({ media: [uploaded] }), browser);

  assert.equal(await privatePost(submitted.id, "x".repeat(43)), null);
  assert.equal((await privatePost(submitted.id, submitted.token)).status, "pending");
  assert.equal((await getFeed(guest, seededRound, null, 1)).posts.some(row => row.id === submitted.id), false);
  assert.equal(await fetchPhoto(mediaUrl(uploaded, "public")), null);
  assert.equal(await fetchPhoto(mediaUrl(uploaded, "owner") + "x"), null);
  const ownerPhoto = await fetchPhoto(mediaUrl(uploaded, "owner"));
  assert.equal(ownerPhoto.mime, "image/webp");
  assert.equal((await sharp(ownerPhoto.body).metadata()).exif, undefined);

  await decision(submitted, "approved");
  assert.ok(await fetchPhoto(mediaUrl(uploaded, "public")));
  await assert.rejects(likePost(submitted.id, browser), /bài của mình/);
  assert.deepEqual(await Promise.all([likePost(submitted.id, guest), likePost(submitted.id, guest)]), [1, 1]);
  const publicItem = (await getFeed(guest, seededRound, "gui-hang", 1)).posts.find(row => row.id === submitted.id);
  assert.equal(publicItem.liked, true);
  assert.equal(publicItem.hearts, 1);
  assert.equal("manage_token_hash" in publicItem, false);

  const row = await privatePost(submitted.id, submitted.token);
  const publicLink = mediaUrl(uploaded, "public");
  await updatePost(submitted.id, submitted.token, entry({
    version: new Date(row.updated_at).toISOString(), media: [uploaded], body: expectedBody + " Đã sửa.",
  }), browser);
  assert.equal((await privatePost(submitted.id, submitted.token)).status, "pending");
  assert.equal(await fetchPhoto(publicLink), null);
  await decision(submitted, "rejected", "Bổ sung bối cảnh.");
  assert.equal((await privatePost(submitted.id, submitted.token)).moderation_note, "Bổ sung bối cảnh.");
  await decision(submitted, "approved");
  const weekly = await getRank(currentWeek());
  assert.equal(weekly.entries.find(item => item.id === submitted.id).points, 0);
  await decision(submitted, "hidden");
  assert.equal(await fetchPhoto(publicLink), null);
});

test("Closed submissions, tied scores, concurrent finalize, and hidden snapshots", async () => {
  const start = dateAfter(currentWeek(), -7);
  const prev = dateAfter(start, -1);
  const end = dateAfter(start, 7);
  const a = await submitPost(entry({ author: "A" }), browser);
  const b = await submitPost(entry({ author: "B" }), browser);
  const c = await submitPost(entry({ author: "C" }), browser);
  const oldVote = randomUUID();
  const newVote = randomUUID();
  const validVote = randomUUID();
  await db.query("update foxeco.posts set status='approved',approved_at=$1 where id=any($2::uuid[])",
    [start + "T00:00:00+07:00", [a.id, b.id]]);
  await db.query("update foxeco.posts set status='approved',approved_at=$1 where id=$2", [end + "T00:00:00+07:00", c.id]);
  await db.query(`
    insert into foxeco.reactions(post_id,browser_id,created_at)
    values ($1,$2,$3),($1,$4,$5),($1,$6,$7),($8,$6,$7)`,
  [a.id,oldVote,prev+"T23:59:59+07:00",newVote,end+"T00:00:00+07:00",validVote,start+"T00:00:00+07:00",b.id]);

  const before = await getRank(start);
  assert.deepEqual(before.entries.map(item => item.id), [a.id, b.id].sort());
  assert.deepEqual(before.entries.map(item => item.points), [1, 1]);

  assert.deepEqual((await Promise.all([finalizeRank(start, demoAdminId), finalizeRank(start, demoAdminId)])).sort(), [false, true]);
  await assert.rejects(finalizeRank(currentWeek(), demoAdminId), /tuần đã kết thúc/);
  await decision(a, "hidden");
  const after = await getRank(start);
  assert.ok(after.finalized);
  assert.equal(after.entries.find(item => item.id === a.id).author_name, null);
  assert.equal(after.entries.find(item => item.id === a.id).points, 1);

  await db.query("update foxeco.campaigns set submissions_enabled=false where id=$1", [campaignId]);
  try {
    await assert.rejects(submitPost(entry(), guest), /chưa nhận bài/);
  } finally {
    await db.query("update foxeco.campaigns set submissions_enabled=true where id=$1", [campaignId]);
  }
});

test("BTC manages the calendar, Forms metrics, and a verified award within the budget", async () => {
  const roundForm = form({
    name: "Đợt nháp thử", budget: 0, start: "2031-01-01T08:00", end: "2031-01-09T08:00",
    goal: "", rules: "", awards: "", announcement: "", survey: "https://forms.office.com/r/demo",
  });
  await saveRound(roundForm, demoAdminId);
  const draft = (await getRounds(true)).find(item => item.name === "Đợt nháp thử");
  assert.ok(draft && !draft.published_at);
  assert.equal((await getRounds()).some(item => item.id === draft.id), false);
  await deleteRound(form({ id: draft.id }), demoAdminId);
  assert.equal((await getRounds(true)).some(item => item.id === draft.id), false);
  roundForm.set("survey", "https://example.org/record");
  await assert.rejects(saveRound(roundForm, demoAdminId), /Microsoft Forms/);
  await assert.rejects(saveCampaign(form({ title: "X", summary: "", status: "published", budget: "1" }), demoAdminId), /vượt quỹ/);

  const award = form({ roundId: seededRound, award: "Lucky", winner: "Người nhận mẫu", gold: 100, published: "on" });
  await assert.rejects(saveResult(award, demoAdminId), /đối soát/);
  award.set("verified", "on");
  await saveResult(award, demoAdminId);
  assert.equal((await getResults())[0].gold_amount, 100);
  award.set("gold", "1000");
  await assert.rejects(saveResult(award, demoAdminId), /vượt ngân sách/);

  await recordEvent(seededRound, "view");
  await recordEvent(seededRound, "survey_click");
  const stat = (await getAnalytics()).find(item => item.id === seededRound);
  assert.equal(stat.views, "1");
  assert.equal(stat.survey_clicks, "1");
  assert.ok((await db.query("select id from foxeco.moderation_audit")).length >= 5);
});

test.after(async () => {
  await globalThis.foxecoDemo?.then(client => client.close());
  await rm(storage, { recursive: true, force: true });
});
