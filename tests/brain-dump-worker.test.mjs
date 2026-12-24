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
    const unauthorized = await worker.fetch(request(), env);
    assert.equal(unauthorized.status, 401);
    assert.equal(calls, 1);
  } finally { globalThis.fetch = original; }
});
