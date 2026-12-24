import { X } from "lucide-react";
import type { ObjectiveDraft } from "../services/arcUtils";

export function ArcObjectiveFields({ objective, index, autoFocus, onChange, onRemove }: {
  objective: ObjectiveDraft;
  index?: number;
  autoFocus?: boolean;
  onChange: (objective: ObjectiveDraft) => void;
  onRemove?: () => void;
}) {
  const suffix = index === undefined ? "" : ` ${index + 1}`;
  return (
    <div className="arc-objective-draft">
      <div className="arc-input-row">
        <label>{index === undefined ? "Nom de l’objectif" : `Objectif${suffix}`}
          <input autoFocus={autoFocus} value={objective.name} onChange={(event) => onChange({ ...objective, name: event.currentTarget.value })} placeholder="Ex. Faire des pompes" />
        </label>
        {onRemove && <button type="button" className="arc-remove" aria-label={`Retirer l’objectif${suffix}`} onClick={onRemove}><X size={15} /></button>}
      </div>
      <fieldset className="arc-objective-type">
        <legend>Type de l’objectif{suffix}</legend>
        <label><input type="radio" name={`objective-type-${objective.id}`} checked={objective.type === "numeric"} onChange={() => onChange({ ...objective, type: "numeric" })} /> Chiffré</label>
        <label><input type="radio" name={`objective-type-${objective.id}`} checked={objective.type === "boolean"} onChange={() => onChange({ ...objective, type: "boolean" })} /> À accomplir</label>
      </fieldset>
      {objective.type === "numeric" && (
        <div className="arc-date-fields">
          <label>Cible
            <input type="number" min="0" step="any" aria-label={`Cible de l’objectif${suffix}`} value={objective.target} onChange={(event) => onChange({ ...objective, target: event.currentTarget.value })} placeholder="10" />
          </label>
          <label>Unité (facultatif)
            <input aria-label={`Unité de l’objectif${suffix}`} value={objective.unit} onChange={(event) => onChange({ ...objective, unit: event.currentTarget.value })} placeholder="Ex. pompes" />
          </label>
        </div>
      )}
    </div>
  );
}
