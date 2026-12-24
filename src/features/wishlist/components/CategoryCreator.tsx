import { useState } from "react";
import { Plus } from "lucide-react";

interface CategoryCreatorProps {
  onAdd: (name: string) => string | null;
}

export function CategoryCreator({ onAdd }: CategoryCreatorProps) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [error, setError] = useState("");

  function add() {
    const message = onAdd(name);
    if (message) {
      setError(message);
      return;
    }
    setName("");
    setError("");
    setOpen(false);
  }

  if (!open) {
    return <button type="button" className="wish-category-add" onClick={() => setOpen(true)}><Plus size={14} /> Catégorie</button>;
  }

  return (
    <div className="wish-category-creator">
      <label>
        <span className="sr-only">Nom de la nouvelle catégorie</span>
        <input autoFocus maxLength={40} placeholder="Nouvelle catégorie" value={name} onChange={(event) => setName(event.target.value)} onKeyDown={(event) => {
          if (event.key === "Enter") { event.preventDefault(); add(); }
          if (event.key === "Escape") { event.stopPropagation(); setOpen(false); setError(""); }
        }} />
      </label>
      <button type="button" onClick={add}>Ajouter</button>
      <button type="button" onClick={() => { setOpen(false); setError(""); }}>Annuler</button>
      {error && <span role="alert">{error}</span>}
    </div>
  );
}
