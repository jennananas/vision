import assert from "node:assert/strict";
import { test } from "node:test";
import worker from "../workers/brain-dump/worker.mjs";

const env = {
  APP_ORIGIN: "https://vision.example",
  SUPABASE_URL: "https://supabase.example",
  SUPABASE_ANON_KEY: "public",
  GROQ_API_KEY: "secret",
  GROQ_MODEL: "model",
  AI_RATE_LIMITER: { limit: async () => ({ success: true }) },
};
const request = (text = "Faire les courses") => new Request("https://worker.example", {
  method: "POST",
  headers: { Origin: env.APP_ORIGIN, Authorization: "Bearer user-token", "Content-Type": "application/json" },
  body: JSON.stringify({ text }),
});

test("le Worker vérifie la session, limite les demandes et renvoie les tâches validées", async () => {
  const original = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, options) => {
    calls.push({ url, options });
    return url.includes("/rest/v1/profiles") ? Response.json([{ user_id: "user-1" }]) : Response.json({ choices: [{ message: { content: JSON.stringify({ tasks: [" Acheter du pain "] }) } }] });
  };
  try {
    const response = await worker.fetch(request(), env);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { tasks: ["Acheter du pain"] });
    assert.equal(calls.length, 2);
    assert.equal(calls[0].options.headers.Authorization, "Bearer user-token");
    const limited = await worker.fetch(request(), { ...env, AI_RATE_LIMITER: { limit: async () => ({ success: false }) } });
    assert.equal(limited.status, 429);
  } finally { globalThis.fetch = original; }
});

test("le Worker refuse les origines et sessions non autorisées avant l’appel à Groq", async () => {
  const original = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => { calls += 1; return Response.json([]); };
  try {
    const forbidden = await worker.fetch(new Request("https://worker.example", { method: "POST", headers: { Origin: "https://other.example" } }), env);
    assert.equal(forbidden.status, 403);
    assert.equal(calls, 0);
    const preflight = await worker.fetch(new Request("https://worker.example", { method: "OPTIONS", headers: { Origin: "http://localhost:5173" } }), { ...env, APP_ORIGIN: `${env.APP_ORIGIN}, http://localhost:5173` });
    assert.equal(preflight.status, 204);
    assert.equal(preflight.headers.get("Access-Control-Allow-Origin"), "http://localhost:5173");
    const unauthorized = await worker.fetch(request(), env);
    assert.equal(unauthorized.status, 401);
    assert.equal(calls, 1);
  } finally { globalThis.fetch = original; }
});

test("le débrief transmet uniquement les champs autorisés et valide la réponse", async () => {
  const original = globalThis.fetch;
  const entry = { meals: "Repas fictif", calories: 1800, protein: 80, weight: 70, sport: "Marche", sportDetails: "" };
  const extended = {
    ...entry, date: "2027-01-03", proteinExact: false,
    targets: { calories: 2000, protein: 90 }, context: "Contexte fictif",
    weightHistory: [{ date: "2026-12-28", weight: 71 }, { date: "2027-01-03", weight: 70 }],
    sportHistory: [{ date: "2026-12-30", sport: "Yoga", sportDetails: "Séance fictive" }],
  };
  const dietRequest = (value) => new Request("https://worker.example", {
    method: "POST",
    headers: { Origin: env.APP_ORIGIN, Authorization: "Bearer user-token", "Content-Type": "application/json" },
    body: JSON.stringify({ action: "diet_debrief", entry: value }),
  });
  let groqCalls = 0;
  let answer = { debrief: " Journée enregistrée. " };
  globalThis.fetch = async (url, options) => {
    if (url.includes("/rest/v1/profiles")) return Response.json([{ user_id: "user-1" }]);
    groqCalls += 1;
    const body = JSON.parse(options.body);
    assert.deepEqual(JSON.parse(body.messages[1].content), groqCalls === 1 ? entry : extended);
    assert.match(body.messages[0].content, /Ne prescris aucun.*conseil médical/i);
    assert.match(body.messages[0].content, /totaux journaliers/);
    return Response.json({ choices: [{ message: { content: JSON.stringify(answer) } }] });
  };
  try {
    const response = await worker.fetch(dietRequest(entry), env);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("Cache-Control"), "no-store");
    assert.deepEqual(await response.json(), { debrief: "Journée enregistrée." });
    const extendedResponse = await worker.fetch(dietRequest(extended), env);
    assert.equal(extendedResponse.status, 200);
    for (const invalid of [
      { ...entry, context: "non autorisé" },
      { ...entry, weight: 0 },
      { ...entry, calories: "1800" },
      { ...extended, age: 30 },
      { ...extended, weightHistory: [{ date: "2026-12-27", weight: 71 }] },
      { ...extended, sportHistory: [{ date: "2027-01-04", sport: "Yoga", sportDetails: "" }] },
      { ...extended, targets: { calories: 2000, protein: 90, other: 1 } },
    ]) {
      assert.equal((await worker.fetch(dietRequest(invalid), env)).status, 400);
    }
    assert.equal(groqCalls, 2);
    answer = { debrief: "" };
    assert.equal((await worker.fetch(dietRequest(extended), env)).status, 502);
  } finally { globalThis.fetch = original; }
});
