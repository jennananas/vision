import type { useGoogleCalendar } from "../useGoogleCalendar";
import { eventsOn, formatDay, formatTime, monthDays, useRangeEvents, weekDays } from "../planning";
import { isRoutineActive, type Routine, type TimeblockRoutine } from "../types";

export type PlanningView = "day" | "week" | "month";

const views: [PlanningView, string][] = [["day", "Jour"], ["week", "Semaine"], ["month", "Mois"]];

interface Props {
  view: PlanningView;
  onViewChange: (view: PlanningView) => void;
  today: string;
  time: string;
  routines: Routine[];
  calendar: ReturnType<typeof useGoogleCalendar>;
  onOpenSettings: () => void;
  onPlanTomorrow: () => void;
}

interface Slot { id: string; from: string; to: string; label: string; title: string; kind: "routine" | "event" | "free"; active?: boolean; }

const minutes = (value: string) => Number(value.slice(0, 2)) * 60 + Number(value.slice(3, 5));

function daySlots(today: string, time: string, blocks: TimeblockRoutine[], events: ReturnType<typeof eventsOn>): Slot[] {
  const slots: Slot[] = [
    ...blocks.map((routine): Slot => ({ id: routine.id, from: routine.start, to: routine.end > routine.start ? routine.end : "24:00", label: `${routine.start} – ${routine.end}`, title: routine.name, kind: "routine", active: isRoutineActive(routine, time) })),
    ...events.map((event): Slot => {
      if (event.allDay) return { id: event.id, from: "", to: "", label: "Journée", title: event.title, kind: "event" };
      const startsBefore = new Date(event.start) < new Date(`${today}T00:00:00`);
      const from = startsBefore ? "00:00" : formatTime(event.start);
      const to = formatTime(event.end);
      return { id: event.id, from, to: to > from ? to : "24:00", label: `${formatTime(event.start)} – ${to}`, title: event.location ? `${event.title} · ${event.location}` : event.title, kind: "event" };
    }),
  ].sort((a, b) => a.from.localeCompare(b.from));

  // Ajoute un « Temps libre » quand au moins une heure sépare deux créneaux.
  const result: Slot[] = [];
  let busyUntil = "";
  for (const slot of slots) {
    if (busyUntil && slot.from && minutes(slot.from) - minutes(busyUntil) >= 60) {
      result.push({ id: `free-${busyUntil}`, from: busyUntil, to: slot.from, label: `${busyUntil} – ${slot.from}`, title: "Temps libre", kind: "free" });
    }
    result.push(slot);
    if (slot.to > busyUntil) busyUntil = slot.to;
  }
  return result;
}

export function PlanningPanel({ view, onViewChange, today, time, routines, calendar, onOpenSettings, onPlanTomorrow }: Props) {
  const days = view === "month" ? monthDays(today) : weekDays(today);
  const range = useRangeEvents(calendar, days[0], days[days.length - 1], view !== "day");
  const blocks = routines.filter((routine): routine is TimeblockRoutine => routine.type !== "frequency");
  const slots = daySlots(today, time, blocks, eventsOn(calendar.events, today));
  const loading = calendar.checking || calendar.loading || range.loading;
  const error = calendar.error || range.error;

  return <section className="dashboard-card dashboard-planning" aria-labelledby="dashboard-planning-title">
    <div className="dashboard-card-heading">
      <h2 id="dashboard-planning-title">Planning</h2>
      <div className="dashboard-segmented" role="group" aria-label="Vue du planning">
        {views.map(([id, label]) => <button type="button" key={id} aria-pressed={view === id} onClick={() => onViewChange(id)}>{label}</button>)}
      </div>
    </div>

    {error && <p className="storage-error" role="alert">{error}</p>}
    {loading && <p className="dashboard-muted" role="status">Chargement de ton agenda…</p>}
    {!calendar.checking && !calendar.connected && <><p className="dashboard-muted">Connecte ton compte Google pour retrouver tes événements ici.</p><button type="button" className="dashboard-secondary" onClick={onOpenSettings}>Ouvrir les paramètres</button></>}
    {calendar.connected && !loading && calendar.calendars.length > 0 && calendar.selectedCalendarIds.length === 0 && <p className="dashboard-muted">Aucun agenda sélectionné dans les paramètres.</p>}

    {view === "day" && <ol className="dashboard-slots">
      {slots.map((slot) => <li key={slot.id} className={`dashboard-slot dashboard-slot--${slot.kind}${slot.active ? " is-active" : ""}`}><time>{slot.label}</time><strong>{slot.title}</strong></li>)}
      <li><button type="button" className="dashboard-slot dashboard-slot--plan" onClick={onPlanTomorrow}>Planifier demain</button></li>
    </ol>}

    {view === "week" && <div className="dashboard-calendar-scroll"><div className="dashboard-week">
      {days.map((day) => <div key={day} className={`dashboard-day${day === today ? " is-today" : ""}`}>
        <strong>{formatDay(day, { weekday: "short", day: "numeric" })}</strong>
        {blocks.map((routine) => <span key={routine.id} className="dashboard-chip dashboard-chip--routine">{routine.start} {routine.name}</span>)}
        {eventsOn(range.events, day).map((event) => <span key={event.id} className="dashboard-chip">{event.allDay ? "" : `${formatTime(event.start)} `}{event.title}</span>)}
      </div>)}
    </div></div>}

    {view === "month" && <div className="dashboard-calendar-scroll">
      <h3>{formatDay(today, { month: "long", year: "numeric" })}</h3>
      <div className="dashboard-month">
        {weekDays(today).map((day) => <b key={day}>{formatDay(day, { weekday: "short" })}</b>)}
        {days.map((day) => <div key={day} className={`dashboard-day${day === today ? " is-today" : ""}${day.slice(0, 7) !== today.slice(0, 7) ? " is-outside" : ""}`}>
          <span>{Number(day.slice(8))}</span>
          {eventsOn(range.events, day).map((event) => <span key={event.id} className="dashboard-chip">{event.title}</span>)}
        </div>)}
      </div>
    </div>}

    {calendar.connected && <button type="button" className="dashboard-secondary dashboard-planning-refresh" disabled={calendar.loading} onClick={calendar.refresh}>Actualiser l’agenda</button>}
  </section>;
}
