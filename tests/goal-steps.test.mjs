import assert from "node:assert/strict";
import { after, test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

const server = await createServer({
  configFile: false,
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, hmr: false },
  appType: "custom",
});
after(() => server.close());

const { StepList } = await server.ssrLoadModule("/src/features/goals/components/StepList.tsx");
const steps = Array.from({ length: 6 }, (_, index) => ({
  id: String(index),
  title: `Étape ${index + 1}`,
  completed: index === 5,
}));

test("la liste défile uniquement au-delà de cinq étapes et conserve toutes les étapes", () => {
  const render = (items) => renderToStaticMarkup(createElement(StepList, {
    steps: items, onToggle() {}, compact: true,
  }));
  assert.doesNotMatch(render(steps.slice(0, 5)), /data-slot="scroll-area"/);
  const html = render(steps);
  assert.match(html, /data-slot="scroll-area"/);
  assert.match(html, /data-slot="scroll-area-viewport"/);
  assert.equal((html.match(/<li>/g) ?? []).length, 6);
  assert.match(html, /aria-label="Décocher : Étape 6" aria-pressed="true"/);
  assert.match(render([]), /Ajoute quelques petites étapes/);
});
