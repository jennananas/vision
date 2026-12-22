import type { PixelPalette } from "../types/pixelPalette";

const STORAGE_KEY = "petal-vision-board-pixel-palettes-v1";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isPalette(value: unknown): value is PixelPalette {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    value.name.trim().length > 0 &&
    Array.isArray(value.colors) &&
    value.colors.length > 0 &&
    value.colors.every(
      (color) => typeof color === "string" && /^#[0-9a-f]{6}$/i.test(color),
    )
  );
}

export const pixelPaletteStorage = {
  load(): { palettes: PixelPalette[]; error: string | null } {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw === null) return { palettes: [], error: null };

      const parsed: unknown = JSON.parse(raw);
      if (!Array.isArray(parsed) || !parsed.every(isPalette)) {
        return {
          palettes: [],
          error: "Les palettes enregistrées sont illisibles sur cet appareil.",
        };
      }

      return { palettes: parsed, error: null };
    } catch {
      return {
        palettes: [],
        error: "Impossible de lire les palettes enregistrées sur cet appareil.",
      };
    }
  },

  save(palettes: PixelPalette[]): string | null {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(palettes));
      return null;
    } catch {
      return "Impossible d'enregistrer cette palette sur cet appareil.";
    }
  },
};
