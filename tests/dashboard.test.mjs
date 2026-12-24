import assert from "node:assert/strict";
import { after, test } from "node:test";
import { createServer } from "vite";

const server = await createServer({ optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true }, appType: "custom" });
after(() => server.close());
const { isRoutineActive } = await server.ssrLoadModule("/src/features/dashboard/types.ts");
const { fetchEvents } = await server.ssrLoadModule("/src/features/dashboard/useGoogleCalendar.ts");

test("les horaires de routine incluent le début, excluent la fin et acceptent minuit", () => {
  assert.equal(isRoutineActive({ start: "06:00", end: "10:00" }, "06:00"), true);
  assert.equal(isRoutineActive({ start: "06:00", end: "10:00" }, "10:00"), false);
  assert.equal(isRoutineActive({ start: "22:00", end: "02:00" }, "23:00"), true);
  assert.equal(isRoutineActive({ start: "22:00", end: "02:00" }, "01:00"), true);
  assert.equal(isRoutineActive({ start: "22:00", end: "02:00" }, "02:00"), false);
});

test("l’agenda récupère les pages et ignore les événements annulés", async () => {
  const original = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (input, options) => {
    const url = new URL(input);
    calls.push(url);
    assert.equal(options.headers.Authorization, "Bearer token");
    if (url.pathname.endsWith("/calendarList")) return Response.json({ items: [{ id: url.searchParams.has("pageToken") ? "second" : "primary" }], nextPageToken: url.searchParams.has("pageToken") ? undefined : "next" });
    return Response.json({ items: [
      { id: "cancelled", status: "cancelled" },
      { id: "event", summary: "Déjeuner", start: { dateTime: "2026-12-24T12:30:00+01:00" }, end: { dateTime: "2026-12-24T13:30:00+01:00" } },
      { id: "all-day", start: { date: "2026-12-24" }, end: { date: "2026-12-25" } },
    ] });
  };
  try {
    const events = await fetchEvents("token", "2026-12-24");
    assert.equal(calls.filter((url) => url.pathname.endsWith("/calendarList")).length, 2);
    assert.equal(events.length, 4);
    assert.equal(events[0].allDay, true);
    assert.equal(events[0].title, "Sans titre");
    assert.equal(events[2].title, "Déjeuner");
  } finally { globalThis.fetch = original; }
});

test("une erreur Google ne produit pas un agenda vide présenté comme valide", async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async () => new Response(null, { status: 401 });
  try { await assert.rejects(fetchEvents("token", "2026-12-24"), /expiré/); }
  finally { globalThis.fetch = original; }
});
