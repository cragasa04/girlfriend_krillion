import test from "node:test";
import assert from "node:assert/strict";
import { PROMPTS } from "../public/prompts.mjs";
import { createApi } from "../public/local-api.mjs";
import { SITE } from "../src/config.mjs";
import { documents, aiLinks } from "../src/docs.mjs";
import { etDate, resetAt, PREVIEW_MS } from "../public/rules.mjs";
import { homePage } from "../src/html.mjs";

test("New York reset follows DST rather than device midnight", () => {
  assert.equal(etDate(Date.parse("2026-10-17T03:59:59Z")), "2026-10-16");
  assert.equal(etDate(Date.parse("2026-10-17T04:00:00Z")), "2026-10-17");
  assert.equal(
    new Date(resetAt("2026-10-17")).toISOString(),
    "2026-10-18T04:00:00.000Z",
  );
  assert.equal(
    new Date(resetAt("2026-12-17")).toISOString(),
    "2026-12-18T05:00:00.000Z",
  );
});
test("the seven prompts are fixed and in order", async () => {
  const expected = [
    "Name a word containing all five vowels exactly once",
    "Name an animal scientifically classified as a monotreme",
    "Name a mammal native to Madagascar",
    "Name a capital city that shares its first and last letter",
    "Name a Shakespearean play in which nobody dies",
    "Name something you would bring on a first date",
    "Can I be your girlfriend?",
  ];
  assert.deepEqual(
    PROMPTS.map((p) => p.text),
    expected,
  );
  const api = createApi();
  const today = await api("today");
  assert.deepEqual(
    today.prompts.map((p) => p.text),
    expected,
  );
  assert.equal(today.prompts[6].untimed, true);
  assert.equal(today.prompts[0].untimed, undefined);
});
test("every dive starts at prompt 1 and only the last answer scores 700", async () => {
  const api = createApi();
  const first = await api("start", {});
  assert.equal(first.round, 0);
  assert.equal(first.results.length, 0);
  let game = first;
  for (let i = 0; i < 7; i++) {
    const res = await api("answer", {
      runId: game.runId,
      round: i,
      answer: i === 0 ? "  sequoia " : "anything",
    });
    assert.equal(res.result.round, i);
    assert.equal(res.result.score, i === 6 ? 700 : 0);
    assert.equal(res.result.tier, i === 6 ? "krillion" : null);
    assert.equal(res.result.quip, i === 6 ? PROMPTS[6].quip : null);
    if (i === 0) assert.equal(res.result.answer, "sequoia");
    game = res.state;
    if (i < 6) {
      assert.equal(game.completed, false);
      game = await api("next", { runId: game.runId });
      assert.equal(game.round, i + 1);
    }
  }
  assert.equal(game.completed, true);
  assert.equal(game.score, 700);
  const again = await api("answer", {
    runId: game.runId,
    round: 6,
    answer: "again",
  });
  assert.equal(again.alreadyScored, true);
  assert.equal(again.state.score, 700);
  const review = await api("review?run=" + game.runId);
  assert.equal(review.betterThan, 100);
  const second = await api("start", {});
  assert.notEqual(second.runId, first.runId);
  assert.equal(second.round, 0);
  assert.equal(second.score, 0);
});
test("empty or timed-out answers score zero, practice is separate, review stays locked", async () => {
  const api = createApi();
  const run = await api("start", { practice: true });
  assert.equal(run.mode, "practice");
  await assert.rejects(api("review?run=" + run.runId), /Finish your dive/);
  const res = await api("answer", {
    runId: run.runId,
    round: 0,
    answer: "",
    timeout: true,
  });
  assert.equal(res.result.score, 0);
  assert.equal(res.result.answer, null);
  await assert.rejects(api("state?run=missing"), /not found/);
});
test("pausing shifts the round deadline by the paused time", async () => {
  let t = Date.parse("2026-12-05T15:00:00Z");
  const api = createApi(() => t);
  const run = await api("start", {});
  assert.equal(run.roundStart, t + PREVIEW_MS);
  t += 1000;
  const paused = await api("pause", { runId: run.runId, paused: true });
  assert.equal(paused.pausedAt, t);
  await assert.rejects(
    api("answer", { runId: run.runId, round: 0, answer: "x" }),
    /resume/,
  );
  t += 40000;
  const resumed = await api("pause", { runId: run.runId, paused: false });
  assert.equal(resumed.pausedAt, null);
  assert.equal(resumed.roundStart, run.roundStart + 40000);
});
test("four docs share product facts, full composes all three, config mutations propagate without private keys", () => {
  const a = documents();
  assert.equal(Object.keys(a).length, 4);
  for (const key of ["/llms.txt", "/pricing.md", "/models.md"])
    assert.ok(a["/llms-full.txt"].includes(a[key]));
  const changed = structuredClone(SITE);
  changed.price.amount = 7;
  changed.price.label = "Test pricing";
  changed.features.push("Isolated capability test");
  changed.secret = "DO_NOT_LEAK";
  const b = documents(changed);
  assert.ok(b["/pricing.md"].includes("7 USD"));
  assert.ok(b["/models.md"].includes("Isolated capability test"));
  assert.ok(b["/llms-full.txt"].includes("Test pricing"));
  assert.ok(!JSON.stringify(b).includes("DO_NOT_LEAK"));
});
test("five AI destinations share one localized prompt, canonical docs and native link safety", () => {
  for (const lang of SITE.languages) {
    const links = aiLinks(lang);
    assert.equal(links.length, 5);
    const q = links.map((a) => new URL(a.href).searchParams.get("q"));
    assert.equal(new Set(q).size, 1);
    assert.ok(q[0].includes(SITE.origin + "/llms-full.txt"));
    assert.ok(
      q[0].includes(lang === "zh" ? "用中文回答" : "answer in English"),
    );
    assert.equal(
      new URL(
        links.find((a) => a.name === "Google AI Mode").href,
      ).searchParams.get("udm"),
      "50",
    );
    const html = homePage(lang);
    assert.ok(html.includes("noopener noreferrer nofollow"));
    assert.ok(html.includes("original-footer"));
    assert.ok(html.includes("AI &amp; Agent Docs"));
  }
});
test("SSR SEO exposes an expandable guide, correct canonical and static language pages", () => {
  const html = homePage();
  assert.ok(html.includes('<h1 aria-label="Krillion Game'));
  assert.ok(html.includes('<details id="guide"'));
  assert.ok(html.includes("https://openkrillion.com/assets/og.png"));
  assert.ok(html.includes('rel="canonical" href="https://openkrillion.com/"'));
  assert.ok(html.includes('href="/zh/"'));
  assert.ok(!html.includes("?lang="));
  assert.ok(
    homePage("zh").includes(
      'rel="canonical" href="https://openkrillion.com/zh/"',
    ),
  );
  const text = html
      .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
      .replace(/<[^>]+>/g, " "),
    words = text.match(/[A-Za-z]+(?:[’'-][A-ZaZ]+)*/g),
    density =
      words.filter((w) => w.toLowerCase() === "krillion").length / words.length;
  assert.ok(words.length > 1500);
  assert.ok(density > 0.03);
  assert.ok(!html.includes("googlebot"));
});
