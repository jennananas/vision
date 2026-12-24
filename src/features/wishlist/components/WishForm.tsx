import { useState, type ChangeEvent, type FormEvent } from "react";
import { Gift, Upload } from "lucide-react";
import { formatDate } from "../../arcs/services/arcDates";
import { MAX_SOURCE_IMAGE_SIZE, prepareImage } from "../../../lib/prepareImage";
import { decisionDate, formatPrice, parsePrice } from "../services/wishlist";
import type { Wish, WishInput, WishList } from "../types/wishlist";
import { CategoryCreator } from "./CategoryCreator";

interface WishFormProps {
  initial?: Wish;
  categories: string[];
  lists: WishList[];
  defaultListId?: string | null;
  today: string;
  onAddCategory: (name: string) => string | null;
  onSubmit: (input: WishInput) => void;
  onCancel: () => void;
}

function validWebUrl(value: string) {
  if (!value) return true;
  try {
    return ["http:", "https:"].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

export function WishForm({ initial, categories, lists, defaultListId, today, onAddCategory, onSubmit, onCancel }: WishFormProps) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [price, setPrice] = useState(initial ? String(initial.priceCents / 100) : "");
  const [link, setLink] = useState(initial?.link ?? "");
  const [category, setCategory] = useState(initial?.category ?? categories[0]);
  const [listId, setListId] = useState(initial ? initial.listId ?? "" : defaultListId ?? "");
  const [imageUrl, setImageUrl] = useState(initial?.image.startsWith("data:image/") ? "" : initial?.image ?? "");
  const [uploadedImage, setUploadedImage] = useState(initial?.image.startsWith("data:image/") ? initial.image : "");
  const [failedPreview, setFailedPreview] = useState("");
  const [imageError, setImageError] = useState("");
  const [error, setError] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const image = uploadedImage || imageUrl.trim();
  const priceCents = parsePrice(price);

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setImageError("Choisis un fichier image.");
      input.value = "";
      return;
    }
    if (file.size > MAX_SOURCE_IMAGE_SIZE) {
      setImageError("L’image doit faire 15 Mo maximum.");
      input.value = "";
      return;
    }
    setImageError("");
    setIsUploading(true);
    try {
      setUploadedImage(await prepareImage(file));
      setImageUrl("");
      setFailedPreview("");
    } catch (uploadError) {
      setImageError(uploadError instanceof Error ? uploadError.message : "Impossible d’importer cette image.");
    } finally {
      setIsUploading(false);
      input.value = "";
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim()) { setError("Indique le nom de l’objet."); return; }
    if (priceCents === null) { setError("Indique un prix valide entre 0 et 999 999,99 €."); return; }
    if (!category || !categories.includes(category)) { setError("Choisis une catégorie."); return; }
    if (listId && !lists.some((list) => list.id === listId)) { setError("Cette liste n’existe plus. Choisis une autre liste."); return; }
    if (!validWebUrl(link.trim()) || !validWebUrl(imageUrl.trim())) {
      setError("Les liens doivent commencer par http:// ou https://.");
      return;
    }
    if (isUploading || imageError) { setError("Vérifie l’image avant d’enregistrer."); return; }
    onSubmit({ title: title.trim(), description: description.trim(), priceCents, category, listId: listId || null, link: link.trim(), image });
  }

  return (
    <form className="wish-form" onSubmit={submit}>
      <div className="wish-form-fields">
        <label>Nom de l’objet<input autoFocus required maxLength={100} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Une envie à laisser mûrir…" /></label>
        <label>Description <span>(facultatif)</span><textarea rows={3} maxLength={500} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Pourquoi en as-tu envie ?" /></label>
        <div className="wish-form-row">
          <label>Prix (€)<input required inputMode="decimal" value={price} onChange={(event) => setPrice(event.target.value)} placeholder="0,00" /></label>
          <label>Lien <span>(facultatif)</span><input type="url" value={link} onChange={(event) => setLink(event.target.value)} placeholder="https://…" /></label>
        </div>
        <label>Catégorie<select value={category} onChange={(event) => setCategory(event.target.value)}>{categories.map((name) => <option key={name}>{name}</option>)}</select></label>
        <CategoryCreator onAdd={(name) => {
          const message = onAddCategory(name);
          if (!message) setCategory(name.trim().replace(/\s+/g, " "));
          return message;
        }} />
        <label>Liste <span>(facultatif)</span><select value={listId} onChange={(event) => setListId(event.target.value)}><option value="">Sans liste</option>{lists.map((list) => <option key={list.id} value={list.id}>{list.name}</option>)}</select></label>
        <label>URL de l’image <span>(facultatif)</span><input type="url" value={imageUrl} onChange={(event) => { setImageUrl(event.target.value); setUploadedImage(""); setImageError(""); setFailedPreview(""); }} placeholder="https://…" /></label>
        <label className="wish-upload"><Upload size={17} /> {uploadedImage ? "Changer l’image importée" : "Importer une image"}<input type="file" accept="image/*" disabled={isUploading} onChange={(event) => void upload(event)} /></label>
        {uploadedImage && <button className="wish-text-button" type="button" onClick={() => setUploadedImage("")}>Retirer l’image importée</button>}
        {isUploading && <span role="status">Préparation de l’image…</span>}
        {imageError && <div className="wish-error" role="alert">{imageError} <button type="button" className="wish-text-button" onClick={() => setImageError("")}>Ignorer l’erreur</button></div>}
        {image && failedPreview === image && <p className="wish-error" role="alert">L’image ne peut pas être affichée. Vérifie son adresse.</p>}
        {error && <p className="wish-error" role="alert">{error}</p>}
      </div>
      <aside className="wish-preview">
        <p className="section-kicker">APERÇU DE TON ENVIE</p>
        <div className="wish-preview-card">
          <div className="wish-preview-image">{image && failedPreview !== image && (uploadedImage || validWebUrl(image)) ? <img src={image} alt="" referrerPolicy="no-referrer" onError={() => setFailedPreview(image)} /> : <Gift size={37} />}</div>
          <div><strong>{title.trim() || "Ton objet"}</strong><b>{priceCents === null ? "—" : formatPrice(priceCents)}</b></div>
          <small>{category} · ajoutée {initial ? `le ${formatDate(initial.addedOn)}` : "aujourd’hui"}</small>
        </div>
        <div className="wish-preview-date"><small>Tu pourras décider à partir du</small><strong>{formatDate(decisionDate({ addedOn: initial?.addedOn ?? today }))}</strong><span>Après 30 jours de réflexion.</span></div>
        <button className="wish-primary" type="submit" disabled={isUploading}>{initial ? "Enregistrer" : "Mettre dans ma wishlist"}</button>
        <button className="wish-secondary" type="button" onClick={onCancel}>Annuler</button>
      </aside>
    </form>
  );
}
