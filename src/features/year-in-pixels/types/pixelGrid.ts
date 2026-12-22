export interface PixelGridLegendItem {
  id: string;
  label: string;
  color: string;
}

export interface PixelGrid {
  id: string;
  name: string;
  year: number;
  type: "scale" | "boolean";
  legend: PixelGridLegendItem[];
  days: Record<string, string>;
}

export interface CreatePixelGridInput {
  name: string;
  type: PixelGrid["type"];
  legend: PixelGridLegendItem[];
}
