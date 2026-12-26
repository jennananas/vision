import { useState } from "react";
import { Check, ExternalLink, Gift, LockKeyhole, MoreHorizontal, Pencil, RotateCcw, Trash2 } from "lucide-react";
import { ContextMenu, DropdownMenu } from "radix-ui";
import { formatDate } from "../../arcs/services/arcDates";
import { decisionDate, formatPrice, remainingDays, WAIT_DAYS } from "../services/wishlist";
import type { Wish, WishStatus } from "../types/wishlist";

interface WishCardProps {
  wish: Wish;
  today: string;
  colorIndex: number;
  listName?: string;
  onEdit: () => void;
  onDelete: () => void;
  onDecide: (status: WishStatus) => void;
  onAbandon: () => void;
}

export function WishCard({ wish, today, colorIndex, listName, onEdit, onDelete, onDecide, onAbandon }: WishCardProps) {
  const [failedImage, setFailedImage] = useState("");
  const remaining = remainingDays(wish, today);
  const progress = Math.max(0, Math.min(100, (WAIT_DAYS - remaining) / WAIT_DAYS * 100));
  const ready = remaining === 0;

  return (
    <ContextMenu.Root>
      <ContextMenu.Trigger asChild>
        <article className="wish-card">
          <div className={`wish-card-image wish-card-image--${colorIndex % 4}`}>
            {wish.image && failedImage !== wish.image
              ? <img src={wish.image} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setFailedImage(wish.image)} />
              : <Gift size={42} strokeWidth={1.5} aria-hidden="true" />}
            <span className="wish-card-category">{wish.category}</span>
            <div className="wish-card-controls">
              <span className={`wish-ring${ready ? " is-ready" : ""}`} style={{ background: `conic-gradient(var(--wish-ring-color) ${progress}%, var(--wish-ring-track) 0)` }} aria-label={ready ? "Prête à décider" : `Encore ${remaining} jours de réflexion`}>
                <span>{ready ? <Check size={16} aria-hidden="true" /> : remaining}</span>
              </span>
              <DropdownMenu.Root>
                <DropdownMenu.Trigger asChild>
                  <button type="button" className="wish-menu-trigger" aria-label={`Options de ${wish.title}`}><MoreHorizontal size={19} /></button>
                </DropdownMenu.Trigger>
                <DropdownMenu.Portal>
                  <DropdownMenu.Content className="sidebar-context-menu" align="end">
                    <DropdownMenu.Item className="sidebar-context-item" onSelect={onEdit}><Pencil size={15} /> Modifier</DropdownMenu.Item>
                    {wish.status !== "pending" && <DropdownMenu.Item className="sidebar-context-item" onSelect={() => onDecide("pending")}><RotateCcw size={15} /> Remettre en attente</DropdownMenu.Item>}
                    {wish.status === "pending" && <DropdownMenu.Item className="sidebar-context-item" onSelect={onAbandon}><LockKeyhole size={15} /> Abandonner maintenant</DropdownMenu.Item>}
                    <DropdownMenu.Item className="sidebar-context-item" onSelect={onDelete}><Trash2 size={15} /> Supprimer</DropdownMenu.Item>
                  </DropdownMenu.Content>
                </DropdownMenu.Portal>
              </DropdownMenu.Root>
            </div>
          </div>
          <div className="wish-card-body">
            <div className="wish-card-heading"><h3>{wish.title}</h3><strong>{formatPrice(wish.priceCents)}</strong></div>
            {listName && <span className="wish-card-list">Liste : {listName}</span>}
            {wish.description && <p className="wish-card-description">{wish.description}</p>}
            <p className="wish-card-meta">Ajoutée le {formatDate(wish.addedOn)} {wish.link && <a href={wish.link} target="_blank" rel="noopener noreferrer">Voir le lien <ExternalLink size={12} /></a>}</p>
            {wish.status !== "pending" ? (
              <div className="wish-card-status">{wish.status === "purchased" ? "Achetée ✓" : "Abandonnée"}</div>
            ) : ready ? (
              <div className="wish-decisions">
                <button type="button" className="wish-primary" onClick={() => onDecide("purchased")}>Je l’achète</button>
                <button type="button" className="wish-secondary" onClick={() => onDecide("abandoned")}>J’y renonce</button>
              </div>
            ) : (
              <div className="wish-card-lock"><LockKeyhole size={14} /> Décision possible le {formatDate(decisionDate(wish))}</div>
            )}
            {wish.status === "pending" && !ready && (
              <button type="button" className="wish-text-button wish-abandon-button" onClick={onAbandon}>Abandonner cette envie</button>
            )}
          </div>
        </article>
      </ContextMenu.Trigger>
      <ContextMenu.Portal>
        <ContextMenu.Content className="sidebar-context-menu">
          <ContextMenu.Item className="sidebar-context-item" onSelect={onEdit}><Pencil size={15} /> Modifier</ContextMenu.Item>
          {wish.status !== "pending" && <ContextMenu.Item className="sidebar-context-item" onSelect={() => onDecide("pending")}><RotateCcw size={15} /> Remettre en attente</ContextMenu.Item>}
          {wish.status === "pending" && <ContextMenu.Item className="sidebar-context-item" onSelect={onAbandon}><LockKeyhole size={15} /> Abandonner maintenant</ContextMenu.Item>}
          <ContextMenu.Item className="sidebar-context-item" onSelect={onDelete}><Trash2 size={15} /> Supprimer</ContextMenu.Item>
        </ContextMenu.Content>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  );
}
