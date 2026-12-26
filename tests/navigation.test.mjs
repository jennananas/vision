import assert from "node:assert/strict";
import { after, test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

const server = await createServer({
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true },
  appType: "custom",
});
after(() => server.close());

const { availablePage, DEFAULT_PAGE, moveNavigationPage, navigationItems, normalizeHiddenPages, normalizeNavigationOrder } = await server.ssrLoadModule(
  "/src/components/layout/navigation.ts",
);
const { ProfileSettings } = await server.ssrLoadModule(
  "/src/features/auth/components/ProfileSettings.tsx",
);

test("la navigation ne sélectionne que les modules visibles, même lorsque tous sont masqués", () => {
  const allPages = navigationItems.map(({ page }) => page);
  assert.equal(DEFAULT_PAGE, "dashboard");
  assert.equal(availablePage(DEFAULT_PAGE, []), "dashboard");
  assert.equal(availablePage(DEFAULT_PAGE, ["dashboard"]), "goal");
  assert.equal(availablePage("arcs", ["goal"]), "arcs");
  assert.equal(availablePage("goal", allPages), null);
  assert.equal(availablePage(null, allPages.filter((page) => page !== "bilan")), "bilan");
});

test("les anciennes préférences masquant le board restent compatibles avec Goals", () => {
  assert.deepEqual(normalizeHiddenPages(["home", "arcs", "goal"]), ["goal", "arcs"]);
  assert.deepEqual(normalizeHiddenPages([]), []);
  assert.equal(normalizeHiddenPages(["home", "inconnu"]), null);
  assert.equal(normalizeHiddenPages(null), null);
});

test("l’ordre de navigation reste complet et conserve les nouveaux modules absents des anciennes préférences", () => {
  assert.deepEqual(normalizeNavigationOrder(["wishlist", "goal"]), [
    "wishlist", "goal", "dashboard", "routines", "pixels", "arcs", "victories", "archive", "diet", "bilan",
  ]);
  assert.deepEqual(normalizeNavigationOrder(["inconnu", "goal", "goal"]), [
    "goal", "dashboard", "routines", "pixels", "arcs", "wishlist", "victories", "archive", "diet", "bilan",
  ]);
});

test("le déplacement avant ou après une cible conserve les modules masqués", () => {
  const order = ["dashboard", "goal", "arcs", "diet"];
  assert.deepEqual(moveNavigationPage(order, "diet", "goal", "before"), ["dashboard", "diet", "goal", "arcs"]);
  assert.deepEqual(moveNavigationPage(order, "dashboard", "arcs", "after"), ["goal", "arcs", "dashboard", "diet"]);
  assert.deepEqual(moveNavigationPage(order, "goal", "goal", "after"), order);
  assert.deepEqual(order, ["dashboard", "goal", "arcs", "diet"]);
});

test("les paramètres affichent seulement les modules masqués à réactiver", () => {
  const props = {
    profile: { username: "Test", avatarUrl: null, palette: "default" },
    error: null,
    isSavingPages: false,
    onRestorePage() {},
    onUploadAvatar() {},
    onUpdateUsername() {},
    onUpdatePalette() {},
    onSignOut() {},
    calendar: { configured: false, connected: false, ready: false, events: [], error: null, loading: false, connect() {}, disconnect() {}, refresh() {} },
  };
  const hidden = renderToStaticMarkup(createElement(ProfileSettings, {
    ...props, hiddenPages: ["arcs", "goal"],
  }));
  assert.match(hidden, /Goals/);
  assert.match(hidden, /Arcs/);
  assert.doesNotMatch(hidden, /Year in pixels/);
  assert.equal((hidden.match(/Réactiver/g) ?? []).length, 2);

  const empty = renderToStaticMarkup(createElement(ProfileSettings, {
    ...props, hiddenPages: [],
  }));
  assert.match(empty, /Aucun module masqué/);
});
