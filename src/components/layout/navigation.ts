import {
  Archive,
  CalendarDays,
  Grid3X3,
  Heart,
  Goal,
  House,
  Orbit,
  Sparkles,
  ListChecks,
  Apple,
} from "lucide-react";

export const navigationItems = [
  { page: "dashboard", label: "Dashboard", icon: House },
  { page: "goal", label: "Goals", icon: Goal },
  { page: "routines", label: "Routines", icon: ListChecks },
  { page: "pixels", label: "Year in pixels", icon: Grid3X3 },
  { page: "arcs", label: "Arcs", icon: Orbit },
  { page: "wishlist", label: "Wishlist", icon: Heart },
  { page: "victories", label: "Victoires", icon: Sparkles },
  { page: "archive", label: "Archives", icon: Archive },
  { page: "diet", label: "Diet journal", icon: Apple },
  { page: "bilan", label: "Bilan", icon: CalendarDays },
] as const;

export type Page = (typeof navigationItems)[number]["page"];

export const DEFAULT_PAGE: Page = "dashboard";

export function availablePage(page: Page | null, hiddenPages: readonly Page[]): Page | null {
  if (page && !hiddenPages.includes(page)) return page;
  return navigationItems.find((item) => !hiddenPages.includes(item.page))?.page ?? null;
}

export function isPage(value: unknown): value is Page {
  return navigationItems.some((item) => item.page === value);
}

export function normalizeHiddenPages(value: unknown): Page[] | null {
  if (!Array.isArray(value)) return null;
  const pages = value.map((page: unknown) => page === "home" ? "goal" : page);
  return pages.every(isPage) ? [...new Set(pages)] : null;
}

export function normalizeNavigationOrder(value: unknown): Page[] {
  if (!Array.isArray(value)) return navigationItems.map(({ page }) => page);
  const known = value.filter(isPage);
  const unique = [...new Set(known)];
  const defaults = navigationItems.map(({ page }) => page);
  return [...unique, ...defaults.filter((page) => !unique.includes(page))];
}

export function moveNavigationPage(order: Page[], dragged: Page, target: Page, placement: "before" | "after"): Page[] {
  if (dragged === target || !order.includes(dragged) || !order.includes(target)) return order;
  const next = order.filter((page) => page !== dragged);
  const targetIndex = next.indexOf(target);
  next.splice(targetIndex + (placement === "after" ? 1 : 0), 0, dragged);
  return next;
}
