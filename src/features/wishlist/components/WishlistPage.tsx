import { useMemo, useState } from "react";
import { Plus, Search } from "lucide-react";
import { Modal } from "../../../components/ui/Modal";
import { useToday } from "../../../hooks/useToday";
import { useUserDocument } from "../../../hooks/useUserDocument";
import { todayKey } from "../../arcs/services/arcDates";
import { DEFAULT_CATEGORIES, deleteWishList, filterWishesByList, formatPrice, remainingDays, selectWishes, wishlistStats, type WishListFilter, type WishSort } from "../services/wishlist";
import type { Wish, WishInput, Wishlist, WishStatus } from "../types/wishlist";
import { CategoryCreator } from "./CategoryCreator";
import { WishCard } from "./WishCard";
import { WishForm } from "./WishForm";
import { WishLists } from "./WishLists";
import "./wishlist.css";

const EMPTY_WISHLIST: Wishlist = { categories: DEFAULT_CATEGORIES, items: [], lists: [] };

function createId() {
  return globalThis.crypto?.randomUUID?.() ?? `wish-${Date.now()}-${Math.random()}`;
}

export function WishlistPage({ userId }: { userId: string }) {
  const { data, setData, error, isLoading, isLoaded, retrySave } = useUserDocument<Wishlist>(userId, "wishlist", EMPTY_WISHLIST);
  const today = useToday();
  const [category, setCategory] = useState<string | null>(null);
  const [selectedList, setSelectedList] = useState<WishListFilter>(undefined);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<WishSort>("ready");
  const [decided, setDecided] = useState(false);
  const [editing, setEditing] = useState<Wish | null>(null);
  const [deleting, setDeleting] = useState<Wish | null>(null);
  const [abandoning, setAbandoning] = useState<Wish | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const lists = data.lists ?? [];
  const listItems = useMemo(() => filterWishesByList(data.items, selectedList), [data.items, selectedList]);
  const stats = useMemo(() => wishlistStats(listItems, today), [listItems, today]);
  const visible = useMemo(() => selectWishes(listItems, { category, search, sort, decided }), [listItems, category, search, sort, decided]);

  function addCategory(raw: string): string | null {
    const name = raw.trim().replace(/\s+/g, " ");
    if (!name) return "Saisis un nom de catégorie.";
    if (data.categories.some((existing) => existing.localeCompare(name, "fr", { sensitivity: "base" }) === 0)) {
      return "Cette catégorie existe déjà.";
    }
    setData((current) => ({ ...current, categories: [...current.categories, name] }));
    return null;
  }

  function saveWish(input: WishInput) {
    setData((current) => ({
      ...current,
      items: editing
        ? current.items.map((item) => item.id === editing.id ? { ...item, ...input } : item)
        : [{ ...input, id: createId(), addedOn: todayKey(), createdAt: new Date().toISOString(), status: "pending" }, ...current.items],
    }));
    setFormOpen(false);
    setEditing(null);
    setNotice(editing ? "Envie modifiée." : "Envie ajoutée à ta wishlist.");
  }

  function decide(wish: Wish, status: WishStatus) {
    if (status === "purchased" && remainingDays(wish, todayKey()) > 0) {
      setNotice("Cette envie doit encore mûrir avant de pouvoir être décidée.");
      return;
    }
    setData((current) => ({ ...current, items: current.items.map((item) => item.id === wish.id ? { ...item, status } : item) }));
    setNotice(status === "purchased" ? "Envie marquée comme achetée." : status === "abandoned" ? "Envie abandonnée, ton économie est comptabilisée." : "Envie remise en attente.");
  }

  if (isLoading) return <p role="status">Chargement de ta wishlist…</p>;
  if (!isLoaded) return <section className="wishlist-page"><h1>Ma wishlist</h1><p className="storage-error" role="alert">Impossible de charger ta wishlist : {error}</p><button className="wish-secondary" type="button" onClick={() => window.location.reload()}>Réessayer</button></section>;

  return (
    <section className="wishlist-page">
      {error && <div className="storage-error" role="alert">La wishlist n’a pas pu être enregistrée : {error}. <button type="button" className="wish-text-button" onClick={retrySave}>Réessayer l’enregistrement</button></div>}
      <header className="wishlist-heading">
        <div><h1>Ma wishlist <span>✧</span></h1><p>Chaque envie patiente 30 jours avant d’être achetée. Si elle te fait toujours rêver après ça, tu peux craquer sans culpabilité.</p></div>
        <button className="wish-primary wish-add-button" type="button" onClick={() => { setEditing(null); setFormOpen(true); }}><Plus size={17} /> Ajouter une envie</button>
      </header>
      <div className="wish-kpis" aria-label="Résumé de la wishlist">
        <div className="wish-kpi wish-kpi--rose"><span>En réflexion</span><strong>{stats.thinking}</strong><small>encore en train de mûrir</small></div>
        <div className="wish-kpi wish-kpi--sage"><span>Prêtes à décider</span><strong>{stats.ready}</strong><small>30 jours passés, elles t’attendent</small></div>
        <div className="wish-kpi wish-kpi--light"><span>Budget envisagé</span><strong>{formatPrice(stats.budget)}</strong><small>pour les envies en attente</small></div>
        <div className="wish-kpi wish-kpi--dark"><span>Économisé</span><strong>{formatPrice(stats.saved)}</strong><small>sur les envies abandonnées</small></div>
      </div>

      <WishLists
        lists={lists}
        selected={selectedList}
        onSelect={setSelectedList}
        onCreate={(name) => {
          const id = createId();
          setData((current) => ({ ...current, lists: [...(current.lists ?? []), { id, name }] }));
          setSelectedList(id);
          setNotice("Liste créée.");
        }}
        onRename={(id, name) => {
          setData((current) => ({ ...current, lists: (current.lists ?? []).map((list) => list.id === id ? { ...list, name } : list) }));
          setNotice("Liste modifiée.");
        }}
        onDelete={(id) => {
          setData((current) => deleteWishList(current, id));
          setSelectedList((current) => current === id ? undefined : current);
          setNotice("Liste supprimée. Ses envies sont conservées sans liste.");
        }}
      />
      <div className="wish-view-tabs" role="group" aria-label="Afficher les envies">
        <button type="button" className={!decided ? "is-selected" : ""} aria-pressed={!decided} onClick={() => setDecided(false)}>En attente</button>
        <button type="button" className={decided ? "is-selected" : ""} aria-pressed={decided} onClick={() => setDecided(true)}>Décidées</button>
      </div>
      <div className="wish-toolbar">
        <div className="wish-categories" role="group" aria-label="Filtrer par catégorie">
          <span>Catégorie</span>
          <button type="button" className={category === null ? "is-selected" : ""} aria-pressed={category === null} onClick={() => setCategory(null)}>Toutes</button>
          {data.categories.map((name) => <button key={name} type="button" className={category === name ? "is-selected" : ""} aria-pressed={category === name} onClick={() => setCategory(name)}>{name}</button>)}
          <CategoryCreator onAdd={addCategory} />
        </div>
        <label className="wish-sort">Trier par <select value={sort} onChange={(event) => setSort(event.target.value as WishSort)}><option value="ready">Bientôt prêtes</option><option value="price">Prix croissant</option><option value="recent">Plus récentes</option></select></label>
      </div>
      <div className="wish-search-row">
        <label className="wish-search"><Search size={16} aria-hidden="true" /><span className="sr-only">Rechercher une envie</span><input type="search" placeholder="Rechercher une envie…" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
        <span aria-live="polite">{visible.length} {visible.length > 1 ? "envies" : "envie"}</span>
      </div>
      <p className="wish-notice" role="status">{notice}</p>
      <div className="wish-grid">
        {visible.map((wish) => <WishCard key={wish.id} wish={wish} today={today} colorIndex={Math.max(0, data.categories.indexOf(wish.category))} listName={lists.find((list) => list.id === wish.listId)?.name} onEdit={() => { setEditing(wish); setFormOpen(true); }} onDelete={() => setDeleting(wish)} onDecide={(status) => decide(wish, status)} onAbandon={() => setAbandoning(wish)} />)}
        {!decided && <button className="wish-add-card" type="button" onClick={() => { setEditing(null); setFormOpen(true); }}><span><Plus size={24} /></span><strong>Ajouter une envie</strong></button>}
      </div>
      {visible.length === 0 && <p className="wish-empty">{search.trim() || category ? "Aucune envie ne correspond à ta recherche ou aux filtres." : selectedList !== undefined ? "Aucune envie dans cette sélection pour le moment." : decided ? "Aucune envie décidée pour le moment." : "Ta wishlist est prête à accueillir ta première envie."}</p>}
      {formOpen && <Modal title={editing ? "Modifier mon envie" : "Ajouter une envie"} onClose={() => { setFormOpen(false); setEditing(null); }}><WishForm initial={editing ?? undefined} categories={data.categories} lists={lists} defaultListId={selectedList} today={today} onAddCategory={addCategory} onSubmit={saveWish} onCancel={() => { setFormOpen(false); setEditing(null); }} /></Modal>}
      {deleting && <Modal title="Supprimer cette envie ?" onClose={() => setDeleting(null)}><div className="wish-delete-confirm"><p>« {deleting.title} » sera retirée de ta wishlist et de ses indicateurs.</p><div><button type="button" className="wish-secondary" onClick={() => setDeleting(null)}>Annuler</button><button type="button" className="wish-primary" onClick={() => { setData((current) => ({ ...current, items: current.items.filter((item) => item.id !== deleting.id) })); setDeleting(null); setNotice("Envie supprimée."); }}>Supprimer</button></div></div></Modal>}
      {abandoning && <Modal title="Abandonner cette envie ?" onClose={() => setAbandoning(null)}><div className="wish-delete-confirm"><p>« {abandoning.title} » sera abandonnée avant son délai de 30 jours. Son montant sera ajouté à ton budget économisé.</p><div><button type="button" className="wish-secondary" onClick={() => setAbandoning(null)}>Annuler</button><button type="button" className="wish-primary" onClick={() => { decide(abandoning, "abandoned"); setAbandoning(null); }}>Abandonner</button></div></div></Modal>}
    </section>
  );
}
