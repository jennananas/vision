import { useState, type FormEvent } from "react";
import { ArrowLeft, Minus, Plus } from "lucide-react";
import type {
  CreatePixelGridInput,
  PixelGrid,
  PixelGridLegendItem,
} from "../types/pixelGrid";
import { pixelPaletteStorage } from "../services/pixelPaletteStorage";
import type { PixelPalette } from "../types/pixelPalette";

const palettes = [
  {
    id: "rosewood",
    name: "Rosewood",
    colors: ["#f3c6d1", "#d999a8", "#c47787", "#a95c6b", "#874b58"],
  },
  {
    id: "sage",
    name: "Sauge",
    colors: ["#dce5ce", "#b8c99a", "#91a775", "#718953", "#52683e"],
  },
  {
    id: "sky",
    name: "Ciel",
    colors: ["#d9e3eb", "#afc1ce", "#849bab", "#647e90", "#465f70"],
  },
] as const;

function mixColors(start: string, end: string, amount: number) {
  const startValue = Number.parseInt(start.slice(1), 16);
  const endValue = Number.parseInt(end.slice(1), 16);
  const mixChannel = (shift: number) => {
    const startChannel = (startValue >> shift) & 0xff;
    const endChannel = (endValue >> shift) & 0xff;
    return Math.round(startChannel + (endChannel - startChannel) * amount)
      .toString(16)
      .padStart(2, "0");
  };
  return `#${mixChannel(16)}${mixChannel(8)}${mixChannel(0)}`;
}

function getPaletteColors(
  paletteId: string,
  count: number,
  savedPalettes: PixelPalette[],
) {
  if (paletteId === "custom") {
    return Array.from({ length: count }, () => "#ffffff");
  }

  const anchors: readonly string[] | undefined =
    palettes.find((palette) => palette.id === paletteId)?.colors ??
    savedPalettes.find((palette) => palette.id === paletteId)?.colors;
  if (!anchors?.length || count <= 1) return [anchors?.[0] ?? "#ffffff"];
  return Array.from({ length: count }, (_, index) => {
    const position = (index / (count - 1)) * (anchors.length - 1);
    const lowerIndex = Math.floor(position);
    const upperIndex = Math.min(lowerIndex + 1, anchors.length - 1);
    return mixColors(
      anchors[lowerIndex],
      anchors[upperIndex],
      position - lowerIndex,
    );
  });
}

interface PixelGridFormProps {
  onSubmit: (input: CreatePixelGridInput) => void;
  onCancel: () => void;
}

export function PixelGridForm({ onSubmit, onCancel }: PixelGridFormProps) {
  const [paletteStorageResult] = useState(pixelPaletteStorage.load);
  const [savedPalettes, setSavedPalettes] = useState(
    paletteStorageResult.palettes,
  );
  const [paletteStorageError, setPaletteStorageError] = useState(
    paletteStorageResult.error,
  );
  const [name, setName] = useState("");
  const [type, setType] = useState<PixelGrid["type"]>("scale");
  const [levelCount, setLevelCount] = useState(4);
  const [levelNames, setLevelNames] = useState([
    "Niveau 1",
    "Niveau 2",
    "Niveau 3",
    "Niveau 4",
    "Niveau 5",
  ]);
  const [paletteId, setPaletteId] = useState<string>("rosewood");
  const [levelColors, setLevelColors] = useState(() =>
    getPaletteColors("rosewood", 4, paletteStorageResult.palettes),
  );
  const [error, setError] = useState<string | null>(null);
  const [isNamingPalette, setIsNamingPalette] = useState(false);
  const [paletteName, setPaletteName] = useState("");
  const [paletteError, setPaletteError] = useState<string | null>(null);

  const labels =
    type === "boolean"
      ? ["Oui", "Non"]
      : levelNames.slice(0, levelCount);
  const legend: PixelGridLegendItem[] = labels.map((label, index) => ({
    id: `level-${index + 1}`,
    label,
    color: levelColors[index] ?? "#ffffff",
  }));

  function updateLevelName(index: number, label: string) {
    setLevelNames((current) =>
      current.map((name, currentIndex) =>
        currentIndex === index ? label : name,
      ),
    );
    setError(null);
  }

  function updateLevelCount(nextCount: number) {
    setLevelCount(nextCount);
    if (nextCount > levelNames.length) {
      setLevelNames((current) => [
        ...current,
        ...Array.from(
          { length: nextCount - current.length },
          (_, index) => `Niveau ${current.length + index + 1}`,
        ),
      ]);
    }
    setLevelColors((current) => {
      if (nextCount <= current.length) return current.slice(0, nextCount);
      return [
        ...current,
        ...getPaletteColors(paletteId, nextCount, savedPalettes).slice(
          current.length,
        ),
      ];
    });
  }

  function choosePalette(nextPaletteId: string) {
    setPaletteId(nextPaletteId);
    setLevelColors(
      getPaletteColors(nextPaletteId, Math.max(levelCount, 2), savedPalettes),
    );
  }

  function updateLevelColor(index: number, color: string) {
    setPaletteId("custom");
    setLevelColors((current) =>
      current.map((currentColor, currentIndex) =>
        currentIndex === index ? color : currentColor,
      ),
    );
  }

  function savePalette() {
    const trimmedName = paletteName.trim();
    if (!trimmedName) {
      setPaletteError("Donne un nom à ta palette.");
      return;
    }
    if (
      savedPalettes.some(
        (palette) => palette.name.toLocaleLowerCase() === trimmedName.toLocaleLowerCase(),
      )
    ) {
      setPaletteError("Une palette porte déjà ce nom.");
      return;
    }

    const newPalette: PixelPalette = {
      id: `palette-${crypto.randomUUID()}`,
      name: trimmedName,
      colors: legend.map((item) => item.color),
    };
    const nextPalettes = [...savedPalettes, newPalette];
    const storageError = pixelPaletteStorage.save(nextPalettes);
    if (storageError) {
      setPaletteStorageError(storageError);
      return;
    }

    setSavedPalettes(nextPalettes);
    setPaletteStorageError(null);
    setPaletteId(newPalette.id);
    setLevelColors(newPalette.colors);
    setPaletteName("");
    setPaletteError(null);
    setIsNamingPalette(false);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedName = name.trim();
    const normalizedLegend = legend.map((item) => ({
      ...item,
      label: item.label.trim(),
    }));

    if (!trimmedName) {
      setError("Donne un nom à ta grille.");
      return;
    }
    if (normalizedLegend.some((item) => !item.label)) {
      setError("Nomme chaque niveau avant de créer ta grille.");
      return;
    }

    onSubmit({ name: trimmedName, type, legend: normalizedLegend });
  }

  return (
    <form
      className="pixel-new-grid"
      aria-labelledby="pixel-new-grid-title"
      onSubmit={handleSubmit}
    >
      <header className="pixel-new-grid-heading">
        <button
          className="pixel-new-grid-back"
          type="button"
          aria-label="Retour aux grilles"
          title="Retour aux grilles"
          onClick={onCancel}
        >
          <ArrowLeft size={18} />
        </button>
        
        <div>
          <h2 id="pixel-new-grid-title">Créer ma propre grille</h2>
          <p>
            Un nom, un type, une palette, des niveaux nommés : l’aperçu se met
            à jour en direct. La grille créée s’ajoute en haut de la page et se
            remplit tout de suite.
          </p>
        </div>
      </header>

      <div className="pixel-new-grid-layout">
        <div className="pixel-new-grid-controls">
          <label className="pixel-form-field" htmlFor="pixel-grid-name">
            Nom de la grille
            <input
              id="pixel-grid-name"
              autoFocus
              maxLength={50}
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                setError(null);
              }}
              placeholder="Ex. Verres d'eau, Méditation, Énergie..."
              required
            />
          </label>

          <fieldset className="pixel-type-field">
            <legend>Type</legend>
            <div className="pixel-type-options">
              <button
                className={`pixel-type-option${type === "scale" ? " is-selected" : ""}`}
                type="button"
                aria-pressed={type === "scale"}
                onClick={() => setType("scale")}
              >
                Échelle de niveaux
              </button>
              <button
                className={`pixel-type-option${type === "boolean" ? " is-selected" : ""}`}
                type="button"
                aria-pressed={type === "boolean"}
                onClick={() => setType("boolean")}
              >
                Oui / non
              </button>
            </div>
          </fieldset>

          {type === "scale" && (
            <div className="pixel-level-count">
              <strong>Nombre de niveaux</strong>
              <button
                type="button"
                aria-label="Retirer un niveau"
                disabled={levelCount <= 2}
                onClick={() => updateLevelCount(levelCount - 1)}
              >
                <Minus size={16} />
              </button>
              <span>{levelCount}</span>
              <button
                type="button"
                aria-label="Ajouter un niveau"
                onClick={() => updateLevelCount(levelCount + 1)}
              >
                <Plus size={16} />
              </button>
            </div>
          )}

          <fieldset className="pixel-palette-field">
            <legend>Palette</legend>
            <div className="pixel-palette-options">
              {palettes.map((option) => (
                <button
                  className={`pixel-palette-option${paletteId === option.id ? " is-selected" : ""}`}
                  type="button"
                  aria-pressed={paletteId === option.id}
                  key={option.id}
                  onClick={() => choosePalette(option.id)}
                >
                  <span className="pixel-palette-swatches" aria-hidden="true">
                    {option.colors.slice(0, 3).map((color) => (
                      <i key={color} style={{ backgroundColor: color }} />
                    ))}
                  </span>
                  {option.name}
                </button>
              ))}
              {savedPalettes.map((option) => (
                <button
                  className={`pixel-palette-option${paletteId === option.id ? " is-selected" : ""}`}
                  type="button"
                  aria-pressed={paletteId === option.id}
                  key={option.id}
                  onClick={() => choosePalette(option.id)}
                >
                  <span className="pixel-palette-swatches" aria-hidden="true">
                    {option.colors.slice(0, 3).map((color, index) => (
                      <i key={`${color}-${index}`} style={{ backgroundColor: color }} />
                    ))}
                  </span>
                  {option.name}
                </button>
              ))}
              <button
                className={`pixel-palette-option pixel-palette-option--custom${paletteId === "custom" ? " is-selected" : ""}`}
                type="button"
                aria-pressed={paletteId === "custom"}
                onClick={() => choosePalette("custom")}
              >
                <span className="pixel-palette-swatches" aria-hidden="true">
                  {Array.from({ length: 3 }, (_, index) => (
                    <i key={index} />
                  ))}
                </span>
                Perso
              </button>
            </div>
            {paletteId === "custom" && (
              <div className="pixel-save-palette">
                {isNamingPalette ? (
                  <>
                    <label htmlFor="pixel-palette-name">Nom de la palette</label>
                    <div className="pixel-save-palette-controls">
                      <input
                        id="pixel-palette-name"
                        autoFocus
                        maxLength={40}
                        value={paletteName}
                        onChange={(event) => {
                          setPaletteName(event.target.value);
                          setPaletteError(null);
                        }}
                        placeholder="Ex. Mes couleurs"
                      />
                      <button
                        type="button"
                        disabled={!paletteName.trim()}
                        onClick={savePalette}
                      >
                        Enregistrer
                      </button>
                      <button
                        type="button"
                        className="pixel-save-palette-cancel"
                        onClick={() => {
                          setIsNamingPalette(false);
                          setPaletteName("");
                          setPaletteError(null);
                        }}
                      >
                        Annuler
                      </button>
                    </div>
                    {paletteError && (
                      <p className="pixel-form-error" role="alert">
                        {paletteError}
                      </p>
                    )}
                  </>
                ) : (
                  <button
                    className="pixel-save-palette-start"
                    type="button"
                    onClick={() => setIsNamingPalette(true)}
                  >
                    Enregistrer cette palette
                  </button>
                )}
              </div>
            )}
          </fieldset>

          {paletteStorageError && (
            <p className="pixel-form-error" role="alert">
              {paletteStorageError}
            </p>
          )}
          {error && (
            <p className="pixel-form-error" role="alert">
              {error}
            </p>
          )}
        </div>

        <section className="pixel-live-preview" aria-label="Aperçu de la grille">
          <p className="section-kicker">APERÇU</p>
          <h3>{name.trim() || "Ma grille"}</h3>
          <div className="pixel-live-levels">
            {legend.map((item, index) => (
              <div className="pixel-live-level" key={item.id}>
                <span className="pixel-live-color">
                  <input
                    type="color"
                    aria-label={`Couleur du niveau ${index + 1}`}
                    value={item.color}
                    onChange={(event) =>
                      updateLevelColor(index, event.target.value)
                    }
                  />
                  <i style={{ backgroundColor: item.color }} aria-hidden="true" />
                </span>
                <input
                  aria-label={`Nom du niveau ${index + 1}`}
                  maxLength={30}
                  value={item.label}
                  onChange={(event) => updateLevelName(index, event.target.value)}
                  required
                />
              </div>
            ))}
          </div>
          <div className="pixel-live-sample" aria-hidden="true">
            {Array.from({ length: 42 }, (_, index) => (
              <i
                key={index}
                style={{
                  backgroundColor:
                    legend[(index * 7 + Math.floor(index / 5)) % legend.length]
                      .color,
                }}
              />
            ))}
          </div>
          <button className="pixel-live-create" type="submit">
            <Plus size={18} /> Créer la grille
          </button>
        </section>
      </div>
    </form>
  );
}
