import assert from "node:assert/strict";
import { after, test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

const server = await createServer({ optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true }, appType: "custom" });
after(() => server.close());
const { isRoutineActive, isFrequencyTaskDue, routineTimeblocksOverlap, setRoutineTaskChecked } = await server.ssrLoadModule("/src/features/dashboard/types.ts");
const { fetchCalendars, fetchEvents } = await import("../supabase/functions/google-calendar/service.mjs");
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

test("Maintenant suit les tâches restantes et Mon arc est une section distincte sous les routines", () => {
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const props = {
    username: "Jen", avatar: null, goals: [], stats: { totalGoals: 0, totalSteps: 0, completedSteps: 0, percentage: 0 },
    deadline: null, victoriesCount: 0, setArcs() {}, setData() {}, onOpenSettings() {},
    routines: [{ id: "r", type: "frequency", name: "Maison", tasks: [{ id: "a", title: "Vaisselle" }, { id: "b", title: "Aspirateur" }] }],
    arcs: [{ id: "arc", name: "Défi", startDate: today, endDate: today, status: "active", why: "", dailyRules: [{ id: "rule", name: "Lire" }], weeklyRules: [], rewards: [], objectives: [], dailyChecks: {}, weeklyChecks: {} }],
    calendar: { connected: false, events: [], loading: false, error: null },
  };
  const render = (checked) => renderToStaticMarkup(createElement(TooltipProvider, null, createElement(DashboardPage, {
    ...props, data: { tasks: [], notes: [], routineChecks: { [today]: checked } },
  })));
  const initial = render([]);
  assert.match(initial, /Maison : Vaisselle, Aspirateur/);
  assert.ok(initial.indexOf("Mes routines") < initial.indexOf("Mon arc"));
  assert.ok(initial.indexOf("Mon arc") < initial.indexOf("Brain dump &amp; to-do"));
  assert.match(render(["a"]), /Maison : Aspirateur/);
  assert.match(render(["a", "b"]), /Rien à faire pour le moment/);
  assert.match(render(["b"]), /Maison : Vaisselle/);
});

test("Ensuite privilégie les événements horaires non terminés puis ceux sur toute la journée", () => {
  const now = new Date();
  const date = (offset) => {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
    return `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`;
  };
  const allDay = { id: "day", title: "Congés", start: date(-1), end: date(1), allDay: true };
  const timed = { id: "meeting", title: "Réunion", start: now.toISOString(), end: new Date(now.getTime() + 60000).toISOString(), allDay: false };
  const ended = { ...timed, id: "ended", title: "Terminée", end: new Date(now.getTime() - 60000).toISOString() };
  const render = (events) => renderToStaticMarkup(createElement(TooltipProvider, null, createElement(DashboardPage, {
    username: "Jen", avatar: null, goals: [], stats: { totalGoals: 0, totalSteps: 0, completedSteps: 0, percentage: 0 },
    deadline: null, victoriesCount: 0, arcs: [], setArcs() {}, routines: [],
    data: { tasks: [], notes: [], routineChecks: {} }, setData() {}, onOpenSettings() {},
    calendar: { connected: true, events, calendars: [], selectedCalendarIds: [], loading: false, error: null },
  })));
  assert.match(render([allDay]), /ENSUITE<\/small><strong>Toute la journée · Congés<\/strong>/);
  assert.match(render([allDay, timed]), /ENSUITE<\/small><strong>\d{2}:\d{2} · Réunion<\/strong>/);
  assert.match(render([ended, allDay]), /ENSUITE<\/small><strong>Toute la journée · Congés<\/strong>/);
  assert.match(render([{ ...allDay, end: date(0) }]), /ENSUITE<\/small><strong>Pas d’autre événement aujourd’hui<\/strong>/);
});

test("l’accueil affiche une initiale en l’absence de photo", () => {
  const html = renderToStaticMarkup(createElement(DashboardWelcome, { username: "Jen", avatar: null }));
  assert.doesNotMatch(html, /JEUDI 24 DÉCEMBRE/);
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

test("les fréquences sont propres à chaque tâche et les intervalles suivent la dernière réalisation", () => {
  const daily = { id: "d", title: "Vaisselle", frequency: { kind: "daily" } };
  const weekly = { id: "w", title: "Draps", frequency: { kind: "weekly", weekday: 0 } };
  const interval = { id: "i", title: "Aspirateur", frequency: { kind: "interval", days: 2 } };
  const checks = { "2026-12-30": ["i"] };
  assert.equal(isFrequencyTaskDue(daily, "2026-12-31", checks), true);
  assert.equal(isFrequencyTaskDue(weekly, "2027-01-03", checks), true);
  assert.equal(isFrequencyTaskDue(weekly, "2027-01-04", checks), false);
  assert.equal(isFrequencyTaskDue(interval, "2026-12-31", checks), false);
  assert.equal(isFrequencyTaskDue(interval, "2027-01-01", checks), true);
  assert.equal(isFrequencyTaskDue(interval, "2026-12-29", checks), true);
  const completed = setRoutineTaskChecked(checks, "2027-01-01", "i", true);
  assert.deepEqual(completed["2026-12-30"], ["i"]);
  assert.equal(isFrequencyTaskDue(interval, "2027-01-01", completed), true);
  assert.equal(isFrequencyTaskDue(interval, "2027-01-02", completed), false);
  assert.equal(isFrequencyTaskDue(interval, "2027-01-03", completed), true);
  const unchecked = setRoutineTaskChecked(completed, "2027-01-01", "i", false);
  assert.equal(isFrequencyTaskDue(interval, "2027-01-02", unchecked), true);
});

test("les chevauchements de timeblocks comprennent minuit mais excluent les plages adjacentes", () => {
  const night = { start: "22:00", end: "02:00" };
  assert.equal(routineTimeblocksOverlap(night, { start: "01:00", end: "03:00" }), true);
  assert.equal(routineTimeblocksOverlap(night, { start: "21:00", end: "22:00" }), false);
  assert.equal(routineTimeblocksOverlap(night, { start: "02:00", end: "03:00" }), false);
  assert.equal(routineTimeblocksOverlap(night, { start: "22:00", end: "02:00" }), true);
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
    const calendars = await fetchCalendars("token");
    const events = await fetchEvents("token", calendars.map((calendar) => calendar.id), "2026-12-24T00:00:00.000Z", "2026-12-25T00:00:00.000Z");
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
  try { await assert.rejects(fetchCalendars("token"), /expiré/); }
  finally { globalThis.fetch = original; }
});
