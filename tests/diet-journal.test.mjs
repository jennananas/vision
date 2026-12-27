import assert from "node:assert/strict";
import { after, test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

const server = await createServer({
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, hmr: false },
  appType: "custom",
});
after(() => server.close());

const { estimatePlan, estimatePlanPreview, planCalculation, planWarning, emptyEntry, weightAverage, dateOffset, effectiveNutritionTargets, debriefInput, sameDebriefInput, invalidateChangedDebriefs } = await server.ssrLoadModule("/src/features/diet-journal/diet.ts");
const { GoalForm, Journal } = await server.ssrLoadModule("/src/features/diet-journal/DietJournalPage.tsx");
const goal = { kind: "maintain", weight: 70, targetWeight: 0, pace: 0.25, age: 30, height: 170, sex: "female", activity: "sedentary", workouts: 0, context: "", eligible: true };

test("le débrief transmet seulement les données autorisées des sept jours terminant à la date sélectionnée", () => {
  const entry = { ...emptyEntry("2027-01-03"), meals: "Repas fictif", weight: 70, debrief: "Résumé" };
  const previous = { ...emptyEntry("2026-12-28"), weight: 71, sport: "Marche", sportDetails: "Séance fictive" };
  const older = { ...emptyEntry("2026-12-27"), weight: 72, sport: "Yoga" };
  const future = { ...emptyEntry("2027-01-04"), weight: 69 };
  const data = { goal: { ...goal, customCalories: 2100, context: "Contexte fictif" }, startingWeight: 70, entries: Object.fromEntries([entry, previous, older, future].map((item) => [item.date, item])) };
  const payload = debriefInput(entry, data);
  assert.deepEqual(payload.weightHistory, [{ date: previous.date, weight: 71 }, { date: entry.date, weight: 70 }]);
  assert.deepEqual(payload.sportHistory, [{ date: previous.date, sport: "Marche", sportDetails: "Séance fictive" }]);
  assert.deepEqual(payload.targets, { calories: 2100, protein: 56 });
  assert.equal(payload.context, "Contexte fictif");
  assert.equal("age" in payload, false);
  assert.equal("sex" in payload, false);
  assert.equal(sameDebriefInput(entry, { ...entry, debrief: "Autre résumé" }), true);
  assert.equal(sameDebriefInput(entry, { ...entry, proteinExact: true }), false);
  assert.equal(sameDebriefInput(entry, { ...entry, weight: 71 }), false);
  assert.equal(sameDebriefInput(entry, { ...entry, meals: "Autre repas" }), false);
});

test("modifier les données envoyées invalide seulement les débriefs concernés", () => {
  const earlier = { ...emptyEntry("2026-12-28"), meals: "Repas fictif", weight: 70 };
  const affected = { ...emptyEntry("2027-01-03"), meals: "Repas fictif", debrief: "Résumé A" };
  const later = { ...emptyEntry("2027-01-04"), meals: "Repas fictif", debrief: "Résumé B" };
  const previous = { goal, startingWeight: 70, entries: Object.fromEntries([earlier, affected, later].map((item) => [item.date, item])) };
  const changedWeight = { ...previous, entries: { ...previous.entries, [earlier.date]: { ...earlier, weight: 71 } } };
  const updated = invalidateChangedDebriefs(previous, changedWeight);
  assert.equal(updated.entries[affected.date].debrief, undefined);
  assert.equal(updated.entries[later.date].debrief, "Résumé B");
  const changedGoal = invalidateChangedDebriefs(previous, { ...previous, goal: { ...goal, context: "Nouveau contexte" } });
  assert.equal(changedGoal.entries[affected.date].debrief, undefined);
  assert.equal(changedGoal.entries[later.date].debrief, undefined);
  const changedMeals = invalidateChangedDebriefs(previous, { ...previous, entries: { ...previous.entries, [earlier.date]: { ...earlier, meals: "Autre" } } });
  assert.equal(changedMeals.entries[affected.date].debrief, "Résumé A");
});

test("les objectifs nutritionnels personnalisés remplacent indépendamment les estimations", () => {
  assert.deepEqual(effectiveNutritionTargets({ ...goal, customCalories: 2100, customProtein: null }), { calories: 2100, protein: 56 });
  assert.deepEqual(effectiveNutritionTargets({ ...goal, customCalories: null, customProtein: 75 }), { calories: 1742, protein: 75 });
  assert.deepEqual(effectiveNutritionTargets({ ...goal, customCalories: 0, customProtein: -1 }), { calories: 1742, protein: 56 });
});

test("Mifflin-St Jeor et les protéines varient selon le profil et l’activité", () => {
  assert.deepEqual(estimatePlan(goal), { basal: 1452, expenditure: 1742, calories: 1742, protein: 56, adjustment: 0 });
  const active = estimatePlan({ ...goal, activity: "active", workouts: 3 });
  assert.equal(active.basal, 1452);
  assert.equal(active.protein, 98);
  assert.ok(active.expenditure > 1742);
  assert.equal(estimatePlan({ ...goal, sex: "male" }).basal, 1618);
});

test("le détail utilise les mêmes facteurs que les calories et protéines estimées", () => {
  for (const profile of [goal, { ...goal, activity: "active", workouts: 1 }, { ...goal, activity: "very-active", workouts: 3, kind: "gain", targetWeight: 75, pace: 0.5 }]) {
    const plan = estimatePlan(profile);
    const details = planCalculation(profile);
    assert.ok(plan);
    assert.equal(Math.round(details.expenditure + details.adjustment), plan.calories);
    assert.equal(Math.round(profile.weight * details.proteinFactor), plan.protein);
  }
});

test("aucune estimation n’est fournie en l’absence de conditions de sécurité", () => {
  for (const change of [
    { eligible: false }, { age: 17 }, { age: 66 }, { sex: "unspecified" },
    { weight: 50 }, { kind: "lose", targetWeight: 50 },
    { kind: "lose", targetWeight: 65, pace: 0.75 }, { weight: NaN }, { workouts: -1 },
  ]) assert.equal(estimatePlan({ ...goal, ...change }), null);
});

test("les rythmes modéré et soutenu calculent un plan avec un avertissement", () => {
  const active = { ...goal, kind: "lose", weight: 80, targetWeight: 75, activity: "active" };
  for (const pace of [0.5, 0.75]) {
    const selected = { ...active, pace };
    const plan = estimatePlan(selected);
    assert.ok(plan);
    assert.equal(plan.adjustment, Math.round(-pace * 7700 / 7));
    assert.ok(Math.abs(plan.adjustment) > plan.expenditure * 0.2);
    assert.match(planWarning(selected, plan), /professionnel de santé/);
    const html = renderToStaticMarkup(createElement(GoalForm, { goal: selected, onSave() {}, onCancel() {} }));
    assert.match(html, /class="diet-warning"/);
    assert.ok(html.includes(plan.calories.toLocaleString("fr-FR")));
    assert.ok(html.includes(`${plan.protein}`));
  }
  const sustained = { ...active, pace: 0.75 };
  assert.ok(estimatePlan(sustained).calories < estimatePlan(sustained).basal);
  assert.match(planWarning(sustained, estimatePlan(sustained)), /inférieure au métabolisme de base/);
  const gain = { ...active, kind: "gain", targetWeight: 85, pace: 0.75 };
  assert.ok(estimatePlan(gain));
  assert.match(planWarning(gain, estimatePlan(gain)), /professionnel de santé/);
  assert.equal(planWarning(goal, estimatePlan(goal)), null);
  const journal = renderToStaticMarkup(createElement(Journal, { data: { goal: sustained, startingWeight: 80, entries: {} }, setData() {}, onEdit() {}, hideWeight: false, setHideWeight() {} }));
  assert.match(journal, /class="diet-warning"/);
  assert.match(journal, /inférieure au métabolisme de base/);
});

test("la moyenne utilise uniquement les pesées des sept derniers jours", () => {
  const entries = [
    { ...emptyEntry("2026-12-25"), weight: 70 },
    { ...emptyEntry("2026-12-31"), weight: 72 },
    { ...emptyEntry("2027-01-01"), weight: 100 },
    { ...emptyEntry("2026-12-30") },
  ];
  assert.equal(weightAverage(entries, "2026-12-31"), 71);
  assert.equal(weightAverage(entries, "2026-12-20"), null);
  assert.equal(dateOffset("2027-01-01", -1), "2026-12-31");
});

test("l’aperçu se complète progressivement sans fabriquer de cible nutritionnelle", () => {
  const first = { ...goal, kind: "lose", weight: 80, targetWeight: 75, age: 0, height: 0, sex: "unspecified", eligible: false };
  const partial = estimatePlanPreview(first);
  assert.equal(partial.weeks, 20);
  assert.equal(partial.adjustment, -275);
  assert.equal(partial.basal, null);
  assert.equal(partial.plan, null);
  assert.match(partial.message, /âge, ta taille/);

  const complete = { ...first, age: 30, height: 170, sex: "female", activity: "active", workouts: 3 };
  const beforeConfirmation = estimatePlanPreview(complete);
  assert.equal(beforeConfirmation.basal, 1552);
  assert.ok(beforeConfirmation.expenditure > beforeConfirmation.basal);
  assert.equal(beforeConfirmation.plan, null);
  assert.match(beforeConfirmation.message, /Confirme/);
  const confirmed = estimatePlanPreview({ ...complete, eligible: true });
  assert.ok(confirmed.plan.calories > 0);
  assert.equal(confirmed.plan.protein, 112);
  assert.equal(confirmed.message, null);
  assert.notEqual(estimatePlanPreview({ ...complete, activity: "sedentary", workouts: 0 }).expenditure, beforeConfirmation.expenditure);
});

test("l’aperçu explique un objectif incohérent ou un rythme hors limites", () => {
  const inconsistent = estimatePlanPreview({ ...goal, kind: "lose", targetWeight: 75 });
  assert.equal(inconsistent.weeks, null);
  assert.match(inconsistent.message, /sens de ton objectif/);
  const unsafe = estimatePlanPreview({ ...goal, kind: "lose", targetWeight: 65, pace: 0.75 });
  assert.equal(unsafe.plan, null);
  assert.match(unsafe.message, /minimum de sécurité/);
  assert.match(unsafe.message, /rythme plus doux/);
  const lowWeight = estimatePlanPreview({ ...goal, kind: "lose", targetWeight: 50 });
  assert.equal(lowWeight.weeks, null);
  assert.equal(lowWeight.basal, null);
  assert.match(lowWeight.message, /accompagnement professionnel/);
});

test("le formulaire indique ce qui manque avant de calculer les cibles", () => {
  const html = renderToStaticMarkup(createElement(GoalForm, { goal: { ...goal, eligible: false }, onSave() {}, onCancel() {} }));
  assert.match(html, /Mon objectif/);
  assert.match(html, /Confirme les conditions de santé/);
  assert.match(html, /Enregistrer mon objectif/);
  assert.doesNotMatch(html, /Détail du calcul des calories/);
  const estimated = renderToStaticMarkup(createElement(GoalForm, { goal, onSave() {}, onCancel() {} }));
  assert.match(estimated, /Détail du calcul des calories/);
  assert.match(estimated, /Détail du calcul des protéines/);
});

test("le journal informe sur l’envoi à l’IA et masque le débrief avec le poids", () => {
  const today = new Date();
  const date = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  const data = { goal, startingWeight: 70, entries: { [date]: { ...emptyEntry(date), meals: "Repas test", calories: 1800, protein: 85, weight: 69, debrief: "Résumé enregistré." } } };
  const html = renderToStaticMarkup(createElement(Journal, { data, setData() {}, onEdit() {}, hideWeight: false, setHideWeight() {} }));
  assert.match(html, /Repas test/);
  assert.match(html, /1.800/);
  assert.match(html, /Résumé enregistré/);
  assert.match(html, /Cloudflare et Groq/);
  assert.match(html, /même si le poids est masqué/);
  assert.match(html, /Regénérer le débrief/);
  assert.match(html, /Mon objectif/);
  const formattedDate = `${date.slice(8, 10)}/${date.slice(5, 7)}/${date.slice(0, 4)}`;
  assert.ok(html.includes(`${formattedDate} : 69,0 kg`));
  const hidden = renderToStaticMarkup(createElement(Journal, { data, setData() {}, onEdit() {}, hideWeight: true, setHideWeight() {} }));
  assert.doesNotMatch(hidden, /69,0 kg/);
  assert.doesNotMatch(hidden, /Pesée du matin/);
  assert.doesNotMatch(hidden, /Résumé enregistré/);
  assert.match(hidden, /Débrief masqué/);
});

test("la courbe relie les pesées et gradue aussi les moyennes hors de la période affichée", () => {
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const old = dateOffset(today, -32);
  const first = dateOffset(today, -29);
  const entries = Object.fromEntries([[old, 100], [first, 70], [today, 72]].map(([date, weight]) => [date, { ...emptyEntry(date), weight }]));
  const props = { data: { goal, startingWeight: 70, entries }, setData() {}, onEdit() {}, hideWeight: false, setHideWeight() {} };
  const html = renderToStaticMarkup(createElement(Journal, props));
  const lines = [...html.matchAll(/<polyline points="([^"]*)"/g)];
  const points = [...html.matchAll(/class="diet-chart-point" style="left:([^%]+)%;top:([^%]+)%"/g)];
  assert.equal(lines.length, 2);
  assert.equal(points.length, 2);
  assert.equal(lines[1][1], points.map((point) => `${point[1]},${point[2]}`).join(" "));
  assert.notEqual(lines[0][1], lines[1][1]);
  const axis = html.match(/<div class="diet-chart-y-axis"[^>]*>(.*?)<\/div>/)[1];
  const ticks = [...axis.matchAll(/>([\d,]+) kg<\/span>/g)].map((match) => Number(match[1].replace(",", ".")));
  assert.equal(ticks.length, 5);
  assert.ok(ticks[0] >= 85);
  assert.ok(ticks[4] <= 70);
  for (const line of lines) {
    for (const point of line[1].split(" ")) {
      const y = Number(point.split(",")[1]);
      assert.ok(y >= 12 && y <= 92);
    }
  }
  const single = renderToStaticMarkup(createElement(Journal, { ...props, data: { ...props.data, entries: { [today]: entries[today] } } }));
  assert.equal([...single.matchAll(/class="diet-chart-point"/g)].length, 1);
  assert.match(single, /class="diet-chart-y-axis"/);
  const hidden = renderToStaticMarkup(createElement(Journal, { ...props, hideWeight: true }));
  assert.doesNotMatch(hidden, /class="diet-chart-y-axis"/);
});
