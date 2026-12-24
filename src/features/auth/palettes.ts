export const palettes = [
  { id: "default", label: "Vision", colors: ["#fff7e6", "#f7c8d3", "#b46a72", "#a8b58a", "#2d3a47"] },
  { id: "tropical", label: "Tropical", colors: ["#264653", "#2a9d8f", "#8ab17d", "#e9c46a", "#f4a261", "#e76f51"] },
  { id: "peach", label: "Peach", colors: ["#f08080", "#f4978e", "#f8ad9d", "#fbc4ab", "#ffdab9"] },
  { id: "night", label: "Nuit", colors: ["#231b35", "#25213a", "#28283f", "#45415f", "#58506b", "#6d5872"] },
  { id: "latte", label: "Latte", colors: ["#ede0d4", "#e6ccb2", "#ddb892", "#b08968", "#9c6644", "#7f5539"] },
  { id: "blue", label: "Blue", colors: ["#133c55", "#386fa4", "#59a5d8", "#84d2f6", "#91e5f6"] },
  { id: "dreamland", label: "Dreamland", colors: ["#cdb4db", "#ffc8dd", "#ffafcc", "#bde0fe", "#a2d2ff"] },
  // Keep the existing ID so saved Green preferences become Spring.
  { id: "green", label: "Spring", colors: ["#619b2b", "#8db16d", "#d992b3", "#e7b5d5", "#f1d2e8"] },
] as const;

export type PaletteId = (typeof palettes)[number]["id"];

export function isPaletteId(value: unknown): value is PaletteId {
  return palettes.some(({ id }) => id === value);
}
