import assert from "node:assert/strict";
import { after, test } from "node:test";
import { createServer } from "vite";

const server = await createServer({
  configFile: false,
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, hmr: false },
  appType: "custom",
});
after(() => server.close());

const { searchGoals } = await server.ssrLoadModule(
  "/src/features/goals/services/goalSearch.ts",
);

const goals = [
  { id: "one", title: "Découvrir le monde", description: "Préparer un voyage" },
  { id: "two", title: "Lire chaque jour", description: "Découvrir de nouveaux auteurs" },
  { id: "three", title: "Bouger", description: "" },
];

test("la recherche porte sur le titre et la description, sans tenir compte des accents ni de la casse", () => {
  assert.deepEqual(searchGoals(goals, "  DECOUVRIR ").map((goal) => goal.id), ["one", "two"]);
  assert.deepEqual(searchGoals(goals, "VOYAGE").map((goal) => goal.id), ["one"]);
  assert.deepEqual(searchGoals(goals, "absent"), []);
});

test("une recherche vide ou composée d'espaces conserve tous les objectifs", () => {
  assert.deepEqual(searchGoals(goals, ""), goals);
  assert.deepEqual(searchGoals(goals, "   "), goals);
});
