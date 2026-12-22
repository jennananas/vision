import { useEffect, useState } from "react";
import {
  isPixelGridTemplateId,
  pixelGridStorage,
} from "../services/pixelGridStorage";
import type {
  CreatePixelGridInput,
  PixelGrid,
  PixelGridLegendItem,
} from "../types/pixelGrid";

const createId = () =>
  globalThis.crypto?.randomUUID?.() ??
  `pixel-grid-${Date.now()}-${Math.random()}`;

export function usePixelGrids() {
  const [initialState] = useState(() => pixelGridStorage.load());
  const [grids, setGrids] = useState(initialState.grids);
  const [deletedTemplateIds, setDeletedTemplateIds] = useState(
    initialState.deletedTemplateIds,
  );
  const [storageError, setStorageError] = useState(initialState.error);
  const [hasChanged, setHasChanged] = useState(false);

  useEffect(() => {
    if (initialState.error && !hasChanged) return;
    setStorageError(pixelGridStorage.save(grids, deletedTemplateIds));
  }, [deletedTemplateIds, grids, hasChanged, initialState.error]);

  function addGrid(input: CreatePixelGridInput) {
    const grid: PixelGrid = {
      id: createId(),
      name: input.name.trim(),
      year: new Date().getFullYear(),
      type: input.type,
      legend: input.legend,
      days: {},
    };
    setHasChanged(true);
    setGrids((current) => [grid, ...current]);
    return grid;
  }

  function paintDay(gridId: string, date: string, legendId: string | null) {
    setHasChanged(true);
    setGrids((current) =>
      current.map((grid) => {
        if (grid.id !== gridId) return grid;

        const days = { ...grid.days };
        if (legendId === null) {
          delete days[date];
        } else {
          days[date] = legendId;
        }
        return { ...grid, days };
      }),
    );
  }

  function resetGrid(gridId: string) {
    setHasChanged(true);
    setGrids((current) =>
      current.map((grid) =>
        grid.id === gridId ? { ...grid, days: {} } : grid,
      ),
    );
  }

  function updateLegend(gridId: string, legend: PixelGridLegendItem[]) {
    setHasChanged(true);
    setGrids((current) =>
      current.map((grid) =>
        grid.id === gridId ? { ...grid, legend } : grid,
      ),
    );
  }

  function deleteGrid(gridId: string) {
    setHasChanged(true);
    setGrids((current) => current.filter((grid) => grid.id !== gridId));
    if (isPixelGridTemplateId(gridId)) {
      setDeletedTemplateIds((current) =>
        current.includes(gridId) ? current : [...current, gridId],
      );
    }
  }

  return {
    grids,
    storageError,
    addGrid,
    paintDay,
    resetGrid,
    updateLegend,
    deleteGrid,
  };
}
