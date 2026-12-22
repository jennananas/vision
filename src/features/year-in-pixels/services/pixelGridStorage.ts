import type { PixelGrid } from "../types/pixelGrid";

const STORAGE_KEY = "petal-vision-board-pixel-grids-v1";
const TEMPLATE_IDS = new Set([
  "mood-template",
  "sport-template",
  "sleep-template",
  "reading-template",
]);

const currentYear = () => new Date().getFullYear();

export const createPixelGridTemplates = (): PixelGrid[] => [
  {
    id: "mood-template",
    name: "Humeur",
    year: currentYear(),
    type: "scale",
    legend: [
      { id: "mood-hard", label: "Difficile", color: "#2d3b46" },
      { id: "mood-tired", label: "Bof", color: "#a9b9c5" },
      { id: "mood-neutral", label: "Neutre", color: "#a9b58e" },
      { id: "mood-calm", label: "Bien", color: "#f2c1cf" },
      { id: "mood-joyful", label: "Super", color: "#b96c76" },
    ],
    days: {},
  },
  {
    id: "sport-template",
    name: "Sport",
    year: currentYear(),
    type: "scale",
    legend: [
      { id: "sport-rest", label: "Repos", color: "#f3ccd4" },
      { id: "sport-light", label: "Doux", color: "#dc9da9" },
      { id: "sport-active", label: "Actif", color: "#c47786" },
      { id: "sport-intense", label: "Intense", color: "#924f5d" },
    ],
    days: {},
  },
  {
    id: "sleep-template",
    name: "Sommeil",
    year: currentYear(),
    type: "scale",
    legend: [
      { id: "sleep-short", label: "Court", color: "#dce5ce" },
      { id: "sleep-okay", label: "Correct", color: "#b5c694" },
      { id: "sleep-good", label: "Bon", color: "#91a775" },
      { id: "sleep-great", label: "Excellent", color: "#617b4e" },
    ],
    days: {},
  },
  {
    id: "reading-template",
    name: "Lecture",
    year: currentYear(),
    type: "scale",
    legend: [
      { id: "reading-none", label: "Aucune", color: "#d8e2eb" },
      { id: "reading-short", label: "Quelques pages", color: "#afc0cd" },
      { id: "reading-good", label: "Un chapitre", color: "#849bab" },
      { id: "reading-long", label: "Longue lecture", color: "#536e80" },
    ],
    days: {},
  },
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isLegendItem(value: unknown): value is PixelGrid["legend"][number] {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === "string" &&
    typeof value.label === "string" &&
    typeof value.color === "string" &&
    /^#[0-9a-f]{6}$/i.test(value.color)
  );
}

function isPixelGrid(value: unknown): value is PixelGrid {
  if (!isRecord(value)) return false;
  if (
    typeof value.id !== "string" ||
    typeof value.name !== "string" ||
    typeof value.year !== "number" ||
    !Number.isInteger(value.year) ||
    (value.type !== undefined &&
      value.type !== "scale" &&
      value.type !== "boolean") ||
    !Array.isArray(value.legend) ||
    value.legend.length === 0 ||
    !value.legend.every(isLegendItem) ||
    !isRecord(value.days)
  ) {
    return false;
  }

  const legendIds = new Set(value.legend.map((item) => item.id));
  return Object.entries(value.days).every(
    ([date, legendId]) =>
      /^\d{4}-\d{2}-\d{2}$/.test(date) &&
      typeof legendId === "string" &&
      legendIds.has(legendId),
  );
}

export function isPixelGridTemplateId(id: string) {
  return TEMPLATE_IDS.has(id);
}

export const pixelGridStorage = {
  load(): {
    grids: PixelGrid[];
    deletedTemplateIds: string[];
    error: string | null;
  } {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw === null) {
        return { grids: createPixelGridTemplates(), deletedTemplateIds: [], error: null };
      }

      const parsed: unknown = JSON.parse(raw);
      const savedGrids = Array.isArray(parsed)
        ? parsed
        : isRecord(parsed) && Array.isArray(parsed.grids)
          ? parsed.grids
          : null;
      const deletedTemplateIds =
        isRecord(parsed) && Array.isArray(parsed.deletedTemplateIds)
          ? parsed.deletedTemplateIds
          : [];
      if (
        !savedGrids ||
        !savedGrids.every(isPixelGrid) ||
        !deletedTemplateIds.every(
          (id) => typeof id === "string" && TEMPLATE_IDS.has(id),
        )
      ) {
        return {
          grids: [],
          deletedTemplateIds: [],
          error: "Les grilles enregistrées sont illisibles. Crée une nouvelle grille pour continuer.",
        };
      }

      const templates = createPixelGridTemplates();
      const grids: PixelGrid[] = savedGrids.map((grid) => ({
        ...grid,
        type: grid.type ?? "scale",
      }));
      const savedTemplateIds = new Set(grids.map((grid) => grid.id));
      const deletedTemplateIdSet = new Set(deletedTemplateIds);
      return {
        grids: [
          ...grids,
          ...templates.filter(
            (grid) =>
              !savedTemplateIds.has(grid.id) &&
              !deletedTemplateIdSet.has(grid.id),
          ),
        ],
        deletedTemplateIds,
        error: null,
      };
    } catch {
      return {
        grids: [],
        deletedTemplateIds: [],
        error: "Impossible de lire les grilles enregistrées sur cet appareil.",
      };
    }
  },

  save(grids: PixelGrid[], deletedTemplateIds: string[]): string | null {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ grids, deletedTemplateIds }),
      );
      return null;
    } catch {
      return "Impossible d'enregistrer les grilles sur cet appareil.";
    }
  },
};
