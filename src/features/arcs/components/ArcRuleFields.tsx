import type { Dispatch, SetStateAction } from "react";
import { Plus, X } from "lucide-react";
import type { ArcRule } from "../types/arc";
import { createArcId, type WeeklyRuleDraft } from "../services/arcUtils";

export function ArcRuleFields({ dailyRules, setDailyRules, weeklyRules, setWeeklyRules }: {
  dailyRules: ArcRule[];
  setDailyRules: Dispatch<SetStateAction<ArcRule[]>>;
  weeklyRules: WeeklyRuleDraft[];
  setWeeklyRules: Dispatch<SetStateAction<WeeklyRuleDraft[]>>;
}) {
  return (
    <>
      <div className="arc-form-group">
        <h3>Chaque jour</h3>
        {dailyRules.map((rule, index) => (
          <div className="arc-input-row" key={rule.id}>
            <input
              aria-label={`Chaque jour : règle ${index + 1}`}
              placeholder="Ex. Lire 10 pages"
              value={rule.name}
              onChange={(event) => {
                const name = event.currentTarget.value;
                setDailyRules((current) => current.map((item) =>
                  item.id === rule.id ? { ...item, name } : item));
              }}
            />
            <button type="button" className="arc-remove" aria-label={`Retirer la règle quotidienne ${index + 1}`} onClick={() => setDailyRules((current) => current.filter((item) => item.id !== rule.id))}><X size={15} /></button>
          </div>
        ))}
        <button type="button" className="arc-add" onClick={() => {
          const rule = { id: createArcId(), name: "" };
          setDailyRules((current) => [...current, rule]);
        }}><Plus size={14} /> Ajouter une règle</button>
      </div>
      <div className="arc-form-group">
        <h3>Chaque semaine</h3>
        {weeklyRules.map((rule, index) => (
          <div className="arc-weekly-rule-draft" key={rule.id}>
            <input
              aria-label={`Chaque semaine : règle ${index + 1}`}
              placeholder="Ex. Faire du sport"
              value={rule.name}
              onChange={(event) => {
                const name = event.currentTarget.value;
                setWeeklyRules((current) => current.map((item) =>
                  item.id === rule.id ? { ...item, name } : item));
              }}
            />
            <label>Fois par semaine
              <input type="number" min="1" step="1" required aria-label={`Fréquence de la règle hebdomadaire ${index + 1}`} value={rule.frequency} onChange={(event) => {
                const frequency = event.currentTarget.value;
                setWeeklyRules((current) => current.map((item) =>
                  item.id === rule.id ? { ...item, frequency } : item));
              }} />
            </label>
            <button type="button" className="arc-remove" aria-label={`Retirer la règle hebdomadaire ${index + 1}`} onClick={() => setWeeklyRules((current) => current.filter((item) => item.id !== rule.id))}><X size={15} /></button>
          </div>
        ))}
        <button type="button" className="arc-add" onClick={() => {
          const rule = { id: createArcId(), name: "", frequency: "1" };
          setWeeklyRules((current) => [...current, rule]);
        }}><Plus size={14} /> Ajouter une règle</button>
      </div>
    </>
  );
}
