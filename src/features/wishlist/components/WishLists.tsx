import { useState, type FormEvent } from "react";
import { MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
import { ContextMenu, DropdownMenu } from "radix-ui";
import { Modal } from "../../../components/ui/Modal";
import type { WishListFilter } from "../services/wishlist";
import type { WishList } from "../types/wishlist";

interface WishListsProps {
  lists: WishList[];
  selected: WishListFilter;
  onSelect: (id: WishListFilter) => void;
  onCreate: (name: string) => void;
  onRename: (id: string, name: string) => void;
  onDelete: (id: string) => void;
}

export function WishLists({ lists, selected, onSelect, onCreate, onRename, onDelete }: WishListsProps) {
  const [dialog, setDialog] = useState<{ list?: WishList } | null>(null);
  const [deleting, setDeleting] = useState<WishList | null>(null);
  const [name, setName] = useState("");
  const [error, setError] = useState("");

  function openForm(list?: WishList) {
    setName(list?.name ?? "");
    setError("");
    setDialog({ list });
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = name.trim().replace(/\s+/g, " ");
    if (!trimmed) {
      setError("Saisis un nom de liste.");
      return;
    }
    if (lists.some((list) => list.id !== dialog?.list?.id && list.name.localeCompare(trimmed, "fr", { sensitivity: "base" }) === 0)) {
      setError("Cette liste existe déjà.");
      return;
    }
    if (dialog?.list) onRename(dialog.list.id, trimmed);
    else onCreate(trimmed);
    setDialog(null);
  }

  return (
    <>
      <div className="wish-lists" role="group" aria-label="Filtrer par liste">
        <span>Mes listes</span>
        <button type="button" className={`wish-list-filter${selected === undefined ? " is-selected" : ""}`} aria-pressed={selected === undefined} onClick={() => onSelect(undefined)}>Toutes mes envies</button>
        <button type="button" className={`wish-list-filter${selected === null ? " is-selected" : ""}`} aria-pressed={selected === null} onClick={() => onSelect(null)}>Sans liste</button>
        {lists.map((list) => (
          <ContextMenu.Root key={list.id}>
            <ContextMenu.Trigger asChild>
              <div className={`wish-list-chip${selected === list.id ? " is-selected" : ""}`}>
                <button type="button" className="wish-list-select" aria-label={`Afficher la liste ${list.name}`} aria-pressed={selected === list.id} onClick={() => onSelect(list.id)}>{list.name}</button>
                <DropdownMenu.Root>
                  <DropdownMenu.Trigger asChild>
                    <button type="button" className="wish-list-menu" aria-label={`Options de la liste ${list.name}`}><MoreHorizontal size={16} /></button>
                  </DropdownMenu.Trigger>
                  <DropdownMenu.Portal>
                    <DropdownMenu.Content className="sidebar-context-menu" align="end">
                      <DropdownMenu.Item className="sidebar-context-item" onSelect={() => openForm(list)}><Pencil size={15} /> Modifier</DropdownMenu.Item>
                      <DropdownMenu.Item className="sidebar-context-item" onSelect={() => setDeleting(list)}><Trash2 size={15} /> Supprimer</DropdownMenu.Item>
                    </DropdownMenu.Content>
                  </DropdownMenu.Portal>
                </DropdownMenu.Root>
              </div>
            </ContextMenu.Trigger>
            <ContextMenu.Portal>
              <ContextMenu.Content className="sidebar-context-menu">
                <ContextMenu.Item className="sidebar-context-item" onSelect={() => openForm(list)}><Pencil size={15} /> Modifier</ContextMenu.Item>
                <ContextMenu.Item className="sidebar-context-item" onSelect={() => setDeleting(list)}><Trash2 size={15} /> Supprimer</ContextMenu.Item>
              </ContextMenu.Content>
            </ContextMenu.Portal>
          </ContextMenu.Root>
        ))}
        <button type="button" className="wish-list-add" onClick={() => openForm()}><Plus size={14} /> Nouvelle liste</button>
      </div>
      {dialog && (
        <Modal title={dialog.list ? "Modifier la liste" : "Nouvelle liste"} onClose={() => setDialog(null)}>
          <form className="wish-list-form" onSubmit={submit}>
            <label>Nom de la liste<input autoFocus maxLength={40} value={name} onChange={(event) => setName(event.target.value)} placeholder="Pour moi, pour la maison…" /></label>
            {error && <p className="wish-error" role="alert">{error}</p>}
            <div><button type="button" className="wish-secondary" onClick={() => setDialog(null)}>Annuler</button><button type="submit" className="wish-primary">{dialog.list ? "Enregistrer" : "Créer la liste"}</button></div>
          </form>
        </Modal>
      )}
      {deleting && (
        <Modal title="Supprimer cette liste ?" onClose={() => setDeleting(null)}>
          <div className="wish-delete-confirm">
            <p>La liste « {deleting.name} » sera supprimée. Ses envies seront conservées sans liste.</p>
            <div><button type="button" className="wish-secondary" onClick={() => setDeleting(null)}>Annuler</button><button type="button" className="wish-primary" onClick={() => { onDelete(deleting.id); setDeleting(null); }}>Supprimer la liste</button></div>
          </div>
        </Modal>
      )}
    </>
  );
}
