import assert from "node:assert/strict";
import { after, test } from "node:test";
import { createServer } from "vite";

const server = await createServer({
  configFile: false,
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true },
  appType: "custom",
});
after(() => server.close());

const { addDays, arcDuration, selectedArcDate, weekKey } = await server.ssrLoadModule(
  "/src/features/arcs/services/arcDates.ts",
);
const { getArcStats, getMascotProgress, getWeeklyCount, hasMissedDay, prepareObjective, replaceArcRules, restartArc, setDashboardWeeklyRule, setArcWeeklyCount } = await server.ssrLoadModule(
  "/src/features/arcs/services/arcUtils.ts",
);

test("les coches quotidiennes du Dashboard comptent une seule fois et restent synchronisées avec le compteur", () => {
  const rule = { id: "weekly", name: "Bilan", frequency: 2 };
  let arc = { ...makeArc(), weeklyRules: [rule], weeklyChecks: {} };
  arc = setDashboardWeeklyRule(arc, "2026-12-28", rule, true);
  arc = setDashboardWeeklyRule(arc, "2026-12-28", rule, true);
  assert.equal(getWeeklyCount(arc, "2026-12-28", rule), 1);
  arc = setDashboardWeeklyRule(arc, "2026-12-28", rule, false);
  arc = setDashboardWeeklyRule(arc, "2026-12-28", rule, false);
  assert.equal(getWeeklyCount(arc, "2026-12-28", rule), 0);
  arc = setDashboardWeeklyRule(arc, "2026-12-28", rule, true);
  arc = setDashboardWeeklyRule(arc, "2026-12-29", rule, true);
  arc = setDashboardWeeklyRule(arc, "2026-12-30", rule, true);
  assert.equal(getWeeklyCount(arc, "2026-12-28", rule), 2);
  assert.equal(arc.weeklyDailyChecks["2026-12-30"], undefined);
  arc = setArcWeeklyCount(arc, "2026-12-28", rule, 1);
  assert.deepEqual(arc.weeklyDailyChecks["2026-12-29"], []);
  assert.equal(getWeeklyCount(arc, "2026-12-28", rule), 1);
  arc = setDashboardWeeklyRule(arc, "2027-01-04", rule, true);
  assert.equal(getWeeklyCount(arc, "2027-01-04", rule), 1);
});

function makeArc() {
  return {
    id: "arc",
    name: "Défi",
    startDate: "2026-12-28",
    endDate: "2027-01-03",
    why: "",
    dailyRules: [{ id: "daily", name: "Bouger" }],
    weeklyRules: [{ id: "weekly", name: "Bilan" }],
    rewards: [],
    objectives: [],
    dailyChecks: {
      "2026-12-28": ["daily"],
      "2026-12-29": ["daily"],
    },
    weeklyChecks: { "2026-12-28": ["weekly"] },
    status: "active",
  };
}

test("les dates inclusives et les semaines traversent le changement d’année", () => {
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(arcDuration("2026-12-28", "2027-01-03"), 7);
  assert.equal(weekKey("2027-01-03"), "2026-12-28");
  assert.equal(weekKey("2027-01-04"), "2027-01-04");
});

test("les statistiques comptent les règles réelles et la série en cours", () => {
  const stats = getArcStats(makeArc(), "2026-12-30");
  assert.equal(stats.elapsed, 3);
  assert.equal(stats.perfectDays, 2);
  assert.equal(stats.streak, 2);
  assert.equal(stats.successfulWeeks, 1);
  assert.equal(stats.checked, 3);
  assert.equal(stats.possible, 4);
  assert.equal(stats.successRate, 75);
});

test("un arc archivé conserve ses statistiques à la date d’archivage", () => {
  const arc = { ...makeArc(), status: "archived", closedOn: "2026-12-29" };
  const stats = getArcStats(arc, "2027-01-03");
  assert.equal(stats.elapsed, 2);
  assert.equal(stats.possible, 3);
  assert.equal(stats.successRate, 100);
});

test("un arc futur ou sans règle ne produit pas de jour parfait", () => {
  const arc = { ...makeArc(), dailyRules: [], weeklyRules: [] };
  assert.equal(getArcStats(arc, "2026-12-27").elapsed, 0);
  const stats = getArcStats(arc, "2026-12-30");
  assert.equal(stats.perfectDays, 0);
  assert.equal(stats.possible, 0);
  assert.equal(stats.streak, 0);
});

test("une règle hebdomadaire progresse selon sa fréquence, même au-delà de la cible", () => {
  const arc = {
    ...makeArc(),
    weeklyRules: [{ id: "weekly", name: "Bilan", frequency: 3 }],
    weeklyCounts: { "2026-12-28": { weekly: 2 } },
  };
  let stats = getArcStats(arc, "2026-12-30");
  assert.equal(stats.successfulWeeks, 0);
  assert.equal(stats.checked, 4);
  assert.equal(stats.possible, 6);
  arc.weeklyCounts["2026-12-28"].weekly = 4;
  stats = getArcStats(arc, "2026-12-30");
  assert.equal(stats.successfulWeeks, 1);
  assert.equal(stats.checked, 5);
  assert.equal(stats.successRate, 83);
});

test("les anciennes cases hebdomadaires restent comptées et peuvent être décochées", () => {
  const arc = makeArc();
  const rule = arc.weeklyRules[0];
  assert.equal(getWeeklyCount(arc, "2026-12-28", rule), 1);
  arc.weeklyCounts = { "2026-12-28": { weekly: 0 } };
  assert.equal(getWeeklyCount(arc, "2026-12-28", rule), 0);
  assert.equal(getArcStats(arc, "2026-12-30").successfulWeeks, 0);
});

test("l’édition conserve le suivi des règles renommées et retire celui des règles supprimées", () => {
  const arc = {
    ...makeArc(),
    dailyRules: [{ id: "daily", name: "Bouger" }, { id: "removed-day", name: "Ancienne" }],
    weeklyRules: [{ id: "weekly", name: "Bilan" }, { id: "removed-week", name: "Ancienne" }],
    dailyChecks: { "2026-12-28": ["daily", "removed-day"] },
    weeklyChecks: { "2026-12-28": ["weekly", "removed-week"] },
    weeklyCounts: { "2026-12-28": { weekly: 2, "removed-week": 1 } },
  };
  const edited = replaceArcRules(
    arc,
    [{ id: "daily", name: "Bouger davantage" }, { id: "new", name: "Lire" }],
    [{ id: "weekly", name: "Bilan renommé", frequency: 3 }],
  );
  assert.deepEqual(edited.dailyChecks["2026-12-28"], ["daily"]);
  assert.deepEqual(edited.weeklyChecks["2026-12-28"], ["weekly"]);
  assert.deepEqual(edited.weeklyCounts["2026-12-28"], { weekly: 2 });
  assert.equal(edited.dailyRules[0].name, "Bouger davantage");
  assert.equal(getWeeklyCount(edited, "2026-12-28", edited.weeklyRules[0]), 2);
  assert.deepEqual(arc.dailyChecks["2026-12-28"], ["daily", "removed-day"]);
});

test("le jour automatique suit la date courante sans modifier une sélection explicite", () => {
  assert.equal(selectedArcDate("2026-12-23", "2026-12-31", "2026-12-24", null), "2026-12-24");
  assert.equal(selectedArcDate("2026-12-23", "2026-12-31", "2026-12-24", "2026-12-23"), "2026-12-23");
  assert.equal(selectedArcDate("2026-12-25", "2026-12-31", "2026-12-24", null), "2026-12-25");
});

test("les objectifs chiffrés et à accomplir sont initialisés et normalisés", () => {
  const draft = { id: "obj", name: "  Pompes  ", type: "numeric", target: "10", unit: " pompes " };
  assert.deepEqual(prepareObjective(draft), {
    ok: true,
    value: { id: "obj", name: "Pompes", type: "numeric", target: 10, current: 0, unit: "pompes" },
  });
  assert.deepEqual(prepareObjective({ ...draft, type: "boolean", target: "", unit: "" }), {
    ok: true,
    value: { id: "obj", name: "Pompes", type: "boolean", completed: false },
  });
  assert.equal(prepareObjective({ ...draft, unit: "" }).value.unit, "");
});

test("un objectif exige un nom et une cible chiffrée valide et positive", () => {
  const draft = { id: "obj", name: "Pompes", type: "numeric", target: "10", unit: "" };
  assert.equal(prepareObjective({ ...draft, name: "   " }).ok, false);
  for (const target of ["", "0", "-1", "Infinity", "abc"]) {
    assert.equal(prepareObjective({ ...draft, target }).ok, false);
  }
  assert.equal(prepareObjective({ ...draft, target: "0.5" }).ok, true);
});

test("la mascotte progresse selon les cases prévues sur tout l’arc", () => {
  const arc = makeArc();
  for (const [checked, stage, remaining] of [[0, 0, 2], [1, 0, 1], [2, 1, 2], [4, 2, 2], [6, 3, 2], [8, 4, null]]) {
    const progress = getMascotProgress(arc, checked);
    assert.equal(progress.total, 8);
    assert.equal(progress.stage, stage);
    assert.equal(progress.remaining, remaining);
  }
  assert.equal(getMascotProgress(arc, 8).percent, 100);
});

test("la croissance tient compte des semaines partielles et des fréquences, même dans les archives", () => {
  const arc = {
    ...makeArc(),
    startDate: "2027-01-03",
    endDate: "2027-01-04",
    weeklyRules: [{ id: "weekly", name: "Bilan", frequency: 3 }],
    status: "archived",
    closedOn: "2027-01-03",
  };
  assert.deepEqual(getMascotProgress(arc, 1), { total: 8, stage: 0, nextThreshold: 2, remaining: 1, percent: 12.5 });
  assert.deepEqual(getMascotProgress({ ...arc, dailyRules: [], weeklyRules: [] }, 0), {
    total: 0, stage: 0, nextThreshold: null, remaining: null, percent: 0,
  });
  assert.equal(getMascotProgress({ ...arc, endDate: arc.startDate, weeklyRules: [] }, 1).stage, 4);
});

test("en mode Soft les jours ratés mettent la série en pause sans modifier les anciens arcs", () => {
  const arc = {
    ...makeArc(),
    dailyChecks: { "2026-12-28": ["daily"], "2026-12-30": ["daily"] },
  };
  assert.equal(getArcStats(arc, "2026-12-30").streak, 1);
  assert.equal(getArcStats({ ...arc, mode: "hard" }, "2026-12-30").streak, 1);
  assert.equal(getArcStats({ ...arc, mode: "soft" }, "2026-12-30").streak, 2);
  assert.equal(getArcStats({ ...arc, mode: "soft" }, "2026-12-31").streak, 2);
});

test("un jour incomplet est détecté seulement après sa fin et avec des règles quotidiennes", () => {
  const arc = makeArc();
  assert.equal(hasMissedDay(arc, "2026-12-28"), false);
  assert.equal(hasMissedDay(arc, "2026-12-30"), false);
  assert.equal(hasMissedDay(arc, "2026-12-31"), true);
  assert.equal(hasMissedDay({ ...arc, dailyRules: [] }, "2027-01-05"), false);
  assert.equal(hasMissedDay({ ...arc, dailyRules: [...arc.dailyRules, { id: "other", name: "Lire" }] }, "2026-12-29"), true);
});

test("le redémarrage archive intacte la tentative et remet à zéro le suivi de la nouvelle", () => {
  const arc = {
    ...makeArc(),
    mode: "hard",
    weeklyCounts: { "2026-12-28": { weekly: 1 } },
    rewards: [{ id: "reward", name: "Pause", day: 7 }],
    objectives: [
      { id: "numeric", name: "Pompes", target: 10, current: 5 },
      { id: "boolean", name: "Méditer", type: "boolean", completed: true },
    ],
  };
  const { previous, next } = restartArc(arc, "2027-01-01", "new");
  assert.equal(previous.status, "archived");
  assert.equal(previous.closedOn, "2027-01-01");
  assert.deepEqual(previous.dailyChecks, arc.dailyChecks);
  assert.deepEqual(previous.objectives, arc.objectives);
  assert.equal(next.id, "new");
  assert.equal(next.startDate, "2027-01-01");
  assert.equal(next.endDate, "2027-01-07");
  assert.deepEqual(next.dailyChecks, {});
  assert.deepEqual(next.weeklyChecks, {});
  assert.deepEqual(next.weeklyCounts, {});
  assert.deepEqual(next.objectives.map((objective) => objective.type === "boolean" ? objective.completed : objective.current), [0, false]);
  assert.deepEqual(next.dailyRules, arc.dailyRules);
  assert.deepEqual(next.rewards, arc.rewards);
  assert.equal(next.mode, "hard");
});
