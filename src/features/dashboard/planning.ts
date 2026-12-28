import { useEffect, useState } from "react";
import { addDays } from "../arcs/services/arcDates";
import type { CalendarEvent, useGoogleCalendar } from "./useGoogleCalendar";

export const MAX_PRIORITIES = 3;

const toDate = (day: string) => new Date(`${day}T12:00:00`);

export function formatDay(day: string, options: Intl.DateTimeFormatOptions) {
  return toDate(day).toLocaleDateString("fr-FR", options);
}

export function formatTime(value: string) {
  return new Date(value).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
}

/** Lundi de la semaine qui contient `day`. */
function mondayOf(day: string) {
  return addDays(day, -((toDate(day).getDay() + 6) % 7));
}

export function weekDays(day: string) {
  const monday = mondayOf(day);
  return Array.from({ length: 7 }, (_, index) => addDays(monday, index));
}

/** Semaines complètes (lundi à dimanche) qui couvrent le mois de `day`. */
export function monthDays(day: string) {
  const month = day.slice(0, 7);
  const days: string[] = [];
  let current = mondayOf(`${month}-01`);
  do {
    days.push(...weekDays(current));
    current = addDays(current, 7);
  } while (current.slice(0, 7) === month);
  return days;
}

export function eventsOn(events: CalendarEvent[], day: string) {
  const from = new Date(`${day}T00:00:00`).getTime();
  const to = new Date(`${addDays(day, 1)}T00:00:00`).getTime();
  return events.filter((event) => event.allDay
    ? event.start <= day && day < event.end
    : new Date(event.start).getTime() < to && new Date(event.end).getTime() > from);
}

/** Charge les événements d'une période quand `enabled` est vrai. */
export function useRangeEvents(calendar: ReturnType<typeof useGoogleCalendar>, firstDay: string, lastDay: string, enabled: boolean) {
  const [state, setState] = useState<{ events: CalendarEvent[]; loading: boolean; error: string }>({ events: [], loading: false, error: "" });
  const { connected, events: todayEvents, loadEvents } = calendar;

  useEffect(() => {
    if (!enabled || !connected) { setState({ events: [], loading: false, error: "" }); return; }
    let active = true;
    setState({ events: [], loading: true, error: "" });
    loadEvents(firstDay, lastDay)
      .then((events) => { if (active) setState({ events, loading: false, error: "" }); })
      .catch((error: unknown) => { if (active) setState({ events: [], loading: false, error: error instanceof Error ? error.message : "Google Calendar est indisponible." }); });
    return () => { active = false; };
    // todayEvents change après « Actualiser » ou un changement d'agendas : on recharge alors la période.
  }, [enabled, connected, firstDay, lastDay, loadEvents, todayEvents]);

  return state;
}
