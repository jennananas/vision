import { MASCOT_STAGES, mascotProgress } from "../mascot";

export function MascotCard({ wins, activeToday }: { wins: number; activeToday: boolean }) {
  const { index, stage, next, remaining } = mascotProgress(wins);
  const egg = index === 0;

  return <section className="dashboard-mascot" aria-label="Mochi">
    {/* Dessin provisoire : un œuf puis Mochi, avec sa feuille à partir du stade Nénuphar. */}
    <svg width="180" height="150" viewBox="0 0 160 134" role="img" aria-label={`Mochi, stade ${stage.name}`}>
      {egg ? <ellipse cx="80" cy="70" rx="34" ry="44" fill="#fff" stroke="#C9507F" strokeWidth="3" /> : <>
        {index >= 6 && <path d="M80 108L128 98A70 22 0 1 1 112 92Z" fill="#8DB580" />}
        <path d="M46 46L22 30M42 64L16 62M46 80L24 94M114 46l24-16M118 64l26-2M114 80l22 14" stroke="#C9507F" strokeWidth="9" strokeLinecap="round" />
        <ellipse cx="80" cy="66" rx="44" ry="36" fill="#F7BDD3" />
        <circle cx="63" cy="62" r="5" fill="#2F2A33" />
        <circle cx="97" cy="62" r="5" fill="#2F2A33" />
        <path d="M71 76q9 8 18 0" fill="none" stroke="#2F2A33" strokeWidth="3" strokeLinecap="round" />
      </>}
    </svg>
    <h2>Mochi · {stage.name}</h2>
    <small>Stade {index + 1} sur {MASCOT_STAGES.length}</small>
    <div className="dashboard-mascot-steps" aria-hidden="true">{MASCOT_STAGES.map((item, position) => <span key={item.name} className={position <= index ? "is-reached" : ""} />)}</div>
    <strong>{wins} réussite{wins > 1 ? "s" : ""}</strong>
    <small>{next ? `Encore ${remaining} avant ${next.name}` : "Dernier stade atteint"}</small>
    <p aria-live="polite">{activeToday ? "Une réussite de plus, merci !" : "Prête quand tu l’es."}</p>
  </section>;
}
