import { useState, type FormEvent } from "react";
import type { Arc, ArcRule, ArcWeeklyRule } from "../types/arc";
import { getRuleError, prepareWeeklyRules, type WeeklyRuleDraft } from "../services/arcUtils";
import { ArcRuleFields } from "./ArcRuleFields";

export function ArcRulesEditor({ arc, onSave, onCancel }: {
  arc: Arc;
  onSave: (daily: ArcRule[], weekly: ArcWeeklyRule[]) => void;
  onCancel: () => void;
}) {
  const [daily, setDaily] = useState(() => arc.dailyRules.map((rule) => ({ ...rule })));
  const [weekly, setWeekly] = useState<WeeklyRuleDraft[]>(() => arc.weeklyRules.map((rule) => ({
    ...rule,
    frequency: String(rule.frequency ?? 1),
  })));
  const [error, setError] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const ruleError = getRuleError(daily, weekly);
    if (ruleError) {
      setError(ruleError);
      return;
    }
    onSave(daily.map((rule) => ({ ...rule, name: rule.name.trim() })), prepareWeeklyRules(weekly));
  }

  return (
    <form className="arc-panel arc-rules-editor" onSubmit={submit}>
      <h2>Modifier les règles</h2>
      <p className="arc-muted">Les modifications s’appliquent à tout l’arc. Supprimer une règle efface son suivi ; les autres suivis sont conservés.</p>
      <ArcRuleFields dailyRules={daily} setDailyRules={setDaily} weeklyRules={weekly} setWeeklyRules={setWeekly} />
      {error && <p className="arc-rules-error" role="alert">{error}</p>}
      <div className="arc-actions">
        <button type="submit" className="arc-primary">Enregistrer les règles</button>
        <button type="button" className="arc-light-button" onClick={onCancel}>Annuler</button>
      </div>
    </form>
  );
}
