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

const { availablePage, navigationItems } = await server.ssrLoadModule(
  "/src/components/layout/navigation.ts",
);
const { ProfileSettings } = await server.ssrLoadModule(
  "/src/features/auth/components/ProfileSettings.tsx",
);

test("la navigation ne sélectionne que les modules visibles, même lorsque tous sont masqués", () => {
  const allPages = navigationItems.map(({ page }) => page);
  assert.equal(availablePage("home", ["home"]), "dashboard");
  assert.equal(availablePage("arcs", ["home"]), "arcs");
  assert.equal(availablePage("home", allPages), null);
  assert.equal(availablePage(null, allPages.filter((page) => page !== "bilan")), "bilan");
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
    ...props, hiddenPages: ["arcs", "home"],
  }));
  assert.match(hidden, /Mon board/);
  assert.match(hidden, /Arcs/);
  assert.doesNotMatch(hidden, /Year in pixels/);
  assert.equal((hidden.match(/Réactiver/g) ?? []).length, 2);

  const empty = renderToStaticMarkup(createElement(ProfileSettings, {
    ...props, hiddenPages: [],
  }));
  assert.match(empty, /Aucun module masqué/);
});
