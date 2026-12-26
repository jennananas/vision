import { addDays, daysBetween } from "../../arcs/services/arcDates";
import type { Wish, Wishlist } from "../types/wishlist";

export const WAIT_DAYS = 30;
export const DEFAULT_CATEGORIES = ["Tech", "Maison", "Sport", "Mode", "Loisirs"];
export type WishSort = "ready" | "price" | "recent";
export type WishListFilter = string | null | undefined;

export function filterWishesByList(items: Wish[], listId: WishListFilter): Wish[] {
  if (listId === undefined) return items;
  return items.filter((item) => (item.listId ?? null) === listId);
}

export function deleteWishList(wishlist: Wishlist, listId: string): Wishlist {
  return {
    ...wishlist,
    lists: (wishlist.lists ?? []).filter((list) => list.id !== listId),
    items: wishlist.items.map((item) =>
      item.listId === listId ? { ...item, listId: null } : item,
    ),
  };
}

export function decisionDate(wish: Pick<Wish, "addedOn">): string {
  return addDays(wish.addedOn, WAIT_DAYS);
}

export function remainingDays(wish: Pick<Wish, "addedOn">, today: string): number {
  return Math.max(0, daysBetween(today, decisionDate(wish)));
}

export function canAbandonWish(wish: Pick<Wish, "status">): boolean {
  return wish.status === "pending";
}

export function wishlistStats(items: Wish[], today: string) {
  const pending = items.filter((item) => item.status === "pending");
  return {
    thinking: pending.filter((item) => remainingDays(item, today) > 0).length,
    ready: pending.filter((item) => remainingDays(item, today) === 0).length,
    budget: pending.reduce((total, item) => total + item.priceCents, 0),
    saved: items.filter((item) => item.status === "abandoned")
      .reduce((total, item) => total + item.priceCents, 0),
  };
}

export function formatPrice(cents: number): string {
  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: cents % 100 === 0 ? 0 : 2,
  }).format(cents / 100);
}

export function parsePrice(value: string): number | null {
  const normalized = value.trim().replace(",", ".");
  if (!/^\d+(?:\.\d{1,2})?$/.test(normalized)) return null;
  const [whole, fraction = ""] = normalized.split(".");
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return Number.isSafeInteger(cents) && cents <= 99_999_999 ? cents : null;
}

function normalize(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("fr");
}

export function selectWishes(
  items: Wish[],
  options: { category: string | null; search: string; sort: WishSort; decided: boolean },
): Wish[] {
  const search = normalize(options.search.trim());
  return items.filter((item) =>
    (options.decided ? item.status !== "pending" : item.status === "pending") &&
    (!options.category || item.category === options.category) &&
    (!search || [item.title, item.description, item.category].some((text) => normalize(text).includes(search))),
  ).sort((a, b) => {
    if (options.sort === "price") return a.priceCents - b.priceCents;
    if (options.sort === "recent") return b.createdAt.localeCompare(a.createdAt);
    return a.addedOn.localeCompare(b.addedOn) || a.createdAt.localeCompare(b.createdAt);
  });
}
