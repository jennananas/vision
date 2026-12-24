import assert from "node:assert/strict";
import { after, test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

const server = await createServer({ optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true }, appType: "custom" });
after(() => server.close());
const { isRoutineActive } = await server.ssrLoadModule("/src/features/dashboard/types.ts");
const { fetchEvents } = await server.ssrLoadModule("/src/features/dashboard/useGoogleCalendar.ts");
const { TooltipProvider } = await server.ssrLoadModule("/src/components/ui/tooltip.tsx");
const { DashboardPage } = await server.ssrLoadModule("/src/features/dashboard/DashboardPage.tsx");
const { RoutinesPage } = await server.ssrLoadModule("/src/features/dashboard/RoutinesPage.tsx");
const { DashboardWelcome } = await server.ssrLoadModule("/src/features/dashboard/components/DashboardWelcome.tsx");
const { GoalsPageHeader } = await server.ssrLoadModule("/src/features/goals/components/GoalsPageHeader.tsx");

test("le Dashboard affiche les indicateurs du board et une note sans bouton de suppression visible", () => {
  const html = renderToStaticMarkup(createElement(TooltipProvider, null, createElement(DashboardPage, {
    username: "Jen", avatar: "https://example.test/avatar.png", goals: [], stats: { totalGoals: 2, totalSteps: 4, completedSteps: 1, percentage: 25 },
    deadline: { month: "Mars", goals: [{ title: "Voyage" }] }, victoriesCount: 0,
    arcs: [], setArcs() {}, routines: [], data: { tasks: [], routineChecks: {}, notes: [{ id: "n", text: "Une note", createdAt: "2026-12-24T12:00:00Z" }] }, setData() {}, onOpenSettings() {},
    calendar: { connected: false, events: [], loading: false, error: null },
  })));
  assert.match(html, /Progression de l’année/);
  assert.match(html, /Bonjour, Jen/);
  assert.match(html, /<img[^>]*alt="Photo de profil de Jen"/);
  assert.match(html, /Objectifs/);
  assert.match(html, /Prochaine échéance/);
  assert.match(html, /Mars/);
  assert.match(html, /Une note/);
  assert.doesNotMatch(html, /<button[^>]*aria-label="Supprimer la note"/);
});

test("l’accueil affiche une initiale en l’absence de photo", () => {
  const html = renderToStaticMarkup(createElement(DashboardWelcome, { username: "Jen", avatar: null, date: "jeudi 24 décembre" }));
  assert.match(html, /JEUDI 24 DÉCEMBRE/);
  assert.match(html, /aria-hidden="true">J<\/span>/);
  assert.doesNotMatch(html, /<img/);
});

test("l’en-tête Goals affiche le titre avant la progression, sans accueil", () => {
  const html = renderToStaticMarkup(createElement(TooltipProvider, null, createElement(GoalsPageHeader, {
    title: "Mes goals", goals: [], stats: { totalGoals: 0, totalSteps: 0, completedSteps: 0, percentage: 0 }, deadline: null,
  })));
  assert.ok(html.indexOf("Mes goals") < html.indexOf("Progression de l’année"));
  assert.doesNotMatch(html, /Bonjour/);
});

test("une carte routine présente son titre, son horaire puis ses tâches", () => {
  const html = renderToStaticMarkup(createElement(RoutinesPage, {
    routines: [{ id: "r", name: "Matin", start: "06:00", end: "10:00", tasks: [{ id: "t", title: "Vitamines" }] }],
    setRoutines() {},
  }));
  assert.ok(html.indexOf("Matin") < html.indexOf("06:00"));
  assert.ok(html.indexOf("10:00") < html.indexOf("Vitamines"));
});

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
