import assert from "node:assert/strict";
import { after, test } from "node:test";
import { createServer } from "vite";

const server = await createServer({
  configFile: false,
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, hmr: false },
  appType: "custom",
});
after(() => server.close());

const { decisionDate, remainingDays, wishlistStats, parsePrice, selectWishes, filterWishesByList, deleteWishList, canAbandonWish } =
  await server.ssrLoadModule("/src/features/wishlist/services/wishlist.ts");

const wish = (overrides = {}) => ({
  id: "1", title: "Appareil photo", description: "Voyage au Japon",
  category: "Tech", priceCents: 12900, link: "", image: "",
  addedOn: "2027-03-01", createdAt: "2027-03-01T10:00:00Z",
  status: "pending", ...overrides,
});

test("la décision est accessible après 30 jours calendaires, même au changement d’heure et d’année", () => {
  const item = wish({ addedOn: "2027-03-01" });
  assert.equal(decisionDate(item), "2027-03-31");
  assert.equal(remainingDays(item, "2027-03-30"), 1);
  assert.equal(remainingDays(item, "2027-03-31"), 0);
  assert.equal(remainingDays(item, "2027-04-04"), 0);
  assert.equal(decisionDate(wish({ addedOn: "2026-12-20" })), "2027-01-19");
});

test("une envie en attente peut être abandonnée avant échéance", () => {
  assert.equal(canAbandonWish(wish({ status: "pending" })), true);
  assert.equal(canAbandonWish(wish({ status: "purchased" })), false);
  assert.equal(canAbandonWish(wish({ status: "abandoned" })), false);
});

test("les indicateurs distinguent les envies en attente des achats et des renoncements", () => {
  const items = [
    wish({ id: "ready", addedOn: "2027-01-01", priceCents: 2000 }),
    wish({ id: "thinking", addedOn: "2027-03-01", priceCents: 3001 }),
    wish({ id: "bought", status: "purchased", priceCents: 7000 }),
    wish({ id: "abandoned", status: "abandoned", priceCents: 1250 }),
  ];
  assert.deepEqual(wishlistStats(items, "2027-03-10"), {
    thinking: 1, ready: 1, budget: 5001, saved: 1250,
  });
});

test("les prix sont convertis en centimes sans accepter de montants invalides", () => {
  assert.equal(parsePrice("12,5"), 1250);
  assert.equal(parsePrice("0"), 0);
  assert.equal(parsePrice("1.01"), 101);
  for (const value of ["", "-1", "1.234", "abc", "1000000"]) {
    assert.equal(parsePrice(value), null);
  }
});

test("la recherche, la catégorie, le statut et le tri se combinent", () => {
  const items = [
    wish({ id: "one", title: "Caméra", category: "Tech", priceCents: 3000 }),
    wish({ id: "two", title: "Carnet", description: "Pour la caméra", category: "Tech", priceCents: 1000 }),
    wish({ id: "three", title: "Caméra", category: "Maison", priceCents: 500 }),
    wish({ id: "four", title: "Caméra", category: "Tech", status: "abandoned" }),
  ];
  const options = { category: "Tech", search: " CAMERA ", sort: "price", decided: false };
  assert.deepEqual(selectWishes(items, options).map((item) => item.id), ["two", "one"]);
  assert.deepEqual(selectWishes(items, { ...options, decided: true }).map((item) => item.id), ["four"]);
  assert.deepEqual(selectWishes(items, { ...options, search: "introuvable" }), []);
});

test("le filtre par liste inclut les anciennes envies sans liste et se combine aux autres filtres", () => {
  const items = [
    wish({ id: "legacy" }),
    wish({ id: "unassigned", listId: null }),
    wish({ id: "first", listId: "a", title: "Caméra" }),
    wish({ id: "second", listId: "a", title: "Livre", status: "abandoned" }),
    wish({ id: "third", listId: "b", title: "Caméra" }),
  ];
  assert.equal(filterWishesByList(items, undefined).length, 5);
  assert.deepEqual(filterWishesByList(items, null).map((item) => item.id), ["legacy", "unassigned"]);
  const selected = filterWishesByList(items, "a");
  assert.deepEqual(selectWishes(selected, { category: "Tech", search: "camera", sort: "ready", decided: false }).map((item) => item.id), ["first"]);
  assert.equal(wishlistStats(selected, "2027-03-10").budget, 12900);
});

test("supprimer une liste conserve toutes les envies et détache seulement celles de cette liste", () => {
  const original = {
    categories: ["Tech"],
    lists: [{ id: "a", name: "Pour moi" }, { id: "b", name: "Cadeaux" }],
    items: [wish({ id: "one", listId: "a" }), wish({ id: "two", listId: "a", status: "abandoned" }), wish({ id: "three", listId: "b" }), wish({ id: "legacy" })],
  };
  const updated = deleteWishList(original, "a");
  assert.deepEqual(updated.lists, [{ id: "b", name: "Cadeaux" }]);
  assert.deepEqual(updated.items.map((item) => item.listId ?? null), [null, null, "b", null]);
  assert.deepEqual(updated.items.map((item) => item.status), ["pending", "abandoned", "pending", "pending"]);
  assert.equal(original.items[0].listId, "a");
});
