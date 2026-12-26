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
const dietCss = await readFile(new URL("../src/features/diet-journal/diet-journal.css", import.meta.url), "utf8");
const paletteMigration = await readFile(new URL("../supabase/migrations/202612240004_blue_dreamland_palettes.sql", import.meta.url), "utf8");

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

function blend(foreground, background, opacity) {
  const channels = (color) => color.match(/[0-9a-f]{2}/gi).map((part) => parseInt(part, 16));
  const backgroundChannels = channels(background);
  return `#${channels(foreground).map((value, index) =>
    Math.round(value * opacity + backgroundChannels[index] * (1 - opacity)).toString(16).padStart(2, "0")
  ).join("")}`;
}

test("les choix de palette sélectionnent la valeur du profil et rejettent les valeurs inconnues", () => {
  assert.equal(isPaletteId("night"), true);
  assert.equal(isPaletteId("unknown"), false);
  const props = {
    profile: { username: "Test", avatarUrl: null, palette: "night" },
    error: null, hiddenPages: [], isSavingPages: false,
    onRestorePage() {}, onUploadAvatar() {}, onUpdateUsername() {},
    onUpdatePalette() {}, onSignOut() {},
    calendar: { configured: false, connected: false, ready: false, events: [], error: null, loading: false, connect() {}, disconnect() {}, refresh() {} },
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
  for (const [id, label] of [["blue", "Blue"], ["dreamland", "Dreamland"]]) {
    assert.equal(isPaletteId(id), true);
    const selected = renderToStaticMarkup(createElement(ProfileSettings, {
      ...props, profile: { ...props.profile, palette: id },
    }));
    assert.match(selected, new RegExp(`<input[^>]*checked=""[^>]*value="${id}"`));
    assert.match(selected, new RegExp(`>${label}<`));
  }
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
      [color("ink"), color("sage")],
      [color("ink"), color("misty")],
    ]) {
      assert.ok(contrast(foreground, background) >= 4.5, `${id}: ${foreground} sur ${background}`);
    }
  }
});

test("les cartes KPI du Diet journal suivent chaque thème et gardent un texte lisible", () => {
  const metricRules = ["pink", "blue", "lilac", "yellow", "green"].map((name) => {
    const rule = dietCss.match(new RegExp(`\\.diet-metric\\.${name}\\s*\\{\\s*background:\\s*var\\(--theme-([\\w-]+),\\s*(#[0-9a-f]{6})\\)`, "i"));
    assert.ok(rule, `couleur de la carte ${name}`);
    return { token: rule[1], fallback: rule[2] };
  });
  const planRules = [
    dietCss.match(/\.diet-plan-kpis > :is\(div, button\) \{[^}]*background:\s*var\(--theme-([\w-]+),\s*(#[0-9a-f]{6})\)/i),
    dietCss.match(/\.diet-plan-kpis > :nth-child\(2\) \{\s*background:\s*var\(--theme-([\w-]+),\s*(#[0-9a-f]{6})\)/i),
  ];
  assert.ok(planRules.every(Boolean), "les deux cartes du plan utilisent la palette");
  assert.match(dietCss, /\.diet-metric \{[^}]*color:\s*var\(--theme-ink,\s*#4d315a\)/i);
  assert.match(dietCss, /\.diet-plan-kpis > :is\(div, button\) \{[^}]*color:\s*var\(--theme-ink,\s*#4d315a\)/i);
  const backgrounds = [...metricRules, ...planRules.map((rule) => ({ token: rule[1], fallback: rule[2] }))];
  for (const { fallback } of backgrounds) assert.ok(contrast("#4d315a", fallback) >= 4.5, `défaut : ${fallback}`);
  for (const { id } of palettes.filter((palette) => palette.id !== "default")) {
    const block = css.match(new RegExp(`:root\\[data-palette="${id}"\\] \\{([^}]+)\\}`))[1];
    const color = (name) => block.match(new RegExp(`--theme-${name}:\\s*(#[0-9a-f]{6})`, "i"))[1];
    for (const { token } of backgrounds) {
      assert.ok(contrast(color("ink"), color(token)) >= 4.5, `${id}: texte sur ${token}`);
    }
  }
});

test("les cercles du débrief suivent les couleurs du thème et restent visibles", () => {
  const rings = [".diet-ring", ".diet-ring.pink"].map((selector) => {
    const escaped = selector.replaceAll(".", "\\.");
    const rule = dietCss.match(new RegExp(`:root\\[data-palette\\]:not\\(\\[data-palette="default"\\]\\) ${escaped}\\s*\\{\\s*border-color:\\s*color-mix\\(in srgb,\\s*var\\(--theme-([\\w-]+)\\),\\s*var\\(--theme-ink\\)\\s*(\\d+)%\\)`));
    assert.ok(rule, `couleur du cercle ${selector}`);
    return { token: rule[1], inkRatio: Number(rule[2]) / 100 };
  });
  for (const { id } of palettes.filter((palette) => palette.id !== "default")) {
    const block = css.match(new RegExp(`:root\\[data-palette="${id}"\\] \\{([^}]+)\\}`))[1];
    const color = (name) => block.match(new RegExp(`--theme-${name}:\\s*(#[0-9a-f]{6})`, "i"))[1];
    for (const { token, inkRatio } of rings) {
      const ring = blend(color("ink"), color(token), inkRatio);
      assert.ok(contrast(ring, color("soft")) >= 3, `${id}: cercle ${token} sur le fond du débrief`);
    }
  }
});

test("les nouvelles palettes utilisent les cinq couleurs des modèles avec un contraste lisible", () => {
  const examples = {
    blue: ["#133c55", "#386fa4", "#59a5d8", "#84d2f6", "#91e5f6"],
    dreamland: ["#cdb4db", "#ffc8dd", "#ffafcc", "#bde0fe", "#a2d2ff"],
  };
  for (const [id, expected] of Object.entries(examples)) {
    const block = css.match(new RegExp(`:root\\[data-palette="${id}"\\] \\{([^}]+)\\}`))[1];
    for (const hex of expected) assert.ok(block.includes(hex), `${id} utilise ${hex}`);
    const color = (name) => block.match(new RegExp(`--theme-${name}:\\s*(#[0-9a-f]{6})`, "i"))[1];
    for (const [foreground, background] of [
      ["#fffaf6", color("primary")],
      [color("ink"), color("soft")],
      [color("ink"), color("accent")],
      [color("muted"), color("soft")],
    ]) {
      assert.ok(contrast(foreground, background) >= 4.5, `${id}: ${foreground} sur ${background}`);
    }
  }
});

test("les descriptions des objectifs accomplis restent lisibles avec les nouvelles palettes", () => {
  const rule = css.match(/:root:is\(\[data-palette="blue"\], \[data-palette="dreamland"\]\) :is\(\s*\.goal-card\.is-done \.goal-content,[^}]+\)\s*\{\s*opacity:\s*([\d.]+);/);
  assert.ok(rule, "l'opacité des objectifs accomplis est définie pour les nouvelles palettes");
  const opacity = Number(rule[1]);
  for (const id of ["blue", "dreamland"]) {
    const block = css.match(new RegExp(`:root\\[data-palette="${id}"\\] \\{([^}]+)\\}`))[1];
    const color = (name) => block.match(new RegExp(`--theme-${name}:\\s*(#[0-9a-f]{6})`, "i"))[1];
    const surface = color("surface");
    const foreground = blend(color("muted"), surface, opacity);
    assert.ok(contrast(foreground, surface) >= 4.5, `${id}: description d'objectif accompli`);
  }
});

test("la migration conserve les anciennes palettes et autorise les nouvelles", () => {
  const allowed = [...paletteMigration.match(/check\s*\(palette\s+in\s*\(([^)]+)\)/i)[1].matchAll(/'([^']+)'/g)].map((match) => match[1]).sort();
  assert.deepEqual(allowed, palettes.map(({ id }) => id).sort());
});

test("les palettes claires conservent le fond Vision", () => {
  for (const id of ["tropical", "latte", "green", "blue", "dreamland"]) {
    const block = css.match(new RegExp(`:root\\[data-palette="${id}"\\] \\{([^}]+)\\}`))[1];
    assert.match(block, /--theme-bg:\s*#fffaf6\b/i);
  }
});
