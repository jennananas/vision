import type { CSSProperties } from "react";
import type { GoalImageCrop } from "../types/goal";

export function goalImageStyle(crop?: GoalImageCrop): CSSProperties | undefined {
  if (!crop) return undefined;

  const position = `${(crop.horizontal + 1) * 50}% ${(crop.vertical + 1) * 50}%`;
  return {
    objectPosition: position,
    transformOrigin: position,
    transform: `scale(${crop.zoom})`,
  };
}
