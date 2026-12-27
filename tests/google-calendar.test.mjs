import assert from "node:assert/strict";
import { test } from "node:test";
import { webcrypto } from "node:crypto";
import { handleRequest } from "../supabase/functions/google-calendar/service.mjs";

if (!globalThis.crypto) globalThis.crypto = webcrypto;

function fixture() {
  const rows = new Map();
  const requests = [];
  let expired = false;
  const env = {
    SUPABASE_URL: "https://supabase.example.test",
    SUPABASE_ANON_KEY: "anon",
    SUPABASE_SERVICE_ROLE_KEY: "service",
    GOOGLE_CLIENT_ID: "client",
    GOOGLE_CLIENT_SECRET: "server-secret",
    GOOGLE_CALENDAR_ENCRYPTION_KEY: Buffer.alloc(32, 7).toString("base64"),
    GOOGLE_CALENDAR_ALLOWED_ORIGINS: "http://localhost:5173",
  };
  const createClient = (_url, key, options) => {
    const userId = options?.global?.headers?.Authorization?.slice(7);
    if (key !== "service") return {
      auth: { getUser: async () => ({ data: { user: userId === "invalid" ? null : { id: userId } }, error: null }) },
      from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: userId === "unapproved" ? null : { user_id: userId }, error: null }) }) }) }),
    };
    return {
      from: () => ({
        select: () => ({ eq: (_field, id) => ({ maybeSingle: async () => ({ data: rows.get(id) ?? null, error: null }) }) }),
        upsert: async (row) => { rows.set(row.user_id, row); return { error: null }; },
        update: (values) => ({ eq: async (_field, id) => { rows.set(id, { ...rows.get(id), ...values }); return { error: null }; } }),
        delete: () => ({ eq: async (_field, id) => { rows.delete(id); return { error: null }; } }),
      }),
    };
  };
  const googleFetch = async (input, options) => {
    const url = new URL(input);
    requests.push({ url, options });
    if (url.pathname === "/token") {
      const body = new URLSearchParams(options.body);
      if (expired && body.get("grant_type") === "refresh_token") return Response.json({ error: "invalid_grant" }, { status: 400 });
      if (body.get("grant_type") === "authorization_code") return Response.json({ access_token: "access", refresh_token: "private-refresh-token", scope: "https://www.googleapis.com/auth/calendar.readonly" });
      return Response.json({ access_token: "access" });
    }
    if (url.pathname === "/revoke") return new Response(null, { status: 200 });
    if (url.pathname.endsWith("/calendarList")) return Response.json({ items: [{ id: "personal", summary: "Personnel" }, { id: "work", summary: "Travail" }] });
    if (url.pathname.endsWith("/events")) return Response.json({ items: [{ id: "meeting", summary: url.pathname.includes("personal") ? "Repas" : "Réunion", start: { dateTime: "2026-12-27T10:00:00Z" }, end: { dateTime: "2026-12-27T11:00:00Z" } }] });
    throw new Error(`Unexpected request: ${url}`);
  };
  async function call(user, action, extra = {}, origin = "http://localhost:5173") {
    const request = new Request("https://supabase.example.test/functions/v1/google-calendar", {
      method: "POST",
      headers: { Origin: origin, Authorization: `Bearer ${user}`, "X-Requested-With": "XMLHttpRequest", "Content-Type": "application/json" },
      body: JSON.stringify({ action, ...extra }),
    });
    const result = await handleRequest(request, env, createClient);
    return { status: result.status, body: result.headers.get("content-type")?.includes("json") ? await result.json() : null };
  }
  return { rows, requests, env, googleFetch, call, expire: () => { expired = true; } };
}

test("connexion chiffrée, sélection persistante par utilisateur, actualisation et déconnexion", async () => {
  const f = fixture();
  const original = globalThis.fetch;
  globalThis.fetch = f.googleFetch;
  try {
    assert.deepEqual((await f.call("user-a", "status")).body, { connected: false });
    assert.equal((await f.call("user-a", "connect", { code: "authorization-code" })).status, 200);
    assert.ok(!f.rows.get("user-a").refresh_token_ciphertext.includes("private-refresh-token"));
    const params = new URLSearchParams(f.requests.find((item) => item.url.pathname === "/token").options.body);
    assert.equal(params.get("redirect_uri"), "http://localhost:5173");
    const range = { timeMin: "2026-12-27T00:00:00.000Z", timeMax: "2026-12-28T00:00:00.000Z" };
    const first = await f.call("user-a", "load", range);
    assert.deepEqual(first.body.selectedCalendarIds, ["personal", "work"]);
    assert.deepEqual(first.body.events.map((event) => event.title), ["Repas", "Réunion"]);
    assert.deepEqual((await f.call("user-b", "status")).body, { connected: false });
    assert.equal((await f.call("user-a", "select", { ids: ["work"] })).status, 200);
    assert.deepEqual((await f.call("user-a", "status")).body, { connected: true });
    const next = await f.call("user-a", "load", range);
    assert.deepEqual(next.body.selectedCalendarIds, ["work"]);
    assert.deepEqual(next.body.events.map((event) => event.title), ["Réunion"]);
    assert.equal((await f.call("user-b", "connect", { code: "authorization-code" })).status, 200);
    assert.deepEqual((await f.call("user-b", "load", range)).body.selectedCalendarIds, ["personal", "work"]);
    assert.equal((await f.call("user-a", "select", { ids: ["unknown"] })).status, 400);
    assert.equal((await f.call("user-a", "select", { ids: [] })).status, 200);
    assert.deepEqual((await f.call("user-a", "load", range)).body.events, []);
    assert.deepEqual((await f.call("user-b", "load", range)).body.selectedCalendarIds, ["personal", "work"]);
    assert.deepEqual((await f.call("user-a", "disconnect")).body, { connected: false });
    assert.equal(f.rows.has("user-a"), false);
    assert.equal(f.requests.filter((item) => item.url.pathname === "/revoke").length, 1);
  } finally { globalThis.fetch = original; }
});

test("une reconnexion sans jeton durable ne remplace pas la connexion existante", async () => {
  const f = fixture();
  const original = globalThis.fetch;
  globalThis.fetch = f.googleFetch;
  try {
    await f.call("user-a", "connect", { code: "first-code" });
    const saved = f.rows.get("user-a").refresh_token_ciphertext;
    globalThis.fetch = async (input, options) => {
      if (new URL(input).pathname === "/token") return Response.json({
        access_token: "access",
        scope: "https://www.googleapis.com/auth/calendar.readonly",
      });
      return f.googleFetch(input, options);
    };
    const result = await f.call("user-a", "connect", { code: "second-code" });
    assert.equal(result.status, 400);
    assert.match(result.body.error, /connexion durable/);
    assert.equal(f.rows.get("user-a").refresh_token_ciphertext, saved);
  } finally { globalThis.fetch = original; }
});

test("les erreurs OAuth connues sont distinguées sans exposer la réponse de Google", async () => {
  const f = fixture();
  const original = globalThis.fetch;
  try {
    for (const [googleError, expectedCode] of [
      ["invalid_client", "google_invalid_client"],
      ["unauthorized_client", "google_invalid_client"],
      ["deleted_client", "google_invalid_client"],
      ["disabled_client", "google_invalid_client"],
      ["redirect_uri_mismatch", "google_redirect_mismatch"],
      ["invalid_request", "google_invalid_request"],
      ["invalid_grant", "google_invalid_code"],
      ["invalid_scope", "google_invalid_scope"],
      ["access_denied", "google_access_denied"],
      ["admin_policy_enforced", "google_access_denied"],
      ["org_internal", "google_access_denied"],
      ["unsupported_grant_type", "google_unsupported_grant"],
      ["unrecognized", "google_token_error"],
    ]) {
      globalThis.fetch = async () => Response.json({
        error: googleError,
        error_description: "confidential-details",
      }, { status: 400 });
      const result = await f.call("user-a", "connect", { code: "authorization-code" });
      assert.equal(result.body.code, expectedCode);
      if (googleError === "unrecognized") assert.match(result.body.error, /statut HTTP 400/);
      assert.doesNotMatch(JSON.stringify(result.body), /confidential-details/);
    }
  } finally { globalThis.fetch = original; }
});

test("les sessions non autorisées et les jetons Google expirés sont signalés", async () => {
  const f = fixture();
  const original = globalThis.fetch;
  globalThis.fetch = f.googleFetch;
  try {
    assert.equal((await f.call("invalid", "status")).status, 401);
    assert.equal((await f.call("unapproved", "status")).status, 403);
    assert.equal((await f.call("user-a", "status", {}, "https://attacker.example.test")).status, 403);
    await f.call("user-a", "connect", { code: "authorization-code" });
    f.expire();
    const result = await f.call("user-a", "load", { timeMin: "2026-12-27T00:00:00.000Z", timeMax: "2026-12-28T00:00:00.000Z" });
    assert.equal(result.status, 401);
    assert.equal(result.body.code, "google_reconnect");
  } finally { globalThis.fetch = original; }
});
