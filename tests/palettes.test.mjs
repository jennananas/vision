import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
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

const { palettes, isPaletteId } = await server.ssrLoadModule("/src/features/auth/palettes.ts");
const { ProfileSettings } = await server.ssrLoadModule("/src/features/auth/components/ProfileSettings.tsx");
const css = await readFile(new URL("../src/styles/palettes.css", import.meta.url), "utf8");

function luminance(hex) {
  const channels = hex.match(/[0-9a-f]{2}/gi).map((part) => {
    const value = parseInt(part, 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrast(first, second) {
  const values = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (values[0] + 0.05) / (values[1] + 0.05);
}

test("les choix de palette sélectionnent la valeur du profil et rejettent les valeurs inconnues", () => {
  assert.equal(isPaletteId("night"), true);
  assert.equal(isPaletteId("unknown"), false);
  const props = {
    profile: { username: "Test", avatarUrl: null, palette: "night" },
    error: null, hiddenPages: [], isSavingPages: false,
    onRestorePage() {}, onUploadAvatar() {}, onUpdateUsername() {},
    onUpdatePalette() {}, onSignOut() {},
  };
  const html = renderToStaticMarkup(createElement(ProfileSettings, props));
  assert.match(html, /<input[^>]*checked=""[^>]*value="night"/);
  assert.equal((html.match(/name="app-palette"/g) ?? []).length, palettes.length);
  const spring = renderToStaticMarkup(createElement(ProfileSettings, {
    ...props, profile: { ...props.profile, palette: "green" },
  }));
  assert.match(spring, /<input[^>]*checked=""[^>]*value="green"/);
  assert.match(spring, />Spring</);
  assert.doesNotMatch(spring, />Green</);
});

test("les couleurs principales de chaque palette gardent un contraste lisible", () => {
  for (const { id } of palettes.filter((palette) => palette.id !== "default")) {
    const block = css.match(new RegExp(`:root\\[data-palette="${id}"\\] \\{([^}]+)\\}`))[1];
    const color = (name) => block.match(new RegExp(`--theme-${name}:\\s*(#[0-9a-f]{6})`, "i"))[1];
    for (const [foreground, background] of [
      ["#ffffff", color("primary")],
      [color("ink"), color("surface")],
      [color("muted"), color("surface")],
      [color("sidebar-text"), color("sidebar")],
      [color("sidebar-active-text"), color("sidebar-active")],
      [color("ink"), color("blush")],
      [color("ink"), color("misty")],
    ]) {
      assert.ok(contrast(foreground, background) >= 4.5, `${id}: ${foreground} sur ${background}`);
    }
  }
});

test("les palettes tropicale, latte et spring conservent le fond Vision", () => {
  for (const id of ["tropical", "latte", "green"]) {
    const block = css.match(new RegExp(`:root\\[data-palette="${id}"\\] \\{([^}]+)\\}`))[1];
    assert.match(block, /--theme-bg:\s*#fffaf6\b/i);
  }
});
