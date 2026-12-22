import { useMemo } from "react";
import { useUserDocument } from "../../../hooks/useUserDocument";
import {
  createPixelGridTemplates,
  isPixelGridTemplateId,
} from "../services/pixelGridStorage";
import type {
  CreatePixelGridInput,
  PixelGrid,
  PixelGridLegendItem,
} from "../types/pixelGrid";

const createId = () =>
  globalThis.crypto?.randomUUID?.() ??
  `pixel-grid-${Date.now()}-${Math.random()}`;

interface PixelGridDocument {
  grids: PixelGrid[];
  deletedTemplateIds: string[];
}

export function usePixelGrids(userId: string) {
  const initialState = useMemo<PixelGridDocument>(
    () => ({ grids: createPixelGridTemplates(), deletedTemplateIds: [] }),
    [],
  );
  const {
    data,
    setData,
    error: storageError,
    isLoading,
  } = useUserDocument<PixelGridDocument>(userId, "pixel_grids", initialState);
  const { grids } = data;

  function addGrid(input: CreatePixelGridInput) {
    const grid: PixelGrid = {
      id: createId(),
      name: input.name.trim(),
      year: new Date().getFullYear(),
      type: input.type,
      legend: input.legend,
      days: {},
    };
    setData((current) => ({ ...current, grids: [grid, ...current.grids] }));
    return grid;
  }

  function paintDay(gridId: string, date: string, legendId: string | null) {
    setData((current) => ({
      ...current,
      grids: current.grids.map((grid) => {
        if (grid.id !== gridId) return grid;

        const days = { ...grid.days };
        if (legendId === null) {
          delete days[date];
        } else {
          days[date] = legendId;
        }
        return { ...grid, days };
      }),
    }));
  }

  function resetGrid(gridId: string) {
    setData((current) => ({
      ...current,
      grids: current.grids.map((grid) =>
        grid.id === gridId ? { ...grid, days: {} } : grid,
      ),
    }));
  }

  function updateLegend(gridId: string, legend: PixelGridLegendItem[]) {
    setData((current) => ({
      ...current,
      grids: current.grids.map((grid) =>
        grid.id === gridId ? { ...grid, legend } : grid,
      ),
    }));
  }

  function deleteGrid(gridId: string) {
    setData((current) => ({
      grids: current.grids.filter((grid) => grid.id !== gridId),
      deletedTemplateIds: isPixelGridTemplateId(gridId)
        ? current.deletedTemplateIds.includes(gridId)
          ? current.deletedTemplateIds
          : [...current.deletedTemplateIds, gridId]
        : current.deletedTemplateIds,
    }));
  }

  return {
    grids,
    storageError,
    isLoading,
    addGrid,
    paintDay,
    resetGrid,
    updateLegend,
    deleteGrid,
  };
}
