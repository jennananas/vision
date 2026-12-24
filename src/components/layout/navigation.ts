import {
  Archive,
  CalendarDays,
  Grid3X3,
  Heart,
  House,
  Orbit,
  Sparkles,
  ListChecks,
  LayoutDashboard,
} from "lucide-react";

export const navigationItems = [
  { page: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { page: "home", label: "Mon board", icon: House },
  { page: "routines", label: "Routines", icon: ListChecks },
  { page: "pixels", label: "Year in pixels", icon: Grid3X3 },
  { page: "arcs", label: "Arcs", icon: Orbit },
  { page: "wishlist", label: "Wishlist", icon: Heart },
  { page: "victories", label: "Victoires", icon: Sparkles },
  { page: "archive", label: "Archives", icon: Archive },
  { page: "bilan", label: "Bilan", icon: CalendarDays },
] as const;

export type Page = (typeof navigationItems)[number]["page"];

export function availablePage(page: Page | null, hiddenPages: readonly Page[]): Page | null {
  if (page && !hiddenPages.includes(page)) return page;
  return navigationItems.find((item) => !hiddenPages.includes(item.page))?.page ?? null;
}

export function isPage(value: unknown): value is Page {
  return navigationItems.some((item) => item.page === value);
}
