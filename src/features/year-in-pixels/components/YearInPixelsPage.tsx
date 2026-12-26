import { useState } from "react";
import { Flame, Pencil, Plus, RotateCcw, Trash2 } from "lucide-react";
import { Modal } from "../../../components/ui/Modal";
import { PixelGridForm } from "./PixelGridForm";
import { usePixelGrids } from "../hooks/usePixelGrids";
import { useUserDocument } from "../../../hooks/useUserDocument";
import type { PixelPalette } from "../types/pixelPalette";
import type {
  CreatePixelGridInput,
  PixelGrid,
  PixelGridLegendItem,
} from "../types/pixelGrid";

const months = [
  { full: "Janvier", short: "Janv." },
  { full: "Février", short: "Févr." },
  { full: "Mars", short: "Mars" },
  { full: "Avril", short: "Avr." },
  { full: "Mai", short: "Mai" },
  { full: "Juin", short: "Juin" },
  { full: "Juillet", short: "Juil." },
  { full: "Août", short: "Août" },
  { full: "Septembre", short: "Sept." },
  { full: "Octobre", short: "Oct." },
  { full: "Novembre", short: "Nov." },
  { full: "Décembre", short: "Déc." },
];
const EMPTY_PALETTES: PixelPalette[] = [];

function getDateKey(year: number, monthIndex: number, day: number) {
  return `${year}-${String(monthIndex + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function isFilledToday(grid: PixelGrid) {
  const today = new Date();
  return (
    grid.year === today.getFullYear() &&
    Boolean(
      grid.days[
        getDateKey(today.getFullYear(), today.getMonth(), today.getDate())
      ],
    )
  );
}

function getGridStats(grid: PixelGrid) {
  const today = new Date();
  const daysFilled = Object.keys(grid.days).length;
  if (grid.year !== today.getFullYear()) {
    return { daysFilled, currentStreak: 0 };
  }

  const cursor = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  if (!grid.days[getDateKey(cursor.getFullYear(), cursor.getMonth(), cursor.getDate())]) {
    cursor.setDate(cursor.getDate() - 1);
  }

  let currentStreak = 0;
  while (
    cursor.getFullYear() === grid.year &&
    grid.days[getDateKey(cursor.getFullYear(), cursor.getMonth(), cursor.getDate())]
  ) {
    currentStreak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  return { daysFilled, currentStreak };
}

function PixelGridLegend({ grid }: { grid: PixelGrid }) {
  return (
    <div className="pixel-header-legend" aria-label={`Légende de ${grid.name}`}>
      <span className="pixel-header-legend-item">
        <i className="pixel-unfilled-swatch" aria-hidden="true" />
        Pas rempli
      </span>
      {grid.legend.map((item) => (
        <span className="pixel-header-legend-item" key={item.id}>
          <i style={{ backgroundColor: item.color }} aria-hidden="true" />
          {item.label}
        </span>
      ))}
    </div>
  );
}

function PixelGridYearPreview({ grid }: { grid: PixelGrid }) {
  const firstDayOffset = (new Date(grid.year, 0, 1).getDay() + 6) % 7;
  const daysInYear = new Date(grid.year, 1, 29).getMonth() === 1 ? 366 : 365;

  return (
    <span className="pixel-overview-mini-grid" aria-hidden="true">
      {Array.from({ length: 371 }, (_, slotIndex) => {
        const dayOfYear = slotIndex - firstDayOffset;
        const weekIndex = Math.floor(slotIndex / 7);
        const weekdayIndex = slotIndex % 7;
        const gridPosition = {
          gridColumn: (weekIndex % 27) + 1,
          gridRow: Math.floor(weekIndex / 27) * 7 + weekdayIndex + 1,
        };
        if (dayOfYear < 0 || dayOfYear >= daysInYear) {
          return (
            <i
              className="is-outside-year"
              key={slotIndex}
              style={gridPosition}
            />
          );
        }

        const date = new Date(grid.year, 0, dayOfYear + 1);
        const legendItem = grid.legend.find(
          (item) =>
            item.id ===
            grid.days[getDateKey(grid.year, date.getMonth(), date.getDate())],
        );
        return (
          <i
            key={slotIndex}
            style={{
              backgroundColor: legendItem?.color ?? "rgba(181, 165, 158, .16)",
              ...gridPosition,
            }}
          />
        );
      })}
    </span>
  );
}

interface PixelGridCalendarProps {
  grid: PixelGrid;
  selectedLegendId: string | null;
  storageError: string | null;
  onSelectLegend: (legendId: string | null) => void;
  onPaint: (date: string, legendId: string | null) => void;
  onReset: () => void;
  onUpdateLegend: (legend: PixelGridLegendItem[]) => void;
  onDelete: () => void;
}

function PixelGridCalendar({
  grid,
  selectedLegendId,
  storageError,
  onSelectLegend,
  onPaint,
  onReset,
  onUpdateLegend,
  onDelete,
}: PixelGridCalendarProps) {
  const [confirmationMode, setConfirmationMode] = useState<
    "reset" | "delete" | null
  >(null);
  const [isEditingLegend, setIsEditingLegend] = useState(false);
  const [draftLegend, setDraftLegend] = useState(grid.legend);
  const [legendError, setLegendError] = useState<string | null>(null);

  function editLegend() {
    setDraftLegend(grid.legend.map((item) => ({ ...item })));
    setLegendError(null);
    setIsEditingLegend(true);
  }

  function updateDraftLegend(
    index: number,
    changes: Partial<PixelGridLegendItem>,
  ) {
    setDraftLegend((current) =>
      current.map((item, currentIndex) =>
        currentIndex === index ? { ...item, ...changes } : item,
      ),
    );
    setLegendError(null);
  }

  function saveLegend() {
    const updatedLegend = draftLegend.map((item) => ({
      ...item,
      label: item.label.trim(),
    }));
    if (updatedLegend.some((item) => !item.label)) {
      setLegendError("Donne un nom à chaque niveau avant d’enregistrer.");
      return;
    }

    onUpdateLegend(updatedLegend);
    setIsEditingLegend(false);
  }

  return (
    <div className="pixel-grid-calendar">
      {isEditingLegend ? (
        <section
          className="pixel-legend-editor"
          aria-labelledby="pixel-legend-editor-title"
        >
          <h3 id="pixel-legend-editor-title">
            Modifier la palette et la légende
          </h3>
          <div className="pixel-legend-editor-list">
            {draftLegend.map((item, index) => (
              <div className="pixel-legend-edit-row" key={item.id}>
                <input
                  type="color"
                  aria-label={`Couleur de ${item.label || `niveau ${index + 1}`}`}
                  value={item.color}
                  onChange={(event) =>
                    updateDraftLegend(index, { color: event.target.value })
                  }
                />
                <input
                  aria-label={`Nom du niveau ${index + 1}`}
                  maxLength={30}
                  value={item.label}
                  onChange={(event) =>
                    updateDraftLegend(index, { label: event.target.value })
                  }
                />
              </div>
            ))}
          </div>
          {legendError && (
            <p className="pixel-form-error" role="alert">
              {legendError}
            </p>
          )}
          <div className="pixel-legend-editor-actions">
            <button
              type="button"
              onClick={() => setIsEditingLegend(false)}
            >
              Annuler
            </button>
            <button type="button" onClick={saveLegend}>
              Enregistrer
            </button>
          </div>
        </section>
      ) : (
        <div className="pixel-grid-legend" aria-label="Légende">
          {grid.legend.map((item) => (
            <button
              className={`pixel-legend-choice${selectedLegendId === item.id ? " is-selected" : ""}`}
              type="button"
              key={item.id}
              aria-pressed={selectedLegendId === item.id}
              onClick={() => onSelectLegend(item.id)}
            >
              <span style={{ backgroundColor: item.color }} aria-hidden="true" />
              {item.label}
            </button>
          ))}
          <button
            className={`pixel-legend-choice pixel-legend-choice--clear${selectedLegendId === null ? " is-selected" : ""}`}
            type="button"
            aria-pressed={selectedLegendId === null}
            onClick={() => onSelectLegend(null)}
          >
            <span aria-hidden="true" /> Effacer
          </button>
        </div>
      )}

      <div className="pixel-grid-tools">
        <p className="pixel-grid-instruction">
          {isEditingLegend
            ? "Modifie le nom et la couleur de chaque niveau."
            : "Choisis une couleur, puis clique sur les jours à remplir."}
        </p>
        {isEditingLegend ? null : confirmationMode ? (
          <div
            className="pixel-grid-reset-confirm"
            role="group"
            aria-label={
              confirmationMode === "reset"
                ? "Confirmer la réinitialisation"
                : "Confirmer la suppression"
            }
          >
            <span>
              {confirmationMode === "reset"
                ? "Effacer toutes les couleurs de cette grille ?"
                : `Supprimer « ${grid.name} » et toutes ses données ?`}
            </span>
            <button
              className="pixel-grid-reset-cancel"
              type="button"
              onClick={() => setConfirmationMode(null)}
            >
              Annuler
            </button>
            <button
              className={
                confirmationMode === "delete"
                  ? "pixel-grid-delete-confirm-button"
                  : "pixel-grid-reset-confirm-button"
              }
              type="button"
              onClick={() => {
                if (confirmationMode === "delete") {
                  onDelete();
                } else {
                  onReset();
                  setConfirmationMode(null);
                }
              }}
            >
              {confirmationMode === "delete" ? "Supprimer" : "Confirmer"}
            </button>
          </div>
        ) : (
          <div className="pixel-grid-actions">
            <button
              className="pixel-grid-action"
              type="button"
              onClick={editLegend}
            >
              <Pencil size={14} /> Modifier la palette/légende
            </button>
            <button
              className="pixel-grid-action pixel-grid-action--delete"
              type="button"
              onClick={() => setConfirmationMode("delete")}
            >
              <Trash2 size={14} /> Supprimer
            </button>
            <button
              className="button button--ghost pixel-grid-reset"
              type="button"
              onClick={() => setConfirmationMode("reset")}
            >
              <RotateCcw size={15} /> Réinitialiser la grille
            </button>
          </div>
        )}
      </div>

      {storageError && (
        <p className="storage-error" role="alert">
          {storageError}
        </p>
      )}

      <div
        className="pixel-grid-scroll"
        role="grid"
        aria-label={`${grid.name}, ${grid.year}`}
      >
        <div className="pixel-grid-row pixel-grid-header" role="row">
          <span className="pixel-day-heading" role="columnheader">Jour</span>
          {months.map(({ full, short }) => (
            <span
              className="pixel-month-heading"
              role="columnheader"
              aria-label={full}
              key={full}
            >
              <span>{short}</span>
            </span>
          ))}
        </div>
        {Array.from({ length: 31 }, (_, dayIndex) => {
          const day = dayIndex + 1;
          return (
            <div className="pixel-grid-row" role="row" key={day}>
              <span className="pixel-day-number" role="rowheader">{day}</span>
              {months.map(({ full }, monthIndex) => {
                const daysInMonth = new Date(
                  grid.year,
                  monthIndex + 1,
                  0,
                ).getDate();
                if (day > daysInMonth) {
                  return (
                    <span
                      className="pixel-day-cell pixel-day-cell--unavailable"
                      role="gridcell"
                      aria-hidden="true"
                      key={full}
                    />
                  );
                }

                const date = getDateKey(grid.year, monthIndex, day);
                const legendItem = grid.legend.find(
                  (item) => item.id === grid.days[date],
                );
                return (
                  <button
                    className="pixel-day-cell"
                    type="button"
                    role="gridcell"
                    key={full}
                    aria-label={`${day} ${full} ${grid.year}${legendItem ? `, ${legendItem.label}` : ", sans couleur"}`}
                    aria-pressed={Boolean(legendItem)}
                    title={`${day} ${full} · ${legendItem?.label ?? "Sans couleur"}`}
                    style={{
                      backgroundColor: legendItem?.color ?? "rgba(255,255,255,.82)",
                    }}
                    onClick={() => onPaint(date, selectedLegendId)}
                  />
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}

interface PixelGridHeaderProps {
  grids: PixelGrid[];
  selectedGridId: string | null;
  onSelectGrid: (gridId: string) => void;
  onCreateGrid: () => void;
}

function PixelGridHeader({
  grids,
  selectedGridId,
  onSelectGrid,
  onCreateGrid,
}: PixelGridHeaderProps) {
  const selectedGrid =
    grids.find((grid) => grid.id === selectedGridId) ?? grids[0];
  if (!selectedGrid) return null;

  const { daysFilled, currentStreak } = getGridStats(selectedGrid);
  return (
    <header className="pixel-header">
      <div className="pixel-header-top">
        <nav className="pixel-grid-switcher" aria-label="Sélectionner une grille">
          {grids.map((grid) => (
            <button
              className={`pixel-grid-tab${selectedGrid.id === grid.id ? " is-active" : ""}`}
              type="button"
              key={grid.id}
              aria-pressed={selectedGrid.id === grid.id}
              onClick={() => onSelectGrid(grid.id)}
            >
              <i
                style={{ backgroundColor: grid.legend[grid.legend.length - 1].color }}
                aria-hidden="true"
              />
              {grid.name}
            </button>
          ))}
          <button
            className="pixel-new-grid-tab"
            type="button"
            onClick={onCreateGrid}
          >
            <Plus size={14} /> Nouvelle grille
          </button>
        </nav>
      </div>

      <div className="pixel-header-bottom">
        <PixelGridLegend grid={selectedGrid} />
        <p className="pixel-header-stats">
          <span>{daysFilled} jours remplis</span>
          <span aria-hidden="true">·</span>
          <span>série en cours</span>
          <strong><Flame size={15} aria-hidden="true" /> {currentStreak} j</strong>
        </p>
      </div>
    </header>
  );
}

interface PixelGridOverviewProps {
  grid: PixelGrid;
  onOpen: () => void;
}

function PixelGridOverview({ grid, onOpen }: PixelGridOverviewProps) {
  const { daysFilled, currentStreak } = getGridStats(grid);
  const filledToday = isFilledToday(grid);
  return (
    <button
      className={`pixel-overview-row${filledToday ? " is-filled-today" : ""}`}
      type="button"
      onClick={onOpen}
      aria-label={`Ouvrir ${grid.name}${filledToday ? ", déjà remplie aujourd’hui" : ""}`}
    >
      <span className="pixel-overview-copy">
        <strong>{grid.name}</strong>
        <small>{daysFilled} jours · série {currentStreak} j</small>
      </span>
      <PixelGridYearPreview grid={grid} />
      <span className="pixel-open-button">Ouvrir</span>
    </button>
  );
}

export function YearInPixelsPage({ userId }: { userId: string }) {
  const {
    grids,
    storageError,
    addGrid,
    paintDay,
    resetGrid,
    updateLegend,
    deleteGrid,
    isLoading,
  } = usePixelGrids(userId);
  const {
    data: savedPalettes,
    setData: setSavedPalettes,
    error: paletteStorageError,
    isLoading: arePalettesLoading,
  } = useUserDocument<PixelPalette[]>(
    userId,
    "pixel_palettes",
    EMPTY_PALETTES,
  );
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [activeGridId, setActiveGridId] = useState<string | null>(null);
  const [selectedGridId, setSelectedGridId] = useState<string | null>(null);
  const [selectedLegendId, setSelectedLegendId] = useState<string | null>(null);
  const activeGrid = grids.find((grid) => grid.id === activeGridId) ?? null;
  const selectedGrid = grids.find((grid) => grid.id === selectedGridId) ?? grids[0];
  const overviewGrids = selectedGrid ? [selectedGrid, ...grids.filter((grid) => grid.id !== selectedGrid.id)] : grids;

  function handleCreate(input: CreatePixelGridInput) {
    const grid = addGrid(input);
    setIsFormOpen(false);
    setSelectedGridId(grid.id);
    setSelectedLegendId(grid.legend[0]?.id ?? null);
    setActiveGridId(grid.id);
  }

  function openGrid(grid: PixelGrid) {
    setSelectedGridId(grid.id);
    setSelectedLegendId(grid.legend[0]?.id ?? null);
    setActiveGridId(grid.id);
  }

  function closeGrid() {
    setActiveGridId(null);
    setSelectedLegendId(null);
  }

  function handleDeleteGrid(gridId: string) {
    deleteGrid(gridId);
    setActiveGridId(null);
    setSelectedGridId((current) => (current === gridId ? null : current));
    setSelectedLegendId(null);
  }

  return (
    <section className="pixel-page">
      <h1 className="pixel-page-title">Mes grilles</h1>
      <div className="pixel-page-content">
        {isLoading || arePalettesLoading ? (
          <p role="status">Chargement de tes grilles…</p>
        ) : isFormOpen ? (
          <PixelGridForm
            onSubmit={handleCreate}
            onCancel={() => setIsFormOpen(false)}
            savedPalettes={savedPalettes}
            paletteStorageError={paletteStorageError}
            onSavePalette={(palette) =>
              setSavedPalettes((current) => [...current, palette])
            }
          />
        ) : (
          <>
            <PixelGridHeader
              grids={grids}
              selectedGridId={selectedGridId}
              onSelectGrid={setSelectedGridId}
              onCreateGrid={() => setIsFormOpen(true)}
            />

            {storageError && (
              <p className="storage-error" role="alert">
                {storageError}
              </p>
            )}

            <section className="pixel-overview" aria-labelledby="pixel-overview-title">
              {grids.length > 0 ? (
                <div className="pixel-overview-list">
                  {overviewGrids.map((grid) => (
                    <PixelGridOverview
                      grid={grid}
                      key={grid.id}
                      onOpen={() => openGrid(grid)}
                    />
                  ))}
                </div>
              ) : (
                <p className="pixel-overview-empty">
                  Crée une grille pour commencer à suivre ton année.
                </p>
              )}

              <button
                className="pixel-overview-create"
                type="button"
                onClick={() => setIsFormOpen(true)}
              >
                <Plus size={16} /> Créer ma propre grille
              </button>
            </section>
          </>
        )}
      </div>

      {activeGrid && (
        <Modal
          title={`${activeGrid.name} · ${activeGrid.year}`}
          onClose={closeGrid}
        >
          <PixelGridCalendar
            grid={activeGrid}
            selectedLegendId={selectedLegendId}
            storageError={storageError}
            onSelectLegend={setSelectedLegendId}
            onPaint={(date, legendId) =>
              paintDay(activeGrid.id, date, legendId)
            }
            onReset={() => resetGrid(activeGrid.id)}
            onUpdateLegend={(legend) => updateLegend(activeGrid.id, legend)}
            onDelete={() => handleDeleteGrid(activeGrid.id)}
          />
        </Modal>
      )}
    </section>
  );
}
