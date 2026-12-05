import { PROMPTS } from "./prompts.mjs";
import { TIERS, PREVIEW_MS, etDate, resetAt } from "./rules.mjs";

const FIRST_DAY = Date.parse("2026-07-16");

// In-browser stand-in for the old server API. Every dive lives in memory only,
// so each page load starts a fresh dive at prompt 1.
export function createApi(clock = () => Date.now()) {
  const runs = new Map();
  const info = (date) => ({
    date,
    dayNumber: Math.floor((Date.parse(date) - FIRST_DAY) / 86400000) + 1,
    sample: false,
    source: "OpenKrillion static prompt bank",
    resetsAt: resetAt(date),
    prompts: PROMPTS.map(({ id, text, untimed }) => ({
      id,
      text,
      ...(untimed ? { untimed: true } : {}),
    })),
  });
  const state = (run) =>
    structuredClone({
      ...info(run.date),
      runId: run.id,
      mode: run.mode,
      round: run.round,
      roundStart: run.roundStart,
      pausedAt: run.pausedAt,
      serverNow: clock(),
      completed: run.completed,
      results: run.results,
      score: run.results.reduce((sum, r) => sum + r.score, 0),
    });
  const own = (id) => {
    const run = runs.get(id);
    if (!run) throw new Error("Dive not found.");
    return run;
  };
  return async function api(path, data = {}) {
    const [name, query = ""] = path.split("?");
    const params = new URLSearchParams(query);
    if (name === "today") return structuredClone(info(etDate(clock())));
    if (name === "state") return state(own(params.get("run")));
    if (name === "start") {
      const run = {
        id: crypto.randomUUID(),
        date: etDate(clock()),
        mode: data.practice === true ? "practice" : "daily",
        round: 0,
        roundStart: clock() + PREVIEW_MS,
        pausedAt: null,
        completed: false,
        results: [],
      };
      runs.set(run.id, run);
      return state(run);
    }
    if (name === "pause") {
      const run = own(data.runId);
      if (
        data.paused === true &&
        !run.completed &&
        run.roundStart !== null &&
        !run.pausedAt
      )
        run.pausedAt = clock();
      else if (data.paused === false && run.pausedAt) {
        run.roundStart += clock() - run.pausedAt;
        run.pausedAt = null;
      }
      return state(run);
    }
    if (name === "next") {
      const run = own(data.runId);
      if (run.pausedAt) throw new Error("Close the menu to resume your dive.");
      if (!run.completed && run.roundStart === null)
        run.roundStart = clock() + PREVIEW_MS;
      return state(run);
    }
    if (name === "answer") {
      const run = own(data.runId);
      if (run.pausedAt) throw new Error("Close the menu to resume your dive.");
      if (run.completed || run.roundStart === null || data.round !== run.round)
        return { state: state(run), alreadyScored: true };
      const prompt = PROMPTS[run.round];
      const raw =
        typeof data.answer === "string" ? data.answer.trim().slice(0, 256) : "";
      const tier = raw ? (prompt.tier ?? null) : null;
      const result = {
        round: run.round,
        rawAnswer: raw || null,
        answer: raw || null,
        tier,
        score: tier ? (prompt.score ?? TIERS[tier].score) : 0,
        quip: raw ? (prompt.quip ?? null) : null,
        promptText: prompt.text,
      };
      run.results.push({
        round: result.round,
        rawAnswer: result.rawAnswer,
        answer: result.answer,
        tier: result.tier,
        score: result.score,
      });
      run.round += 1;
      run.roundStart = null;
      run.completed = run.round >= PROMPTS.length;
      return { result, state: state(run) };
    }
    if (name === "review") {
      const run = own(params.get("run"));
      if (!run.completed)
        throw new Error("Finish your dive before opening the answer sheet.");
      return {
        prompts: PROMPTS.map(({ id, text }) => ({ id, text, answers: [] })),
        population: 0,
        betterThan: 100,
        dist: Array.from({ length: 71 }, () => 0),
      };
    }
    if (name === "feedback") return { ok: true };
    throw new Error("Unknown endpoint.");
  };
}
