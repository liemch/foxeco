import assert from "node:assert/strict";
import { generateKeyPairSync, randomUUID, verify } from "node:crypto";
import { registerHooks } from "node:module";
import test, { mock } from "node:test";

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
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "SUPABASE_SECRET_KEY", "VERCEL_ENV", "FOX_WEEKLY_TOP_SAMPLE",
  "FOX_FPT_FORUM_HOSTS", "FOX_GOOGLE_SHEET_ID", "FOX_GOOGLE_SHEET_TAB", "FOX_GOOGLE_SERVICE_ACCOUNT_EMAIL",
  "FOX_GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY"]) delete process.env[name];
process.env.FOX_DEMO_DB_PATH = "memory://";

const { asLocalInput, campaignId, currentWeek, dateAfter, demoAdminId, isDemo, validWeek } = await import("../src/lib/config.ts");
const { groupCampaignRules, roundRules } = await import("../src/lib/campaign-copy.ts");
const { defaultCampaignPrizeFund, defaultRoundPrizePlan, momentPrizeBudget, momentPrizes, resolveRoundPrizePlan, roundPrizeBudget, roundPrizeItems, roundPrizeTotal } = await import("../src/lib/campaign-awards.ts");
const { database } = await import("../src/lib/db.ts");
const { getCampaign, getPublishedAwardsArticle, getResults, getRounds, getAnalytics, legacyPostRound, minigamePhase, recordEvent } =
  await import("../src/lib/content.ts");
const { deleteRound, saveAwardsArticle, saveCampaign, saveResult, saveRound } = await import("../src/lib/admin.ts");
const { forumUrl, sampleForumHost } = await import("../src/lib/forum.ts");
const { roundTopKey, topPeriods } = await import("../src/lib/top-periods.ts");
const { recordSurveyResponse, surveyResponseCounts, surveyResponsesForExport, surveyTemplateResponsesForExport } = await import("../src/lib/survey.ts");
const { defaultSurveyVersionId } = await import("../src/lib/survey-questions.ts");
const { parseSurveyImport } = await import("../src/lib/survey-import.ts");
const { getReleaseNotes, saveReleaseNote } = await import("../src/lib/release-notes.ts");
const { saveSurveyTemplate, surveyVersions } = await import("../src/lib/survey-templates.ts");
const { parseWeeklySheet } = await import("../src/lib/weekly-sheet.ts");
const { getWeeklyTop, syncWeeklyTop, topWeeks, withdrawWeeklyTop } = await import("../src/lib/weekly-top.ts");
const db = database();

function form(fields) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    if (Array.isArray(value)) for (const item of value) data.append(key, String(item));
    else data.set(key, String(value));
  }
  return data;
}

const [round] = await getRounds();
const seededRound = round.id;
const oldPost = "154f82d5-851e-4fd7-bfd1-d9aca17516a1";
const heading = ["week_start", "rank", "title", "display_name", "forum_post_url", "score", "published"];
const sheetRow = (week, rank, title = `Bài số ${rank}`) =>
  [week, rank, title, "Người dự thi mẫu", `https://${sampleForumHost}/bai/${rank}`, 0, true];

test("Hub surveys accept valid responses only during an enabled round and keep one row per retry", async () => {
  const before = await db.query("select starts_at,ends_at,survey_on_hub from foxeco.rounds where id=$1", [seededRound]);
  const [original] = before;
  const submission = randomUUID();
  const answers = form({
    used_module: "both", rating: 4, favorite: "ride", priority: "tracking", proposal: "Thêm nhắc giờ đi.",
    email: "NguoiGopY@Example.Test",
  });
  try {
    await db.query(`update foxeco.rounds set starts_at=now()-interval '1 hour',
      ends_at=now()+interval '1 hour', survey_on_hub=false where id=$1`, [seededRound]);
    await assert.rejects(recordSurveyResponse(seededRound, submission, defaultSurveyVersionId, answers), /hiện không nhận phản hồi/);
    await db.query("update foxeco.rounds set survey_on_hub=true where id=$1", [seededRound]);
    await assert.rejects(recordSurveyResponse(seededRound, submission, defaultSurveyVersionId, form({ used_module: "bad" })), /Vui lòng chọn/);
    await Promise.all([
      recordSurveyResponse(seededRound, submission, defaultSurveyVersionId, answers),
      recordSurveyResponse(seededRound, submission, defaultSurveyVersionId, answers),
    ]);
    await db.query("update foxeco.rounds set ends_at=now() where id=$1", [seededRound]);
    await recordSurveyResponse(seededRound, submission, defaultSurveyVersionId, answers);
    await assert.rejects(recordSurveyResponse(seededRound, randomUUID(), defaultSurveyVersionId, answers), /hiện không nhận phản hồi/);
    assert.deepEqual(await surveyResponseCounts(), [{ round_id: seededRound, total: 1 }]);
    const exported = await surveyResponsesForExport(seededRound);
    assert.equal(exported.week, 1);
    assert.equal(exported.responses[0].contact_email, "nguoigopy@example.test");
    assert.equal(exported.responses[0].answers.rating, 4);
    assert.equal(exported.responses[0].answers.proposal, "Thêm nhắc giờ đi.");
  } finally {
    await db.query("delete from foxeco.survey_responses where round_id=$1 and id=$2", [seededRound, submission]);
    await db.query("update foxeco.rounds set starts_at=$2,ends_at=$3,survey_on_hub=$4 where id=$1",
      [seededRound, original.starts_at, original.ends_at, original.survey_on_hub]);
  }
});

test("Imported survey questions are validated and responses follow the assigned version", async () => {
  const headers = ["Câu hỏi", "Loại câu hỏi", "Bắt buộc", "Lựa chọn", "Gợi ý"];
  const metadata = ["Tên bộ khảo sát", "Trải nghiệm ứng dụng mẫu"];
  const importRows = [metadata, [], headers, ["Bạn thích phần nào?", "Chọn một", "Có", "Giao hàng\nĐi chung xe"]];
  assert.throws(() => parseSurveyImport([...importRows, ["Đánh giá", "Sai loại"]]), /Dòng 5/);
  assert.throws(() => parseSurveyImport([metadata, [], headers, ["Chọn", "Chọn một", "Có", "Giao hàng"]]), /Dòng 4.*lựa chọn/);
  const imported = parseSurveyImport(importRows);
  const draft = form({ draft_id: randomUUID(), title: imported.title, questions: JSON.stringify(imported.questions) });
  const template = await saveSurveyTemplate(draft, demoAdminId);
  assert.equal(await saveSurveyTemplate(draft, demoAdminId), template);
  const version = (await surveyVersions()).find(item => item.template_id === template);
  assert.equal(version.questions[0].prompt, "Bạn thích phần nào?");
  const [original] = await db.query(
    "select starts_at,ends_at,survey_on_hub,survey_version_id from foxeco.rounds where id=$1", [seededRound]);
  try {
    await db.query(`update foxeco.rounds set starts_at=now()-interval '1 hour',ends_at=now()+interval '1 hour',
      survey_on_hub=true,survey_version_id=$2 where id=$1`, [seededRound, version.id]);
    await assert.rejects(recordSurveyResponse(seededRound, randomUUID(), version.id, form({})), /Vui lòng chọn/);
    await recordSurveyResponse(seededRound, randomUUID(), version.id, form({ q_1: "2" }));
    const revised = [{ ...imported.questions[0], prompt: "Bạn dùng tính năng nào nhiều nhất?" }];
    const edit = form({ template_id: template, original_version: version.id, title: imported.title, questions: JSON.stringify(revised) });
    await saveSurveyTemplate(edit, demoAdminId);
    await saveSurveyTemplate(edit, demoAdminId);
    const latest = (await surveyVersions()).find(item => item.template_id === template);
    assert.equal(latest.version, 2);
    assert.equal((await getRounds(true)).find(item => item.id === seededRound).survey_version_id, version.id);
    await db.query("update foxeco.rounds set survey_version_id=$2 where id=$1", [seededRound, latest.id]);
    await assert.rejects(recordSurveyResponse(seededRound, randomUUID(), version.id, form({ q_1: "1" })), /vừa được cập nhật/);
    await recordSurveyResponse(seededRound, randomUUID(), latest.id, form({ q_1: "1" }));
    const report = await surveyTemplateResponsesForExport(template);
    assert.deepEqual(report.versions.map(item => item.questions[0].column),
      ["Bạn thích phần nào?", "Bạn dùng tính năng nào nhiều nhất?"]);
    assert.deepEqual(report.responses.map(item => item.survey_version_id), [version.id, latest.id]);
  } finally {
    await db.query(`update foxeco.rounds set starts_at=$2,ends_at=$3,survey_on_hub=$4,survey_version_id=$5 where id=$1`,
      [seededRound, original.starts_at, original.ends_at, original.survey_on_hub, original.survey_version_id]);
    await db.query(`delete from foxeco.survey_responses where survey_version_id in
      (select id from foxeco.survey_template_versions where template_id=$1)`, [template]);
  }
});

test("Release Notes keep drafts private and retain the same link when published or edited", async () => {
  const id = randomUUID();
  const fields = { id, version: "1.2.0-Beta.1", title: "Cập nhật ứng dụng", released_on: "2026-12-03", app_url: "", body: "", status: "draft" };
  try {
    await assert.rejects(saveReleaseNote(form({ ...fields, released_on: "2026-02-30" }), demoAdminId), /Ngày phát hành/);
    await assert.rejects(saveReleaseNote(form({ ...fields, status: "published" }), demoAdminId), /Thêm nội dung/);
    await assert.rejects(saveReleaseNote(form({ ...fields, app_url: "http://example.test" }), demoAdminId), /HTTPS/);
    await saveReleaseNote(form(fields), demoAdminId);
    assert.equal((await getReleaseNotes()).some(note => note.id === id), false);
    assert.equal((await getReleaseNotes(true)).find(note => note.id === id).released_on, fields.released_on);
    await assert.rejects(saveReleaseNote(form({ ...fields, id: randomUUID(), version: "1.2.0-beta.1" }), demoAdminId), /đã có/);

    const published = { ...fields, status: "published", body: "Thêm trang trợ giúp.", app_url: "https://example.test/app" };
    await saveReleaseNote(form(published), demoAdminId);
    await saveReleaseNote(form(published), demoAdminId);
    const live = (await getReleaseNotes()).find(note => note.id === id);
    assert.equal(live.body, published.body);
    assert.equal(live.app_url, published.app_url);
    const [audit] = await db.query("select count(*)::int total from foxeco.moderation_audit where target_id=$1", [id]);
    assert.equal(audit.total, 2);
    await saveReleaseNote(form({ ...published, title: "Đã chỉnh tiêu đề" }), demoAdminId);
    const edited = (await getReleaseNotes()).find(note => note.id === id);
    assert.deepEqual(edited.published_at, live.published_at);
    await saveReleaseNote(form({ ...published, status: "draft" }), demoAdminId);
    assert.equal((await getReleaseNotes()).some(note => note.id === id), false);
  } finally {
    await db.query("delete from foxeco.moderation_audit where target_id=$1", [id]);
    await db.query("delete from foxeco.release_notes where id=$1", [id]);
  }
});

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

test("Leaderboard keeps one key through a two-week round and preserves archives", () => {
  const scheduled = {
    ...round, pilot_week: 1, starts_at: new Date("2026-11-30T08:00:00+07:00"),
    ends_at: new Date("2026-12-14T08:00:00+07:00"),
  };
  const secondWeek = new Date("2026-12-09T12:00:00+07:00");
  assert.equal(roundTopKey(scheduled), "2026-11-30");
  const archive = "2026-11-23";
  const periods = topPeriods([scheduled], [archive], null, secondWeek);
  assert.equal(periods.key, "2026-11-30");
  assert.equal(periods.round, scheduled);
  assert.deepEqual(periods.options.map(option => option.value), ["2026-11-30", archive]);
  assert.equal(periods.options[0].label, "Đợt 1 · 30/11/2026 – 14/12/2026");
  assert.equal(topPeriods([scheduled], [archive], archive, secondWeek).key, archive);
  assert.equal(topPeriods([], [], null, secondWeek).key, null);
});

test("Minigame highlights the published round at its start and switches at its end", () => {
  const schedule = [
    { ...round, pilot_week: 1, starts_at: new Date("2026-12-01T08:00:00+07:00"), ends_at: new Date("2026-12-15T08:00:00+07:00") },
    { ...round, pilot_week: 2, starts_at: new Date("2026-12-16T08:00:00+07:00"), ends_at: new Date("2026-12-23T08:00:00+07:00") },
    { ...round, pilot_week: 3, starts_at: new Date("2026-12-23T08:00:00+07:00"), ends_at: new Date("2026-12-30T08:00:00+07:00") },
  ];
  const before = new Date("2026-12-01T07:59:59+07:00");
  assert.deepEqual(minigamePhase([], false, before), { kind: "unpublished" });
  assert.deepEqual(minigamePhase(schedule, false, before), { kind: "upcoming", round: schedule[0] });
  assert.deepEqual(minigamePhase(schedule, false, schedule[0].starts_at), { kind: "open", round: schedule[0] });
  assert.deepEqual(minigamePhase(schedule, false, new Date("2026-12-12T08:00:00+07:00")), { kind: "open", round: schedule[0] });
  assert.deepEqual(minigamePhase(schedule.slice(0, 1), false, schedule[0].ends_at), { kind: "between" });
  assert.deepEqual(minigamePhase(schedule, false, schedule[0].ends_at), { kind: "upcoming", round: schedule[1] });
  assert.deepEqual(minigamePhase(schedule, false, schedule[1].ends_at), { kind: "open", round: schedule[2] });
  assert.deepEqual(minigamePhase(schedule, false, schedule[2].ends_at), { kind: "ended" });
  assert.deepEqual(minigamePhase(schedule, true, schedule[0].starts_at), { kind: "ended" });
});

test("Campaign rules keep the introductory copy and paragraphs with their authored headings", () => {
  const text = "Mở đầu\r\n\r\n1. Kể chuyện\r\nĐoạn một\r\n\r\nĐoạn hai\r\n\r\n2. Góp ý\r\n\r\nNội dung khảo sát";
  assert.deepEqual(groupCampaignRules(text), [
    { title: null, paragraphs: ["Mở đầu"] },
    { title: "1. Kể chuyện", paragraphs: ["Đoạn một", "Đoạn hai"] },
    { title: "2. Góp ý", paragraphs: ["Nội dung khảo sát"] },
  ]);
  assert.deepEqual(groupCampaignRules("Thể lệ tự viết\n\nXem lịch do BTC công bố."), [
    { title: null, paragraphs: ["Thể lệ tự viết", "Xem lịch do BTC công bố."] },
  ]);
});

test("Runtime can read archived contest data but cannot write it", async () => {
  await db.query("create role foo_visitor nologin");
  await assert.rejects(db.transaction(async query => {
    await query("set local role foo_visitor");
    await query("select * from foxeco.forum_weekly_top");
  }), { code: "42501" });

  await db.transaction(async query => {
    await query("set local role foxeco_runtime");
    assert.equal((await query("select id from foxeco.rounds")).length, 3);
    assert.equal((await query("select id from foxeco.posts")).length, 3);
    assert.equal((await query("select post_id from foxeco.reactions")).length, 5);
    for (const table of ["posts", "post_media", "reactions", "weekly_rank_runs", "weekly_rank_entries"]) {
      const [row] = await query("select has_table_privilege($1, 'INSERT,UPDATE,DELETE,TRUNCATE') can_write", [`foxeco.${table}`]);
      assert.equal(row.can_write, false, table);
    }
  });
  await assert.rejects(db.transaction(async query => {
    await query("set local role foxeco_runtime");
    await query("update foxeco.posts set status='hidden'");
  }), { code: "42501" });
  assert.equal(await legacyPostRound(oldPost), seededRound);
});

test("Published Top post links require HTTPS on the exact configured host", () => {
  assert.equal(forumUrl(`https://${sampleForumHost}/bai/1`), `https://${sampleForumHost}/bai/1`);
  for (const bad of [
    `http://${sampleForumHost}/a`, `https://${sampleForumHost}.elsewhere.test/a`,
    `https://sub.${sampleForumHost}/a`, `https://someone@${sampleForumHost}/a`,
    `https://${sampleForumHost}:444/a`, "javascript:alert(1)",
  ]) assert.equal(forumUrl(bad), null, bad);
});

test("Sheets validation publishes ordered top-ten rows and drops private and draft fields", () => {
  const week = currentWeek();
  const rows = Array.from({ length: 12 }, (_, index) => [...sheetRow(week, 12 - index), "staff@example.test"]);
  const values = [[...heading, "email"], ...rows, ["bad date", 1, "Nháp", "staff@example.test", "", "", false]];
  const top = parseWeeklySheet(values).get(week);
  assert.deepEqual(top.map(row => row.rank), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  assert.equal(top[0].score, 0);
  assert.ok(top.every(row => !Object.hasOwn(row, "email")));
  assert.throws(() => parseWeeklySheet([heading, ...rows, sheetRow(week, 12)]), /trùng hạng 12/);
  assert.throws(() => parseWeeklySheet([heading.slice(0, 6)]), /thiếu cột published/);
  assert.throws(() => parseWeeklySheet([heading, sheetRow(dateAfter(week, 1), 1)]), /thứ Hai/);
  assert.throws(() => parseWeeklySheet([heading, [week, 1, "A", "B", "https://unconfirmed.test", null, true]]), /forum_post_url/);
  assert.throws(() => parseWeeklySheet([heading, [week, 1, "A", "staff@example.test", rows[0][4], null, true]]), /display_name/);
  const omitScore = row => row.filter((_, index) => index !== 5);
  assert.equal(parseWeeklySheet([omitScore(heading), omitScore(rows[0])]).get(week)[0].score, null);
});

test("Weekly order Top publishes only verified counts and names at the assigned ranks", () => {
  const week = currentWeek();
  const header = ["week_start", "rank", "display_name", "valid_orders", "published", "employee_id"];
  const first = [week, 1, "Linh (mẫu)", 12, true, "internal-id"];
  const second = [week, 2, "Nam (mẫu)", 8, true, "other-id"];
  const top = parseWeeklySheet([header, second, first]).get(week);
  assert.deepEqual(top.map(({ display_name, valid_orders }) => [display_name, valid_orders]), [["Linh (mẫu)", 12], ["Nam (mẫu)", 8]]);
  assert.ok(top.every(row => row.forum_post_url === null && !Object.hasOwn(row, "employee_id")));
  assert.throws(() => parseWeeklySheet([header, [week, 1, "Linh", 0, true]]), /valid_orders/);
  assert.throws(() => parseWeeklySheet([header, [week, 1, "Linh", 2.5, true]]), /valid_orders/);
  assert.throws(() => parseWeeklySheet([header, second]), /hạng liên tiếp từ 1/);
  assert.throws(() => parseWeeklySheet([header, first, [week, 2, "Nam", 13, true]]), /số lượt xếp từ nhiều đến ít/);
});

test("BTC syncs the private Sheet, keeps snapshots on failures, and withdraws weeks explicitly", async () => {
  const week = currentWeek();
  const previous = dateAfter(week, -7);
  await db.query("insert into foxeco.weekly_rank_runs (week_start,actor_id) values ($1,$2)", [previous, demoAdminId]);
  await db.query(`
    insert into foxeco.weekly_rank_entries (week_start,post_id,approved_at,points,rank)
    select $1,id,approved_at,55,1 from foxeco.posts where id=$2`, [previous, oldPost]);

  const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const config = {
    FOX_GOOGLE_SHEET_ID: "demo_top_sheet",
    FOX_GOOGLE_SHEET_TAB: "Top 12",
    FOX_GOOGLE_SERVICE_ACCOUNT_EMAIL: "viewer@sample.iam.gserviceaccount.com",
    FOX_GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY: privateKey.export({ type: "pkcs8", format: "pem" }).replaceAll("\n", "\\n"),
  };
  Object.assign(process.env, config);
  let values = [heading, sheetRow(week, 2), sheetRow(week, 1), sheetRow(previous, 1)];
  let status = 200;
  const requests = mock.method(globalThis, "fetch", async (href, init) => {
    const url = new URL(href);
    if (url.hostname === "oauth2.googleapis.com") {
      const assertion = init.body.get("assertion");
      const [header, claims, signature] = assertion.split(".");
      const payload = JSON.parse(Buffer.from(claims, "base64url"));
      assert.equal(payload.iss, config.FOX_GOOGLE_SERVICE_ACCOUNT_EMAIL);
      assert.equal(payload.scope, "https://www.googleapis.com/auth/spreadsheets.readonly");
      assert.equal(payload.aud, url.href);
      assert.ok(verify("RSA-SHA256", Buffer.from(header + "." + claims), publicKey, Buffer.from(signature, "base64url")));
      return Response.json({ access_token: "mock-access-token" });
    }
    assert.equal(url.hostname, "sheets.googleapis.com");
    assert.equal(decodeURIComponent(url.pathname), "/v4/spreadsheets/demo_top_sheet/values/'Top 12'!A:H");
    assert.equal(url.searchParams.get("dateTimeRenderOption"), "FORMATTED_STRING");
    assert.equal(init.headers.Authorization, "Bearer mock-access-token");
    return Response.json(values ? { values } : {}, { status });
  });

  try {
    await db.query("set role foxeco_runtime");
    assert.equal(await getWeeklyTop(week), null);
    assert.deepEqual(await syncWeeklyTop(demoAdminId), { updated: 2, skipped: 0 });
    assert.deepEqual(await topWeeks(), [week, previous]);
    const published = await getWeeklyTop(week);
    assert.deepEqual(published.entries.map(row => row.rank), [1, 2]);
    assert.ok(published.updated_at);
    assert.equal((await db.query("select points from foxeco.weekly_rank_entries where week_start=$1", [previous]))[0].points, 55);

    status = 403;
    await assert.rejects(syncWeeklyTop(demoAdminId), /quyền Viewer/);
    status = 200;
    values = [heading, sheetRow(previous, 1, "Cập nhật thử"), sheetRow(week, 1), sheetRow(week, 1)];
    await assert.rejects(syncWeeklyTop(demoAdminId), /trùng hạng/);
    assert.equal((await getWeeklyTop(previous)).entries[0].title, "Bài số 1");
    values = [heading.slice(0, 6)];
    await assert.rejects(syncWeeklyTop(demoAdminId), /thiếu cột/);
    values = null;
    assert.equal((await syncWeeklyTop(demoAdminId)).updated, 0);
    values = [heading, [week, 1, "Bản nháp", "Người dự thi mẫu", "", "", false]];
    assert.equal((await syncWeeklyTop(demoAdminId)).updated, 0);
    assert.deepEqual(await getWeeklyTop(week), published);

    await withdrawWeeklyTop(week, demoAdminId);
    assert.equal(await getWeeklyTop(week), null);
    assert.deepEqual(await topWeeks(), [previous]);
    assert.ok((await getWeeklyTop(week, true)).withdrawn_at);
    values = [["week_start", "rank", "display_name", "valid_orders", "published"], [week, 1, "Linh (mẫu)", 12, true]];
    assert.deepEqual(await syncWeeklyTop(demoAdminId), { updated: 0, skipped: 1 });
    assert.equal(await getWeeklyTop(week), null);
    assert.equal((await syncWeeklyTop(demoAdminId, week)).updated, 1);
    assert.equal((await getWeeklyTop(week)).entries[0].valid_orders, 12);
    assert.ok(await getWeeklyTop(previous));
  } finally {
    requests.mock.restore();
    for (const variable of Object.keys(config)) delete process.env[variable];
    await db.query("reset role");
  }
});

test("Later rounds and their rankings stay private until Round 1 ends and BTC publishes them", async () => {
  const [first, second, third] = await getRounds(true);
  const secondKey = roundTopKey(second);
  const thirdKey = roundTopKey(third);
  const orders = JSON.stringify([{ rank: 1, display_name: "Người thi mẫu", valid_orders: 7 }]);
  const legacy = JSON.stringify([{ rank: 1, display_name: "Người thi mẫu", title: "Bài thử", score: 5 }]);
  await db.query(`
    insert into foxeco.forum_weekly_top (week_start, entries, updated_by)
    values ($1, $3, $5), ($2, $4, $5)`, [secondKey, thirdKey, orders, legacy, demoAdminId]);
  try {
    const visibleRounds = await getRounds();
    assert.deepEqual(visibleRounds.map(item => item.pilot_week), [1]);
    assert.equal(await getWeeklyTop(secondKey), null);
    assert.equal(await getWeeklyTop(thirdKey), null);
    assert.equal((await getWeeklyTop(secondKey, true)).entries[0].valid_orders, 7);
    const visibleTopKeys = await topWeeks();
    assert.ok(!visibleTopKeys.includes(secondKey) && !visibleTopKeys.includes(thirdKey));
    const picked = topPeriods(visibleRounds, visibleTopKeys, secondKey);
    assert.equal(picked.key, roundTopKey(first));
    assert.ok(!picked.options.some(option => option.value === secondKey || option.value === thirdKey));
    await recordEvent(second.id, "survey_click");
    assert.equal((await getAnalytics()).find(item => item.id === second.id).survey_clicks, "0");

    await db.query(`
      update foxeco.rounds
      set starts_at = least(starts_at, statement_timestamp() - interval '2 days'),
          ends_at = statement_timestamp() - interval '1 second'
      where id = $1`, [first.id]);
    assert.deepEqual((await getRounds()).map(item => item.pilot_week), [1, 2, 3]);
    assert.equal((await getWeeklyTop(secondKey)).entries[0].valid_orders, 7);
    assert.equal((await getWeeklyTop(thirdKey)).entries[0].title, "Bài thử");

    await db.query("update foxeco.rounds set published_at = null where id = $1", [second.id]);
    assert.deepEqual((await getRounds()).map(item => item.pilot_week), [1, 3]);
    assert.equal(await getWeeklyTop(secondKey), null);
  } finally {
    await db.query("update foxeco.rounds set starts_at = $2, ends_at = $3 where id = $1", [first.id, first.starts_at, first.ends_at]);
    await db.query("update foxeco.rounds set published_at = $2 where id = $1", [second.id, second.published_at]);
    await db.query("delete from foxeco.forum_weekly_top where week_start in ($1, $2)", [secondKey, thirdKey]);
  }
});

test("BTC manages the calendar, Forms metrics, and a verified award within the budget", async () => {
  assert.equal(defaultCampaignPrizeFund, 5000);
  assert.deepEqual(defaultRoundPrizePlan.top, { count: 3, gold: 100 });
  assert.deepEqual([roundPrizeBudget(defaultRoundPrizePlan), momentPrizeBudget], [1100, 500]);
  assert.equal(roundPrizeTotal(1, defaultRoundPrizePlan), 1600);
  assert.equal(roundPrizeTotal(2, defaultRoundPrizePlan), 1100);
  assert.deepEqual(momentPrizes.flatMap(prize => Array(prize.count).fill(prize.gold)), [100, 200, 200]);
  const schedule = await getRounds(true);
  assert.deepEqual(schedule.map(item => item.pilot_week), [1, 2, 3]);
  const weekForm = form({
    id: seededRound, pilot_week: 1, name: "Đợt 1", budget: 1100,
    start: asLocalInput(round.starts_at), end: asLocalInput(round.ends_at),
    goal: "", announcement: "Lucky Draw", survey: "https://forms.office.com/r/demo",
    awards: "Giải Top đợt 1\nCơ cấu giải do BTC công bố",
    survey_results: "Người nhận mẫu · 100 Gold", published: "on",
  });
  await saveRound(weekForm, demoAdminId);
  const overBudgetWeek = form(Object.fromEntries(weekForm));
  overBudgetWeek.set("budget", "2301");
  await assert.rejects(saveRound(overBudgetWeek, demoAdminId), /quỹ Khoảnh khắc vượt quỹ chiến dịch/);
  assert.equal((await getRounds())[0].awards, "Giải Top đợt 1\nCơ cấu giải do BTC công bố");
  assert.equal((await getRounds())[0].survey_results, "");
  assert.equal((await getRounds(true))[0].survey_results, "Người nhận mẫu · 100 Gold");
  const duplicate = form(Object.fromEntries(weekForm));
  duplicate.delete("id");
  await assert.rejects(saveRound(duplicate, demoAdminId), /trùng với đợt 1/);

  const roundForm = form({
    name: "Đợt nháp thử", budget: 0, start: "2031-01-01T08:00", end: "2031-01-09T08:00",
    goal: "", rules: "", awards: "", announcement: "", survey: "https://forms.office.com/r/demo",
  });
  await saveRound(roundForm, demoAdminId);
  const draft = (await getRounds(true)).find(item => item.name === "Đợt nháp thử");
  assert.ok(draft && !draft.published_at);
  assert.equal((await getRounds()).some(item => item.id === draft.id), false);
  const draftUpdate = form(Object.fromEntries(roundForm));
  draftUpdate.set("id", draft.id);
  draftUpdate.set("rules", "Theo dõi lịch tham gia trong nhóm.");
  await saveRound(draftUpdate, demoAdminId);
  assert.equal((await getRounds(true)).find(item => item.id === draft.id).rules, "Theo dõi lịch tham gia trong nhóm.");
  await deleteRound(form({ id: draft.id }), demoAdminId);
  assert.equal((await getRounds(true)).some(item => item.id === draft.id), false);
  roundForm.set("survey", "https://example.org/record");
  await assert.rejects(saveRound(roundForm, demoAdminId), /Microsoft Forms/);
  await assert.rejects(saveCampaign(form({ title: "X", summary: "", status: "published", budget: "1" }), demoAdminId), /vượt quỹ/);

  const group = form({
    title: "FoxEco", summary: "Minigame ISC", status: "published", budget: 5000,
    shared_rules: "Thể lệ Đợt 1 đã công bố.",
    participation_group_url: "http://techhub.fpt.net/foxeco",
  });
  await assert.rejects(saveCampaign(group, demoAdminId), /HTTPS/);
  group.set("participation_group_url", "https://techhub.fpt.net.example.test/central");
  await assert.rejects(saveCampaign(group, demoAdminId), /techhub\.fpt\.net/);
  group.set("participation_group_url", "https://techhub.fpt.net/central");
  await saveCampaign(group, demoAdminId);
  assert.equal((await getCampaign()).participation_group_url, "https://techhub.fpt.net/central");
  assert.equal((await getCampaign()).shared_rules, "Thể lệ Đợt 1 đã công bố.");

  const second = schedule[1];
  const secondGame = form({
    id: second.id, pilot_week: 2, name: "Thử thách kết nối", budget: 500, published: "on",
    goal: "", announcement: "BTC công bố kết quả tại đây.", survey: "",
    rules: "1. Cách chơi\nGhép nhóm để hoàn thành thử thách.",
    start: asLocalInput(second.starts_at), end: asLocalInput(second.ends_at),
    top_prize_count: 0, top_prize_gold: 0, feedback_prize_count: 0, feedback_prize_gold: 0,
    game_prize_title: ["Giải sáng tạo", "Giải kết nối"], game_prize_count: [1, 2], game_prize_gold: [250, 100],
  });
  assert.deepEqual(roundPrizeItems(resolveRoundPrizePlan(2, null)), []);
  assert.equal(roundRules(2, "", "Thể lệ Đợt 1 đã công bố."), "");
  await saveRound(secondGame, demoAdminId);
  secondGame.set("budget", "449");
  await assert.rejects(saveRound(secondGame, demoAdminId), /Tổng Gold của các giải vượt ngân sách của đợt/);
  assert.equal((await getRounds()).some(item => item.id === second.id), false);

  const third = schedule[2];
  const startsAt = new Date(third.starts_at);
  const fourteenDays = 14 * 24 * 3_600_000;
  const longRound = form({
    id: third.id, pilot_week: 3, name: "Đợt 3", budget: 1100, published: "on",
    goal: "", announcement: "", survey: "",
    start: asLocalInput(startsAt), end: asLocalInput(new Date(startsAt.valueOf() + fourteenDays)),
  });
  await saveRound(longRound, demoAdminId);
  const extended = (await getRounds(true))[2];
  assert.equal(new Date(extended.ends_at) - new Date(extended.starts_at), fourteenDays);
  longRound.set("end", asLocalInput(new Date(startsAt.valueOf() + fourteenDays + 60_000)));
  await assert.rejects(saveRound(longRound, demoAdminId), /tối đa 14 ngày/);

  const article = form({ title: "Kết quả Khoảnh khắc", body: "", published: "on" });
  await assert.rejects(saveAwardsArticle(article, demoAdminId), /Thêm nội dung bài viết/);
  const award = form({ roundId: seededRound, award: "Bài có lượt bình chọn cao nhất", winner: "Người nhận mẫu", gold: 100, published: "on" });
  await assert.rejects(saveResult(award, demoAdminId), /đối soát/);
  award.set("verified", "on");
  await saveResult(award, demoAdminId);
  assert.equal((await getResults())[0].gold_amount, 100);
  assert.equal((await getCampaign()).awards_article_published_at, null);
  article.set("body", "Chúc mừng các đồng nghiệp đạt giải!");
  await assert.rejects(saveAwardsArticle(article, demoAdminId), /Đợt 1 kết thúc/);
  await db.query(`
    update foxeco.rounds
    set starts_at = least(starts_at, statement_timestamp() - interval '2 days'),
        ends_at = statement_timestamp() - interval '1 second'
    where id = $1`, [seededRound]);
  const [publicFirst, publicSecond] = await getRounds();
  assert.equal(await getPublishedAwardsArticle(await getCampaign(), [publicFirst]), null);
  assert.ok(new Date(publicSecond.ends_at) > new Date());
  assert.equal(minigamePhase([publicFirst, publicSecond], false).round.id, publicSecond.id);
  assert.equal(publicFirst.survey_results, "Người nhận mẫu · 100 Gold");
  assert.equal(publicSecond.name, "Thử thách kết nối");
  assert.equal(publicSecond.rules, "1. Cách chơi\nGhép nhóm để hoàn thành thử thách.");
  assert.equal(publicSecond.announcement, "BTC công bố kết quả tại đây.");
  assert.deepEqual(roundPrizeItems(publicSecond.prize_plan), [
    { title: "Giải sáng tạo", count: 1, gold: 250 },
    { title: "Giải kết nối", count: 2, gold: 100 },
  ]);
  await saveAwardsArticle(article, demoAdminId);
  const campaign = await getCampaign();
  assert.ok(campaign.awards_article_published_at);
  assert.equal(campaign.awards_article_title, "Kết quả Khoảnh khắc");
  assert.equal(campaign.awards_article_body, "Chúc mừng các đồng nghiệp đạt giải!");
  assert.equal((await getPublishedAwardsArticle(campaign, [publicFirst]))?.title, campaign.awards_article_title);
  assert.equal(await getPublishedAwardsArticle(campaign, [publicSecond]), null);
  article.delete("published");
  await saveAwardsArticle(article, demoAdminId);
  assert.equal((await getCampaign()).awards_article_published_at, null);
  assert.equal(await getPublishedAwardsArticle(await getCampaign(), [publicFirst]), null);
  assert.equal((await getResults())[0].gold_amount, 100);
  for (const index of [0, 1]) {
    await saveResult(form({
      roundId: seededRound, award: "Câu chuyện hay nhất do BTC chọn", winner: `Người nhận mẫu ${index + 1}`,
      gold: 200, published: "on", verified: "on",
    }), demoAdminId);
  }
  assert.equal((await getResults()).reduce((total, result) => total + result.gold_amount, 0), 500);
  await assert.rejects(saveResult(award, demoAdminId), /vượt quỹ giải Khoảnh khắc/);
  award.set("roundId", schedule[1].id);
  await assert.rejects(saveResult(award, demoAdminId), /thuộc Đợt 1/);

  await recordEvent(seededRound, "view");
  await recordEvent(seededRound, "survey_click");
  const stat = (await getAnalytics()).find(item => item.id === seededRound);
  assert.equal(stat.views, "1");
  assert.equal(stat.survey_clicks, "1");
  assert.ok((await db.query("select id from foxeco.moderation_audit")).length >= 5);
});

test.after(async () => {
  await globalThis.foxecoDemo?.then(client => client.close());
});

const orderColumns = [
  "ma_giao_dich", "dich_vu", "trang_thai", "thoi_gian_theo_tin", "bat_dau_luc", "ket_thuc_luc", "hoan_thanh_luc",
  "nguoi_ho_tro_ma_nv", "nguoi_ho_tro_ten", "nguoi_tham_gia_ma_nv", "nguoi_tham_gia_ten",
  "gps_bd_lat", "gps_bd_lng", "gps_kt_lat", "gps_kt_lng", "gps_bd_cach_diem_di_m", "gps_kt_cach_diem_den_m",
];
const orderPeriod = { starts_at: new Date("2026-12-01T00:00:00+07:00"), ends_at: new Date("2026-12-04T00:00:00+07:00") };
const deliveryOrder = (override = {}) => ({
  ma_giao_dich: randomUUID(), dich_vu: "GIAO HANG", trang_thai: "COMPLETED",
  thoi_gian_theo_tin: '2026-11-30 -> 2026-12-02 ["anytime"]',
  bat_dau_luc: "2026-11-30 09:00:00", ket_thuc_luc: "2026-12-01 10:05:00.000001",
  hoan_thanh_luc: "2026-12-01 10:15:00.000001",
  nguoi_ho_tro_ma_nv: "00000101", nguoi_ho_tro_ten: "BÃ¹i Minh An",
  nguoi_tham_gia_ma_nv: "00000102", nguoi_tham_gia_ten: "Nguyễn Văn Bình",
  ...override,
});
const carpoolOrder = (override = {}) => deliveryOrder({
  dich_vu: "Đi chung xe", trang_thai: "THANKED", thoi_gian_theo_tin: "T2-T6 07:00",
  bat_dau_luc: "2026-12-02 07:00:00", ket_thuc_luc: "2026-12-02 07:20:00",
  hoan_thanh_luc: "2026-12-02 07:20:00", ...override,
});
const csvWithHeaders = (columns, rows) => "\uFEFF" + [
  columns,
  ...rows.map(row => columns.map(column => row[column] ?? "NULL")),
].map(row => row.map(cell => '"' + cell.replaceAll('"', '""') + '"').join(",")).join("\r\n");
const orderCsv = (...rows) => csvWithHeaders(orderColumns, rows);
const deliveryExport = (...rows) => csvWithHeaders([
  "interaction_id", "trang_thai", "tu_ngay", "den_ngay", "lay_hang_luc", "giao_hang_luc", "hoan_thanh_luc",
  "nguoi_mang_hang_ma_nv", "nguoi_mang_hang_ten", "nguoi_gui_ma_nv", "nguoi_gui_ten",
], rows);
const carpoolExport = (...rows) => csvWithHeaders([
  "request_id", "trang_thai", "bat_dau_luc", "ket_thuc_luc",
  "nguoi_cho_ma_nv", "nguoi_cho_ten", "nguoi_di_nho_ma_nv", "nguoi_di_nho_ten",
  "gps_bd_lat", "gps_bd_lng", "gps_kt_lat", "gps_kt_lng", "gps_bd_cach_diem_don_m", "gps_kt_cach_diem_den_m",
], rows);
const rawDelivery = {
  interaction_id: randomUUID(), trang_thai: "COMPLETED", tu_ngay: "2026-11-30", den_ngay: "2026-12-02",
  lay_hang_luc: "2026-11-30 09:00:00", giao_hang_luc: "2026-12-01 10:05:00",
  hoan_thanh_luc: "2026-12-01 10:15:00",
  nguoi_mang_hang_ma_nv: "00000101", nguoi_mang_hang_ten: "BÃ¹i Minh An",
  nguoi_gui_ma_nv: "00000102", nguoi_gui_ten: "Nguyễn Văn Bình",
};
const rawRide = {
  request_id: randomUUID(), trang_thai: "THANKED",
  bat_dau_luc: "2026-12-02 07:00:00", ket_thuc_luc: "2026-12-02 07:20:00",
  nguoi_cho_ma_nv: "00000103", nguoi_cho_ten: "Nguyễn Văn Cường",
  nguoi_di_nho_ma_nv: "00000101", nguoi_di_nho_ten: "Bùi Minh An",
  gps_bd_lat: "10.7", gps_bd_lng: "106.7", gps_kt_lat: "10.8", gps_kt_lng: "106.8",
  gps_bd_cach_diem_don_m: "500", gps_kt_cach_diem_den_m: "400",
};

test("Order CSV uses the round boundary, combines employee roles, and checks GPS only for ties", async () => {
  const { rankOrderCsv } = await import("../src/lib/order-ranking.ts");
  const delivery = deliveryOrder();
  const ride = carpoolOrder({
    nguoi_ho_tro_ma_nv: "00000103", nguoi_ho_tro_ten: "Nguyễn Văn Cường",
    nguoi_tham_gia_ma_nv: "00000101", nguoi_tham_gia_ten: "Bùi Minh An",
    gps_bd_lat: "10.7", gps_bd_lng: "106.7", gps_kt_lat: "10.8", gps_kt_lng: "106.8",
    gps_bd_cach_diem_di_m: "500", gps_kt_cach_diem_den_m: "400",
  });
  const review = rankOrderCsv(orderCsv(delivery, ride, { ...delivery, trang_thai: "DELIVERED" },
    deliveryOrder({hoan_thanh_luc: "2026-12-04 00:00:00"}),
    carpoolOrder({ket_thuc_luc: "2026-12-02 07:02:00"}),
    deliveryOrder({thoi_gian_theo_tin: '2026-12-02 -> 2026-12-02 ["anytime"]'}),
  ), orderPeriod);
  assert.deepEqual([review.delivery, review.carpool, review.duplicates, review.outside, review.invalidTime], [1, 1, 1, 1, 2]);
  assert.deepEqual(review.entries.map(({ rank, name, orders, gpsOrders }) => [rank, name, orders, gpsOrders]), [
    [1, "Bùi Minh An", 2, null], [2, "Nguyễn Văn Cường", 1, 1], [3, "Nguyễn Văn Bình", 1, 0],
  ]);
  assert.throws(() => rankOrderCsv(orderCsv(delivery, { ...delivery, nguoi_ho_tro_ten: "Tên khác" }), orderPeriod), /trùng/);
});

test("Separate order exports use service-specific columns and rank together", async () => {
  const { rankOrderCsv } = await import("../src/lib/order-ranking.ts");
  const exports = {
    delivery: deliveryExport(rawDelivery),
    carpool: carpoolExport(rawRide, { ...rawRide, trang_thai: "ARRIVED" },
      { ...rawRide, request_id: randomUUID(), ket_thuc_luc: "2026-12-02 07:02:00" }),
  };
  const review = rankOrderCsv(exports, orderPeriod);
  assert.deepEqual(review.sourceTotals, { delivery: 1, carpool: 3 });
  assert.deepEqual([review.delivery, review.carpool, review.duplicates, review.invalidTime], [1, 1, 1, 1]);
  assert.deepEqual(review.entries.map(({ rank, name, delivery, carpool, gpsOrders }) => [rank, name, delivery, carpool, gpsOrders]), [
    [1, "Bùi Minh An", 1, 1, null], [2, "Nguyễn Văn Cường", 0, 1, 1], [3, "Nguyễn Văn Bình", 1, 0, 0],
  ]);
  assert.throws(() => rankOrderCsv({ delivery: exports.carpool, carpool: exports.delivery }, orderPeriod),
    /Tệp Giao hàng thiếu cột interaction_id/);
  const emptyDelivery = rankOrderCsv({ delivery: deliveryExport(), carpool: exports.carpool }, orderPeriod);
  assert.deepEqual(emptyDelivery.sourceTotals, { delivery: 0, carpool: 3 });
});

test("Carpool counts at least five minutes and an end before 23:59 of the start day", async () => {
  const { rankOrderCsv } = await import("../src/lib/order-ranking.ts");
  const rides = [
    ["2026-12-02 17:32:00", "2026-12-02 22:48:00"],
    ["2026-12-02 23:53:59.999999", "2026-12-02 23:58:59.999999"],
    ["2026-12-02 23:54:00", "2026-12-02 23:59:00"],
    ["2026-12-02 23:52:00", "2026-12-03 00:02:00"],
    ["2026-12-02 10:00:00", "2026-12-02 10:04:59.999999"],
  ].map(([start, end]) => carpoolOrder({
    bat_dau_luc: start, ket_thuc_luc: end, hoan_thanh_luc: end, thoi_gian_theo_tin: "NULL",
  }));
  const review = rankOrderCsv(orderCsv(...rides), orderPeriod);
  assert.deepEqual([review.carpool, review.invalidTime], [2, 3]);
  assert.deepEqual(review.entries.map(entry => entry.carpool), [2, 2]);
});

test("Order CSV publication uses the exact reviewed draft, hides private fields and invalidates a changed round", async () => {
  const { getOrderTopReview, getPublishedOrderTop, importOrderTop, publishOrderTop, withdrawOrderTop } =
    await import("../src/lib/order-top.ts");
  const [original] = await db.query("select starts_at,ends_at from foxeco.rounds where id=$1", [seededRound]);
  const delivery = deliveryOrder();
  const upload = (...rows) => importOrderTop({ combined: new File([orderCsv(...rows)], "export.txt") }, demoAdminId);
  const publish = draft => publishOrderTop(draft.draft_id, demoAdminId);
  try {
    await db.query("update foxeco.rounds set starts_at=$2,ends_at=$3 where id=$1",
      [seededRound, orderPeriod.starts_at, orderPeriod.ends_at]);
    await upload(delivery);
    const draft = await getOrderTopReview(seededRound);
    assert.equal(await getPublishedOrderTop(), null);
    const deliveryFile = new File([deliveryExport(rawDelivery)], "Giaohang.txt");
    const carpool = new File([carpoolExport(rawRide)], "Dichungxe.txt");
    const multipart = new FormData();
    multipart.set("delivery_csv", new Blob([], { type: "application/octet-stream" }));
    const parsed = await new Request("http://localhost/admin", { method: "POST", body: multipart }).formData();
    const unselected = parsed.get("delivery_csv");
    assert.ok(unselected instanceof File && unselected.name && unselected.size === 0);
    await assert.rejects(importOrderTop({ delivery: null, carpool: unselected }, demoAdminId), /Chọn ít nhất một tệp/);
    assert.equal((await getOrderTopReview(seededRound)).draft_id, draft.draft_id);
    await importOrderTop({ delivery: deliveryFile, carpool: null }, demoAdminId);
    const deliveryOnly = await getOrderTopReview(seededRound);
    assert.deepEqual(deliveryOnly.draft.sourceTotals, { delivery: 1, carpool: null });
    assert.deepEqual([deliveryOnly.draft.delivery, deliveryOnly.draft.carpool], [1, 0]);
    await importOrderTop({ delivery: unselected, carpool }, demoAdminId);
    await assert.rejects(publish(draft), /bản nháp mới/);
    const current = await getOrderTopReview(seededRound);
    assert.deepEqual(current.draft.sourceTotals, { delivery: null, carpool: 1 });
    await publish(current);
    const firstPublication = await getOrderTopReview(seededRound);
    const firstTop = await getPublishedOrderTop();
    assert.deepEqual(firstTop.entries.map(entry => entry.rank), [1, 1]);
    assert.deepEqual(firstTop.entries[0], {
      rank: 1, name: "Bùi Minh An", orders: 1, delivery: 0, carpool: 1,
    });
    await publish(current);
    assert.equal((await getOrderTopReview(seededRound)).publication_id, firstPublication.publication_id);

    await upload(deliveryOrder({hoan_thanh_luc: "2026-12-04 00:00:00"}));
    await assert.rejects(publish(await getOrderTopReview(seededRound)), /chưa có giao dịch/);
    assert.deepEqual((await getPublishedOrderTop()).entries, firstTop.entries);

    await upload(delivery);
    const revised = await getOrderTopReview(seededRound);
    await publish(revised);
    await assert.rejects(withdrawOrderTop(firstPublication.publication_id, demoAdminId), /đã thay đổi/);
    const replacement = await getOrderTopReview(seededRound);
    await withdrawOrderTop(replacement.publication_id, demoAdminId);
    assert.equal(await getPublishedOrderTop(), null);
    await publish(revised);

    await upload(...Array.from({ length: 6 }, (_, index) => deliveryOrder({
      nguoi_ho_tro_ma_nv: String(200 + index * 2),
      nguoi_tham_gia_ma_nv: String(201 + index * 2),
      hoan_thanh_luc: `2026-12-01 10:15:0${index}`,
    })));
    const fullDraft = await getOrderTopReview(seededRound);
    await publish(fullDraft);
    const fullTop = await getPublishedOrderTop();
    assert.equal(fullTop.entries.length, 12);

    // A publication from before the removal of the ten-person limit can be approved again.
    await db.query("update foxeco.round_order_top set entries=$2::jsonb where round_id=$1",
      [seededRound, JSON.stringify(fullTop.entries.slice(0, 10))]);
    assert.equal((await getOrderTopReview(seededRound)).published_count, 10);
    await publish(fullDraft);
    assert.deepEqual((await getPublishedOrderTop()).entries, fullTop.entries);

    await db.query("update foxeco.rounds set ends_at=ends_at+interval '1 hour' where id=$1", [seededRound]);
    assert.equal(await getPublishedOrderTop(), null);
    await assert.rejects(publish(fullDraft), /Lịch Đợt 1 đã đổi/);
  } finally {
    await db.query("delete from foxeco.round_order_top where round_id=$1", [seededRound]);
    await db.query("update foxeco.rounds set starts_at=$2,ends_at=$3 where id=$1",
      [seededRound, original.starts_at, original.ends_at]);
  }
});

test("Lucky Draw persists one distinct winner per race and protects against stale tabs", async () => {
  const { getLuckyDraw, pickLuckyWinner, saveLuckyDraw } = await import("../src/lib/lucky-draw.ts");
  const other = randomUUID();
  const revision = draw => ({ id: draw.id, turn: draw.winners.length });
  assert.equal(await getLuckyDraw(demoAdminId), null);
  await assert.rejects(saveLuckyDraw(demoAdminId, "An\n AN ", null), /bị trùng/);
  await assert.rejects(saveLuckyDraw(demoAdminId, '"NgocDN3@fpt.com"\nNGOCDN3', null), /bị trùng/);
  await assert.rejects(saveLuckyDraw(demoAdminId, '"@FPT.COM"', null), /dòng 1/);
  const start = await saveLuckyDraw(demoAdminId, '"An@fpt.com"\r\n\r\n“ Bình@FPT.COM ”\n"Chau@example.test"', null);
  assert.deepEqual(start.names, ["An", "Bình", "Chau@example.test"]);
  assert.deepEqual(await getLuckyDraw(demoAdminId), start);
  assert.equal(await getLuckyDraw(other), null);
  await assert.rejects(pickLuckyWinner(other, revision(start)), /đã thay đổi/);
  await assert.rejects(pickLuckyWinner(demoAdminId, { id: start.id, turn: 1 }), /đã thay đổi/);

  const [first, retry] = await Promise.all([
    pickLuckyWinner(demoAdminId, revision(start)), pickLuckyWinner(demoAdminId, revision(start)),
  ]);
  assert.deepEqual(first, retry);
  assert.equal(first.winners.length, 1);
  await assert.rejects(saveLuckyDraw(demoAdminId, "Danh sách mới", revision(start)), /đã thay đổi/);
  const second = await pickLuckyWinner(demoAdminId, revision(first));
  const third = await pickLuckyWinner(demoAdminId, revision(second));
  assert.deepEqual(third.winners.toSorted(), [0, 1, 2]);
  await assert.rejects(pickLuckyWinner(demoAdminId, revision(third)), /đã quay hết/);
  assert.deepEqual(await getLuckyDraw(demoAdminId), third);

  const reset = await saveLuckyDraw(demoAdminId, "Hà", revision(third));
  assert.deepEqual(reset.winners, []);
  await assert.rejects(pickLuckyWinner(demoAdminId, revision(third)), /đã thay đổi/);
  assert.deepEqual((await pickLuckyWinner(demoAdminId, revision(reset))).winners, [0]);
});

test("The Lucky Draw track animates a full field and only the chosen winner finishes the lap", async () => {
  const { lapProgress, raceGrid } = await import("../src/lib/lucky-race.ts");
  const participants = Array.from({ length: 1000 }, (_, index) => ({ name: `Tay đua ${index + 1}`, index }));
  const chosen = 987;
  const grid = raceGrid(participants, chosen);

  assert.deepEqual(raceGrid([]), []);
  assert.equal(grid.length, participants.length);
  assert.equal(new Set(grid.map(car => car.index)).size, participants.length);
  for (const car of grid) {
    assert.ok(car.lane >= -1 && car.lane <= 1);
    assert.ok(lapProgress(car, 0) < 0);
    assert.ok(lapProgress(car, .99) < 1);
    assert.ok(car.pace.every((value, index) => index === 0 || value > car.pace[index - 1]));
    const sprintStart = lapProgress(car, .85) - lapProgress(car, .80);
    const sprintEnd = lapProgress(car, 1) - lapProgress(car, .95);
    assert.ok(sprintEnd > sprintStart);
  }
  assert.deepEqual(grid.filter(car => lapProgress(car, 1) === 1).map(car => car.index), [chosen]);
});

test("Lucky Draw shuffles all seven vehicle styles independently of the selected winner", async () => {
  const { lapProgress, raceGrid, raceVehicles } = await import("../src/lib/lucky-race.ts");
  const kinds = Array.from(raceVehicles.keys());
  assert.equal(kinds.length, 7);
  const entrants = Array.from({ length: kinds.length * 2 + 3 }, (_, index) => ({ name: "Tay đua " + index, index }));
  const grid = raceGrid(entrants, 2, () => .05);
  const vehicles = grid.map(car => car.vehicle);
  assert.deepEqual(vehicles.slice(0, kinds.length).toSorted((a, b) => a - b), kinds);
  assert.deepEqual(vehicles.slice(kinds.length, kinds.length * 2).toSorted((a, b) => a - b), kinds);
  assert.equal(new Set(vehicles.slice(kinds.length * 2)).size, 3);
  assert.notDeepEqual(raceGrid(entrants, 2, () => .95).map(car => car.vehicle), vehicles);

  const otherWinner = raceGrid(entrants, 8, () => .05);
  assert.deepEqual(otherWinner.map(car => car.vehicle), vehicles);
  assert.deepEqual(otherWinner.filter(car => lapProgress(car, 1) === 1).map(car => car.index), [8]);
});

test("Lucky Draw shuffles starting positions and keeps early standings independent of the winner", async () => {
  const { lapProgress, raceGrid } = await import("../src/lib/lucky-race.ts");
  const entrants = Array.from({ length: 70 }, (_, index) => ({ name: "Tay đua " + index, index }));
  const first = raceGrid(entrants, 2, () => .05);
  const second = raceGrid(entrants, 29, () => .05);
  const newRound = raceGrid(entrants, 2, () => .95);
  const seats = cars => cars.map(car => [car.lane, lapProgress(car, 0)]);
  assert.equal(new Set(seats(first).map(String)).size, entrants.length);
  assert.equal(new Set(seats(first).map(([, row]) => row)).size, 6);
  assert.notDeepEqual(seats(first), seats(newRound));
  assert.deepEqual(seats(first), seats(second));
  for (const fraction of [0, .2, .4, .5, .6]) {
    assert.deepEqual(first.map(car => lapProgress(car, fraction)), second.map(car => lapProgress(car, fraction)));
  }
  assert.deepEqual(first.filter(car => lapProgress(car, 1) === 1).map(car => car.index), [2]);
  assert.deepEqual(second.filter(car => lapProgress(car, 1) === 1).map(car => car.index), [29]);
  const back = first.reduce((last, car) => car.pace[0] < last.pace[0] ? car : last);
  const backWins = raceGrid(entrants, back.index, () => .05);
  assert.deepEqual(seats(backWins), seats(first));
  assert.deepEqual(backWins.filter(car => lapProgress(car, 1) === 1).map(car => car.index), [back.index]);
});

test("Lucky Draw accepts a custom whole-second duration and formats the race clock", async () => {
  const { luckyRaceTiming, raceDuration, raceClock } = await import("../src/lib/lucky-race.ts");
  assert.equal(raceDuration(String(luckyRaceTiming.defaultSeconds)), 30_000);
  assert.equal(raceDuration("5"), 5_000);
  assert.equal(raceDuration("300"), 300_000);
  for (const invalid of ["", "4", "301", "7.5", "1e2"]) assert.equal(raceDuration(invalid), null);
  assert.equal(raceClock(0), "00:00");
  assert.equal(raceClock(65), "01:05");
  assert.equal(raceClock(300), "05:00");
});

test("Lucky Draw varies the final sprint and keeps the selected winner at the finish", async () => {
  const { lapProgress, raceGrid, sprintEffort } = await import("../src/lib/lucky-race.ts");
  const racers = Array.from({ length: 70 }, (_, index) => ({ name: "Tay đua " + index, index }));
  const lateLeaders = [];
  for (let run = 1; run <= 16; run++) {
    let seed = run;
    const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
    const winner = run * 3;
    const cars = raceGrid(racers, winner, random);
    const sprinting = cars.filter(car => car.sprint);
    assert.equal(sprinting.length, 4);
    assert.equal(sprinting.some(car => car.index === winner), true);
    assert.ok(sprinting.some(car => car.sprint.early && car.sprint.start < .892));
    for (const car of sprinting) {
      assert.equal(lapProgress(car, .85), lapProgress({ ...car, sprint: undefined }, .85));
      const frames = Array.from({ length: 81 }, (_, step) => .88 + step * .12 / 80);
      const progress = frames.map(at => lapProgress(car, at));
      assert.ok(progress.every((at, step) => step === 0 || at > progress[step - 1]));
      assert.ok(progress.every((at, step) => step === 0 || at - progress[step - 1] < 1.9 * (frames[step] - frames[step - 1])),
        "The sprint stays below the abrupt speed spike near the gate");
      assert.ok(frames.some(at => sprintEffort(car, at) > .25));
      assert.ok(sprintEffort(car, .9999) < .01);
    }
    const contenders = cars.filter(car => car.index !== winner);
    const runnerUp = Math.max(...contenders.map(car => lapProgress(car, 1)));
    assert.ok(runnerUp >= .966 && runnerUp <= .975, "The winner has a visible lead at the gate");
    assert.deepEqual(cars.filter(car => lapProgress(car, 1) === 1).map(car => car.index), [winner]);
    const front = cars.reduce((best, car) => lapProgress(car, .95) > lapProgress(best, .95) ? car : best);
    lateLeaders.push(front.index === winner);
  }
  assert.ok(lateLeaders.some(leading => !leading), "Some winners overtake on the final straight");
  assert.ok(lateLeaders.some(Boolean), "The lead changes between different races");
});

test("The Lucky Draw circuit keeps lap distance even through turns and scales all lanes with the artwork", async () => {
  const { trackAt, trackRamps } = await import("../src/app/admin/lucky-race-course.ts");
  const artwork = { width: 950, height: 535 };
  const fullscreen = { width: 1888, height: 854 };
  assert.deepEqual(trackAt(artwork, 1, 0), trackAt(artwork, 0, 0));
  const steps = [];
  let previous = trackAt(artwork, 0, 0);
  for (let step = 1; step <= 360; step++) {
    const progress = step / 360;
    const next = trackAt(artwork, progress, 0);
    steps.push(Math.hypot(next.x - previous.x, next.y - previous.y));
    previous = next;
    for (const lane of [-1, 1]) {
      const normal = trackAt(artwork, progress, lane);
      const wide = trackAt(fullscreen, progress, lane);
      assert.ok(Math.abs(normal.x / artwork.width - wide.x / fullscreen.width) < 1e-9);
      assert.ok(Math.abs(normal.y / artwork.height - wide.y / fullscreen.height) < 1e-9);
    }
  }
  assert.ok(Math.max(...steps) / Math.min(...steps) < 1.03);

  const finishStartStep = 335;
  const finishStart = trackAt(artwork, finishStartStep / steps.length, 0);
  const distanceToGate = Math.hypot(previous.x - finishStart.x, previous.y - finishStart.y);
  const sprintDistance = steps.slice(finishStartStep).reduce((total, step) => total + step, 0);
  assert.ok(distanceToGate >= sprintDistance * .98, "The last stretch of the lap stays nearly straight");
  const finalRamp = trackAt(artwork, trackRamps.at(-1), 0);
  assert.ok(previous.x - finalRamp.x > artwork.width * .45, "The last ramp leaves a long run to the finish");
});

test("Awards articles format both the saved announcement style and editor markup", async () => {
  const { formatAwardsArticle } = await import("../src/lib/awards-article-format.ts");
  const blocks = formatAwardsArticle([
    "Mở đầu.\r\nDòng tiếp theo.", "🏆 VINH DANH TOP 5", "🥇 Nguyễn Văn An – 6 lượt", "🥈 TRẦN VĂN BÌNH – 5 lượt",
    "## Cập nhật Lucky Draw", "🍀 1. Người nhận mẫu – 100 Gold", "- Cảm ơn đã tham gia.",
  ].join("\r\n\r\n"));
  assert.deepEqual(blocks.map(block => block.kind), ["paragraph", "heading", "ranked", "heading", "ranked", "bullets"]);
  assert.equal(blocks[0].text, "Mở đầu.\nDòng tiếp theo.");
  assert.equal(blocks[2].items[0].marker, "🥇");
  assert.equal(blocks[2].items[1].amount, "5 lượt");
  assert.equal(blocks[3].text, "Cập nhật Lucky Draw");
  assert.deepEqual(blocks[4].items[0], { text: "Người nhận mẫu", marker: "🍀", rank: 1, amount: "100 Gold" });
});

test("Lucky Draw cars rise and land at all three ramps before the finish", async () => {
  const { cityCrosswalks, trackRamps } = await import("../src/app/admin/lucky-race-course.ts");
  const { planRampFalls, rampMotion } = await import("../src/app/admin/lucky-race-ramps.ts");
  assert.equal(trackRamps.length, 3);
  assert.equal(rampMotion(0), null);
  assert.equal(rampMotion(1), null);
  assert.ok(cityCrosswalks.every(crossing => !rampMotion(crossing)));
  const racers = Array.from({ length: 70 }, (_, index) => ({ index }));
  let roll = 47;
  const falls = planRampFalls(racers, () => (roll = roll * 29 % 89) / 89);
  assert.equal(planRampFalls(racers.slice(0, 1)).size, 0);

  for (const ramp of trackRamps) {
    assert.equal(rampMotion(ramp - .024), null);
    const climb = rampMotion(ramp - .008);
    const takeoff = rampMotion(ramp);
    const peak = rampMotion(ramp + .016);
    const landing = rampMotion(ramp + .036);
    assert.ok(climb.lift > 0 && !climb.airborne);
    assert.ok(takeoff.airborne && takeoff.pitch < 0);
    assert.ok(peak.airborne && peak.lift > takeoff.lift);
    assert.ok(!landing.airborne && landing.lift === 0 && landing.dust > 0);
    assert.equal(rampMotion(ramp + .05), null);
    const scheduled = [...falls.values()].flat().filter(at => rampMotion(at + .0001)?.ramp === ramp);
    assert.equal(scheduled.length, 6);
    assert.ok(scheduled.every(at => !rampMotion(at + .0001)?.airborne));
  }
});

test("Lucky Draw camera stays with the front pack and keeps the crop inside the map", async () => {
  const { aimRaceCamera, cameraFrame, cameraPoint, followCamera, paintCameraMap, wholeCamera } =
    await import("../src/app/admin/lucky-race-camera.ts");
  for (const scene of [{ width: 360, height: 203 }, { width: 1460, height: 821 }, { width: 1900, height: 835 }]) {
    const lead = { x: scene.width * .84, y: scene.height * .34 };
    const rival = { x: scene.width * .88, y: scene.height * .43 };
    const distantRacer = { x: scene.width * .12, y: scene.height * .76 };
    assert.deepEqual(aimRaceCamera(scene, []), wholeCamera(scene));
    const focus = aimRaceCamera(scene, [lead, rival]);
    assert.deepEqual(aimRaceCamera(scene, [lead, rival, distantRacer]), focus);
    assert.equal(aimRaceCamera(scene, [distantRacer, rival]).x, distantRacer.x);
    let camera = wholeCamera(scene);
    for (let i = 0; i < 60; i++) {
      camera = followCamera(scene, camera, focus, 17);
      const frame = cameraFrame(scene, camera);
      assert.ok(frame.left >= 0 && frame.top >= 0);
      assert.ok(frame.left + scene.width / frame.zoom <= scene.width + .001);
      assert.ok(frame.top + scene.height / frame.zoom <= scene.height + .001);
    }
    const frame = cameraFrame(scene, camera);
    assert.ok(frame.zoom > 2);
    for (const subject of [lead, rival]) {
      const point = cameraPoint(subject, frame);
      assert.ok(point.x > 0 && point.x < scene.width);
      assert.ok(point.y > 0 && point.y < scene.height);
    }
    for (let i = 0; i < 70; i++) camera = followCamera(scene, camera, wholeCamera(scene), 17);
    assert.deepEqual(cameraFrame(scene, camera), { left: 0, top: 0, zoom: 1 });
  }
  const markers = [];
  const map = { canvas: { width: 320, height: 180 }, clearRect() {}, strokeRect() {},
    fillRect: (x, y, width, height) => markers.push({ x, y, width, height }) };
  const pack = Array.from({ length: 70 }, (_, index) => ({ car: { index }, point: { x: index * 10, y: 175 } }));
  paintCameraMap(map, { width: 1200, height: 650 }, pack, { left: 0, top: 0, zoom: 2 }, [0, 1], ["#fff"]);
  assert.equal(markers.filter(marker => marker.width === 2.8).length, 70);
});

test("Lucky Draw makes room for all 70 name labels even when the racers cluster", async () => {
  const { paintDriverLabels, placeDriverLabels } = await import("../src/app/admin/lucky-race-labels.ts");
  const intersects = (left, right) => left.x < right.x + right.width && left.x + left.width > right.x
    && left.y < right.y + right.height && left.y + left.height > right.y;
  for (const scene of [{ width: 280, height: 190 }, { width: 360, height: 203 }, { width: 1440, height: 810 }]) {
    const pack = Array.from({ length: 70 }, (_, index) => ({
      car: { index, name: "T" + (index + 1) },
      point: { x: scene.width * .7, y: scene.height * .75 },
    }));
    const reserved = [{ x: scene.width / 2 - 55, y: 4, width: 110, height: 55 },
      { x: 5, y: scene.height - 70, width: 110, height: 65 }];
    const priority = [18, 26, 40];
    const measure = (text, maxWidth) => ({ text, width: Math.min(maxWidth, text.length * 6 + 13) });
    const labels = placeDriverLabels(scene, pack, 23, priority, reserved, scene.width < 460 ? 14 : 17, measure);
    assert.deepEqual(labels.slice(0, 3).map(label => label.driver.car.index), priority);
    assert.equal(labels.length, 70);
    for (const [index, { area }] of labels.entries()) {
      assert.ok(area.x >= 0 && area.x + area.width <= scene.width);
      assert.ok(area.y >= 0 && area.y + area.height <= scene.height);
      assert.ok(!labels.slice(0, index).some(label => intersects(area, label.area)));
      assert.ok(!reserved.some(overlay => intersects(area, overlay)));
    }

    const drawn = [];
    const ctx = new Proxy({ measureText: text => ({ width: text.length * 6 }),
      fillText: name => drawn.push(name) }, { get: (state, key) => state[key] ?? (() => {}) });
    paintDriverLabels(ctx, scene, pack, 23, priority, new Map(), ["#ffd087"], reserved);
    assert.deepEqual(new Set(drawn), new Set(pack.map(driver => driver.car.name)));
  }
});

test("Lucky Draw labels follow the car immediately and ease into a new slot", async () => {
  const { followDriverLabel } = await import("../src/app/admin/lucky-race-labels.ts");
  const scene = { width: 800, height: 450 };
  const offsets = new Map();
  const placement = (x, y, slotX, slotY) => ({
    driver: { car: { index: 4, name: "An" }, point: { x, y } },
    area: { x: slotX, y: slotY, width: 36, height: 17 },
  });
  const paint = (label, now) => followDriverLabel(scene, label, { now, frameMs: 17, offsets }, []);
  assert.deepEqual(paint(placement(100, 150, 82, 112), 0), { x: 82, y: 112, width: 36, height: 17 });
  assert.deepEqual(paint(placement(108, 155, 90, 117), 17), { x: 90, y: 117, width: 36, height: 17 });
  const newSlot = placement(108, 155, 146, 84);
  const change = paint(newSlot, 34);
  assert.ok(change.x > 90 && change.x < 105 && change.y < 117 && change.y > 108);
  for (let frame = 3; frame <= 45; frame++) paint(newSlot, frame * 17);
  const settled = paint(newSlot, 46 * 17);
  assert.ok(Math.abs(settled.x - 146) < .1 && Math.abs(settled.y - 84) < .1);
  const distant = paint(placement(108, 155, 400, 84), 47 * 17);
  assert.ok(distant.x > settled.x && distant.x - settled.x <= 8.2);
  assert.deepEqual(paint(placement(320, 200, 302, 162), 1300), { x: 302, y: 162, width: 36, height: 17 });
});

test("Lucky Draw holds the grid on red and yellow and starts the full race when the light turns green", async () => {
  const { raceFrameTime, raceGrid, raceLaunch, raceProgress } = await import("../src/lib/lucky-race.ts");
  const entrants = Array.from({ length: 70 }, (_, index) => ({ name: "Tay đua " + index, index }));
  const cars = raceGrid(entrants, 29, () => .5);
  const duration = 5000;
  const positionAt = offset => cars.map(car =>
    raceProgress(car, raceFrameTime(offset).elapsed, duration, undefined, car.index === 29));
  assert.deepEqual(raceFrameTime(-raceLaunch.readyMs), { light: "red", elapsed: 0 });
  assert.deepEqual(raceFrameTime(-raceLaunch.yellowMs), { light: "yellow", elapsed: 0 });
  assert.deepEqual(raceFrameTime(0), { light: "green", elapsed: 0 });
  assert.equal(raceFrameTime(raceLaunch.greenMs - 1).light, "green");
  assert.deepEqual(raceFrameTime(raceLaunch.greenMs), { light: null, elapsed: raceLaunch.greenMs });
  assert.deepEqual(positionAt(-raceLaunch.readyMs), positionAt(-1));
  const grid = positionAt(0);
  assert.ok(positionAt(250).every((progress, index) => progress > grid[index]));
  assert.deepEqual(positionAt(duration).flatMap((progress, index) => progress === 1 ? [index] : []), [29]);
});

test("Lucky Draw varies stunt timing, type and racers while leaving time to sprint", async () => {
  const { isRaceProjectile, raceGrid, raceTrickPair, raceTrickSchedule } = await import("../src/lib/lucky-race.ts");
  const racers = Array.from({ length: 24 }, (_, index) => ({ name: `Tay đua ${index + 1}`, index }));
  const grid = raceGrid(racers, 4);
  assert.deepEqual(raceTrickSchedule(5000, 1), []);
  assert.equal(raceTrickPair(grid.slice(0, 1), .3, "bump"), null);

  for (const duration of [5000, 30_000, 300_000]) {
    const early = raceTrickSchedule(duration, grid.length, () => .05);
    const cues = raceTrickSchedule(duration, grid.length, () => .96);
    assert.notDeepEqual(cues.map(cue => cue.start), early.map(cue => cue.start));
    assert.notDeepEqual(cues.map(cue => cue.kind), early.map(cue => cue.kind));
    assert.ok(cues.some(cue => cue.kind === "bump"));
    assert.ok(cues.some(cue => isRaceProjectile(cue.kind)));
    if (duration >= 30_000) {
      assert.deepEqual(new Set(cues.map(cue => cue.kind)),
        new Set(["bump", "kick", "gift", "helmet", "sandal", "pinecone", "water"]));
    }
    let previousEnd = 0;
    for (const cue of cues) {
      assert.ok(cue.start > previousEnd);
      assert.ok(cue.length > 0 && cue.start + cue.length <= duration - Math.min(6000, duration * .14));
      previousEnd = cue.start + cue.length;
      const { actor, target } = raceTrickPair(grid, cue.start / duration, cue.kind);
      assert.notEqual(actor.index, target.index);
    }
  }

  const pack = racers.map((car, index) => ({ ...car, lane: 0, pace: [index * .004, .5 + index * .004] }));
  const firstPair = raceTrickPair(pack, .5, "bump", () => 0);
  const differentPair = raceTrickPair(pack, .5, "bump", () => .99);
  assert.notEqual(firstPair.actor.index, differentPair.actor.index);
});

test("A Lucky Draw hit tips the car over and lets it recover before the next stunt", async () => {
  const { trickContact, trickPose } = await import("../src/lib/lucky-race.ts");
  for (const kind of ["kick", "bump", "gift", "helmet", "sandal", "pinecone", "water"]) {
    const contact = trickContact(kind);
    assert.equal(trickPose(kind, contact).fall, 0);
    assert.equal(trickPose(kind, contact + (1 - contact) * .35).fall, 1);
    assert.ok(trickPose(kind, contact + (1 - contact) * .73).fall < .6);
    assert.deepEqual(trickPose(kind, 1), { fall: 0, recovery: 1, lunge: 0 });
  }
});

test("City crossings line up with racers, who avoid pedestrians and recover after an animal runs out", async () => {
  const { cityCrosswalks } = await import("../src/app/admin/lucky-race-course.ts");
  const { crossingLane, crossingSteer, isCrossingCrash, lapProgress, raceCrossings, raceGrid, raceHitMotion, trickContact } =
    await import("../src/lib/lucky-race.ts");
  assert.deepEqual(raceCrossings([], cityCrosswalks, 5000), []);
  for (const racers of [1, 32, 1000]) {
    const grid = raceGrid(Array.from({ length: racers }, (_, index) => ({ name: "Tay đua " + index, index })), 0);
    for (const duration of [5000, 30_000, 300_000]) {
      for (const seed of [.05, .95]) {
        const cues = raceCrossings(grid, cityCrosswalks, duration, () => seed);
        assert.deepEqual(new Set(cues.map(cue => cue.kind)), new Set(["pedestrian", "animal"]));
        let lastEnd = 0;
        for (const cue of cues) {
          assert.ok(cue.start > lastEnd && cue.start + cue.length < duration);
          lastEnd = cue.start + cue.length;
          const phase = trickContact(cue.kind);
          const progress = lapProgress(cue.target, (cue.start + cue.length * phase) / duration);
          assert.ok(Math.abs(progress - cue.progress) < .00001);
          const lane = crossingLane(cue, phase);
          const steered = crossingSteer(cue, cue.target, cue.progress, phase);
          if (!isCrossingCrash(cue)) assert.ok(Math.abs(lane - steered) >= .86);
          else assert.equal(steered, lane);
          assert.equal(crossingSteer(cue, cue.target, cue.progress, 1), cue.target.lane);
          assert.ok(Math.abs(crossingLane(cue, 1) + cue.side * 1.68) < 1e-9);
        }
      }
    }
  }
  assert.ok(raceHitMotion("animal", .84).rotation > Math.PI);
  assert.equal(raceHitMotion("animal", 1).fall, 0);
  assert.ok(raceHitMotion("sandal", 1).rotation > Math.PI);
  assert.ok(raceHitMotion("water", .68).slide > 0);
  assert.ok(raceHitMotion("helmet", .58).lift < 0);
});

test("A hit costs track position through the tumble and recovery without changing the finish winner", async () => {
  const { raceProgress, raceSlowdown } = await import("../src/lib/lucky-race.ts");
  const duration = 30_000;
  const winner = { index: 0, name: "An", lane: 0, pace: [-.001, 1] };
  const chasing = { index: 1, name: "Bình", lane: .6, pace: [-.012, .99] };
  const hit = raceSlowdown("sandal", 8000, 2000);
  const position = at => raceProgress(winner, at, duration, [hit], true);
  const rival = at => raceProgress(chasing, at, duration);

  assert.equal(position(hit.start), raceProgress(winner, hit.start, duration));
  assert.ok(position(hit.start) > rival(hit.start));
  assert.ok(position(9700) < rival(9700));
  assert.ok(position(10_450) < rival(10_450));
  assert.ok(position(9700) - position(9500) < (rival(9700) - rival(9500)) * .05);
  assert.ok(position(10_800) - position(10_600) > position(9700) - position(9500));

  const second = raceSlowdown("sandal", 12_000, 2000);
  const twice = at => raceProgress(winner, at, duration, [hit, second], true);
  const duringSecond = second.start + 300;
  assert.ok(twice(duringSecond + 150) - twice(duringSecond) < .0002);

  const late = raceSlowdown("animal", 3200, 1150);
  for (let at = 3250; at < 5000; at += 25) {
    const position = raceProgress(winner, at, 5000, [late], true);
    const next = raceProgress(winner, at + 25, 5000, [late], true);
    assert.ok(next >= position && next - position < .008);
    assert.ok(position < 1);
  }
  assert.equal(raceProgress(winner, 5000, 5000, [late], true), 1);
  assert.ok(raceProgress(chasing, 5000, 5000, [late]) < 1);
});

test("City scenes vary their characters and timing between races, and collisions follow slowed racers", async () => {
  const { cityCrosswalks } = await import("../src/app/admin/lucky-race-course.ts");
  const { alignRaceCrossing, isCrossingCrash, raceCrossings, raceProgress, raceSlowdown, trickContact } =
    await import("../src/lib/lucky-race.ts");
  const racer = { index: 0, name: "An", lane: .2, pace: [-.05, 1] };
  const duration = 30_000;
  const first = raceCrossings([racer], cityCrosswalks, duration, () => .05);
  const different = raceCrossings([racer], cityCrosswalks, duration, () => .95);
  const next = raceCrossings([racer], cityCrosswalks, duration, () => .05, first);
  assert.notDeepEqual(first.map(cue => [cue.start, cue.character]), different.map(cue => [cue.start, cue.character]));
  assert.ok(next.slice(0, 2).every(cue => !first.some(earlier => earlier.character === cue.character)));
  const collision = first.find(isCrossingCrash);
  assert.ok(collision);
  const hit = raceSlowdown("sandal", collision.start - 1300, 1600);
  const progress = (car, at) => raceProgress(car, at, duration, [hit], true);
  const crossing = alignRaceCrossing(collision, [racer], duration, progress);
  assert.notEqual(crossing.progress, collision.progress);
  assert.equal(crossing.progress, progress(racer, crossing.start + crossing.length * trickContact(crossing.kind)));
});
