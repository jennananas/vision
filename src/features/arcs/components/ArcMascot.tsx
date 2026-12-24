import { getMascotProgress } from "../services/arcUtils";
import type { Arc } from "../types/arc";

const stages = ["Graine", "Pousse", "Bourgeon", "Fleur", "Floraison"];

function MascotIllustration({ stage }: { stage: number }) {
  return (
    <svg className="arc-mascot-illustration" viewBox="0 0 200 200" aria-hidden="true">
      <circle cx="100" cy="104" r="82" fill="#fae1e6" />
      {stage >= 3 && <path d="M25 67v8m-4-4h8M174 103v8m-4-4h8" stroke="#b46a72" strokeWidth="2.5" strokeLinecap="round" />}
      {stage >= 1 && (
        <g stroke="#829965" strokeWidth="4" strokeLinecap="round">
          <path d={stage === 1 ? "M100 97V70" : "M100 97V43"} fill="none" />
          <path d="M99 81c-15 0-19-9-19-9 13-4 20 1 19 9Z" fill="#a8b58a" stroke="none" />
          <path d="M101 74c13-1 18-10 18-10-12-3-18 2-18 10Z" fill="#b8c79e" stroke="none" />
        </g>
      )}
      {stage === 2 && <path d="M100 48c-12-8-8-19 0-24 8 5 12 16 0 24Z" fill="#edb4c1" stroke="#b46a72" strokeWidth="2" />}
      {stage >= 3 && (
        <g fill="#efb9c5" stroke="#b46a72" strokeWidth="2">
          <ellipse cx="100" cy="27" rx="7" ry="12" />
          <ellipse cx="100" cy="27" rx="7" ry="12" transform="rotate(72 100 37)" />
          <ellipse cx="100" cy="27" rx="7" ry="12" transform="rotate(144 100 37)" />
          <ellipse cx="100" cy="27" rx="7" ry="12" transform="rotate(216 100 37)" />
          <ellipse cx="100" cy="27" rx="7" ry="12" transform="rotate(288 100 37)" />
          <circle cx="100" cy="37" r="5" fill="#f8e9c9" />
        </g>
      )}
      {stage === 4 && (
        <>
          <path d="M99 77Q87 62 71 50" fill="none" stroke="#829965" strokeWidth="3" strokeLinecap="round" />
          <g transform="translate(71 49)" fill="#efb9c5" stroke="#b46a72" strokeWidth="1.5">
            <ellipse cy="-6" rx="4" ry="7" />
            <ellipse cy="-6" rx="4" ry="7" transform="rotate(72)" />
            <ellipse cy="-6" rx="4" ry="7" transform="rotate(144)" />
            <ellipse cy="-6" rx="4" ry="7" transform="rotate(216)" />
            <ellipse cy="-6" rx="4" ry="7" transform="rotate(288)" />
            <circle r="3.5" fill="#f8e9c9" />
          </g>
          <g fill="#d8939f">
            <circle cx="48" cy="112" r="3" /><circle cx="151" cy="62" r="3" /><circle cx="162" cy="132" r="2" />
          </g>
        </>
      )}
      <path d="M76 160h48l7 27H69Z" fill="#b46a72" />
      <rect x="68" y="153" width="64" height="13" rx="6.5" fill="#d8939f" />
      <circle cx="100" cy="125" r="37" fill="#fff1d8" stroke="#b46a72" strokeWidth="2" />
      <circle cx="88" cy="122" r="3" fill="#2d3a47" /><circle cx="112" cy="122" r="3" fill="#2d3a47" />
      <circle cx="80" cy="134" r="5" fill="#f8c9d4" /><circle cx="120" cy="134" r="5" fill="#f8c9d4" />
      <path d="M92 133q8 10 16 0" fill="none" stroke="#2d3a47" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

export function ArcMascot({ arc, checked }: { arc: Arc; checked: number }) {
  const progress = getMascotProgress(arc, checked);
  const nextStage = stages[progress.stage + 1];
  return (
    <section className="arc-mascot arc-panel" aria-label="Ta mascotte">
      <small>Ta mascotte</small>
      <h2>Ton arc fleurit</h2>
      <h3>Pépin · {stages[progress.stage]}</h3>
      <MascotIllustration stage={progress.stage} />
      <div className="arc-mascot-counts">
        <strong>{checked} {checked === 1 ? "case cochée" : "cases cochées"}</strong>
        <span>{progress.total === 0
          ? "Ajoute des règles pour faire grandir Pépin."
          : nextStage
            ? `Encore ${progress.remaining} ${progress.remaining === 1 ? "case" : "cases"} avant « ${nextStage} »`
            : "Pépin est en pleine floraison !"}</span>
      </div>
      <div className="arc-progress" role="progressbar" aria-label="Croissance de Pépin" aria-valuenow={checked} aria-valuemin={0} aria-valuemax={progress.total || 1} aria-valuetext={`${checked} cases cochées sur ${progress.total} prévues`}>
        <span style={{ width: `${progress.percent}%` }} />
      </div>
      <ol className="arc-mascot-stages" aria-label="Étapes de croissance de Pépin">
        {stages.map((name, index) => (
          <li key={name} className={index === progress.stage ? "is-current" : index < progress.stage ? "is-complete" : "is-future"} aria-current={index === progress.stage ? "step" : undefined}>
            <span>{index + 1}</span>{name}
          </li>
        ))}
      </ol>
    </section>
  );
}
