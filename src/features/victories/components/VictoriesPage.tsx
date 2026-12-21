import { useState, type FormEvent } from "react";
import { Flower2, Plus, Sparkles } from "lucide-react";
import type { Victory } from "../types/victory";

const flowerColors = ["rose", "sage", "blue", "gold"];

interface VictoriesPageProps {
  victories: Victory[];
  addVictory: (text: string) => void;
}

export function VictoriesPage({ victories, addVictory }: VictoriesPageProps) {
  const [text, setText] = useState("");
  const [activeVictoryId, setActiveVictoryId] = useState<string | null>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedText = text.trim();
    if (!trimmedText) return;

    addVictory(trimmedText);
    setText("");
  }

  return (
    <section className="victories-page">
      <header className="victories-heading">
        <div>
          <p className="section-kicker">CÉLÉBRER · SE SOUVENIR · FLEURIR</p>
          <h1>Ma jarre à victoires <span>✿</span></h1>
          <p className="victories-subtitle">
            Chaque petit accomplissement mérite sa fleur.
          </p>
        </div>
        <div className="victory-counter" aria-live="polite">
          <Sparkles size={18} />
          <strong>{victories.length}</strong>
          <span>{victories.length === 1 ? "victoire" : "victoires"}</span>
        </div>
      </header>

      <div className="victories-layout">
        <section className="jar-panel" aria-label="Jarre à victoires">
          <div className="jar-caption">
            <span>✧</span> MES PETITES ET GRANDES FIERTÉS <span>✧</span>
          </div>
          <div className="victory-jar">
            <div className="jar-neck" aria-hidden="true" />
            <div className="jar-glass">
              {victories.length === 0 ? (
                <p className="jar-empty-message">
                  Ta première fleur attend<br />d’être cueillie.
                </p>
              ) : (
                <div className="jar-flowers">
                  {victories.map((victory, index) => (
                    <div className="jar-flower-wrap" key={victory.id}>
                      {activeVictoryId === victory.id && (
                        <span className="victory-tooltip" role="status">
                          {victory.text}
                        </span>
                      )}
                      <button
                        className={`jar-flower jar-flower--${flowerColors[index % flowerColors.length]}`}
                        type="button"
                        aria-label={`Afficher la victoire : ${victory.text}`}
                        aria-expanded={activeVictoryId === victory.id}
                        onClick={() =>
                          setActiveVictoryId((current) =>
                            current === victory.id ? null : victory.id,
                          )
                        }
                      >
                        <Flower2 size={37} strokeWidth={1.5} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <span className="jar-shine jar-shine--left" aria-hidden="true" />
              <span className="jar-shine jar-shine--right" aria-hidden="true" />
            </div>
            <div className="jar-base" aria-hidden="true" />
          </div>
        </section>

        <aside className="victory-form-panel">
          <span className="victory-form-flower" aria-hidden="true">✿</span>
          <p className="section-kicker">UNE NOUVELLE FLEUR</p>
          <h2>Qu’as-tu accompli ?</h2>
          <p className="victory-form-copy">
            Un grand rêve réalisé ou un petit pas dont tu es fière : note-le ici.
          </p>
          <form className="victory-form" onSubmit={handleSubmit}>
            <label htmlFor="victory-text">Ma victoire</label>
            <textarea
              id="victory-text"
              name="victory"
              rows={4}
              placeholder="Aujourd’hui, je suis fière d’avoir..."
              value={text}
              onChange={(event) => setText(event.target.value)}
              required
            />
            <button className="button button--primary" type="submit">
              <Plus size={17} /> Ajouter à la jarre
            </button>
          </form>
        </aside>
      </div>
    </section>
  );
}
