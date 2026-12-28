import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "../../lib/supabase";

interface GoogleCodeResponse { code?: string; error?: string; }
interface GoogleIdentity {
  accounts: { oauth2: {
    initCodeClient: (options: {
      client_id: string;
      scope: string;
      ux_mode: "popup";
      select_account: boolean;
      callback: (response: GoogleCodeResponse) => void;
      error_callback: () => void;
    }) => { requestCode: () => void };
  } };
}
declare global { interface Window { google?: GoogleIdentity; } }

export interface CalendarEvent {
  id: string;
  title: string;
  start: string;
  end: string;
  location?: string;
  allDay: boolean;
}

export interface GoogleCalendar {
  id: string;
  name: string;
}

interface CalendarResult {
  calendars: GoogleCalendar[];
  selectedCalendarIds: string[];
  events: CalendarEvent[];
}

class CalendarError extends Error {
  constructor(message: string, readonly code?: string) { super(message); }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isConnection(value: unknown): value is { connected: boolean } {
  return isRecord(value) && typeof value.connected === "boolean";
}

function isSelection(value: unknown): value is { selectedCalendarIds: string[] } {
  return isRecord(value) && Array.isArray(value.selectedCalendarIds) &&
    value.selectedCalendarIds.every((id: unknown) => typeof id === "string");
}

function isCalendarResult(value: unknown): value is CalendarResult {
  return isRecord(value) && Array.isArray(value.selectedCalendarIds) &&
    value.selectedCalendarIds.every((id: unknown) => typeof id === "string") && Array.isArray(value.calendars) &&
    value.calendars.every((calendar: unknown) => isRecord(calendar) && typeof calendar.id === "string" && typeof calendar.name === "string") &&
    Array.isArray(value.events) && value.events.every((event: unknown) =>
      isRecord(event) && typeof event.id === "string" && typeof event.title === "string" &&
      typeof event.start === "string" && typeof event.end === "string" && typeof event.allDay === "boolean" &&
      (event.location === undefined || typeof event.location === "string"));
}

let identityLoading: Promise<void> | null = null;
function loadGoogleIdentity(): Promise<void> {
  if (window.google?.accounts.oauth2) return Promise.resolve();
  if (identityLoading) return identityLoading;
  identityLoading = new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.onload = () => window.google?.accounts.oauth2 ? resolve() : reject(new Error("Le service Google est indisponible."));
    script.onerror = () => reject(new Error("Impossible de charger le service Google."));
    document.head.appendChild(script);
  }).catch((error: unknown) => { identityLoading = null; throw error; });
  return identityLoading;
}

async function calendarRequest<T>(body: Record<string, unknown>, validate: (value: unknown) => value is T): Promise<T> {
  const url = import.meta.env.VITE_SUPABASE_URL?.trim();
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();
  if (!supabase || !url || !anonKey) throw new CalendarError("Supabase n’est pas configuré.");
  const { data, error } = await supabase.auth.getSession();
  if (error || !data.session) throw new CalendarError("Ta session Vision a expiré. Reconnecte-toi.");
  const result = await fetch(`${url.replace(/\/$/, "")}/functions/v1/google-calendar`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${data.session.access_token}`,
      apikey: anonKey,
      "Content-Type": "application/json",
      "X-Requested-With": "XMLHttpRequest",
    },
    body: JSON.stringify(body),
  });
  const payload: unknown = await result.json().catch(() => null);
  if (!result.ok) {
    if (payload && typeof payload === "object" && "error" in payload && typeof payload.error === "string") {
      const code = "code" in payload && typeof payload.code === "string" ? payload.code : undefined;
      throw new CalendarError(payload.error, code);
    }
    throw new CalendarError(`Le service Google Calendar est indisponible (erreur ${result.status}).`);
  }
  if (!validate(payload)) throw new CalendarError("Réponse Google Calendar invalide.");
  return payload;
}

function dayRange(day: string) {
  const start = new Date(`${day}T00:00:00`);
  const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 1);
  return { timeMin: start.toISOString(), timeMax: end.toISOString() };
}

export function useGoogleCalendar(day: string) {
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim();
  const [connected, setConnected] = useState(false);
  const [checking, setChecking] = useState(true);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [calendars, setCalendars] = useState<GoogleCalendar[]>([]);
  const [selectedCalendarIds, setSelectedCalendarIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [ready, setReady] = useState(false);
  const [revision, setRevision] = useState(0);
  const generation = useRef(0);

  const reportError = useCallback((failure: unknown) => {
    if (failure instanceof CalendarError && failure.code === "google_reconnect") {
      setConnected(false);
      setEvents([]);
      setCalendars([]);
      setSelectedCalendarIds([]);
    }
    setError(failure instanceof Error ? failure.message : "Google Calendar est indisponible.");
  }, []);

  const checkConnection = useCallback(async () => {
    const request = ++generation.current;
    setChecking(true);
    setError(null);
    try {
      const result = await calendarRequest({ action: "status" }, isConnection);
      if (request === generation.current) setConnected(result.connected);
    } catch (failure: unknown) {
      if (request === generation.current) reportError(failure);
    } finally {
      if (request === generation.current) setChecking(false);
    }
  }, [reportError]);

  useEffect(() => {
    if (!clientId) { setChecking(false); return; }
    let active = true;
    void loadGoogleIdentity().then(() => { if (active) setReady(true); }).catch((failure: unknown) => {
      if (active) reportError(failure);
    });
    void checkConnection();
    return () => { active = false; generation.current += 1; };
  }, [clientId, checkConnection, reportError]);

  useEffect(() => {
    if (!connected) { setLoading(false); return; }
    const request = ++generation.current;
    setLoading(true);
    setError(null);
    void calendarRequest({ action: "load", ...dayRange(day) }, isCalendarResult).then((result) => {
      if (request !== generation.current) return;
      setCalendars(result.calendars);
      setSelectedCalendarIds(result.selectedCalendarIds);
      setEvents(result.events);
    }).catch((failure: unknown) => {
      if (request === generation.current) reportError(failure);
    }).finally(() => {
      if (request === generation.current) setLoading(false);
    });
    return () => { generation.current += 1; };
  }, [connected, day, revision, reportError]);

  function connect() {
    if (!clientId || !ready || !window.google) {
      setError("Le service Google n’est pas disponible. Recharge la page pour réessayer.");
      return;
    }
    const request = ++generation.current;
    setLoading(true);
    setError(null);
    try {
      const client = window.google.accounts.oauth2.initCodeClient({
        client_id: clientId,
        scope: "https://www.googleapis.com/auth/calendar.readonly",
        ux_mode: "popup",
        select_account: true,
        callback: (result) => {
          if (request !== generation.current) return;
          if (result.error || !result.code) {
            setError("La connexion Google a échoué.");
            setLoading(false);
            return;
          }
          void calendarRequest({ action: "connect", code: result.code }, isConnection).then((saved) => {
            if (request === generation.current) setConnected(saved.connected);
          }).catch((failure: unknown) => {
            if (request === generation.current) reportError(failure);
          }).finally(() => {
            if (request === generation.current) setLoading(false);
          });
        },
        error_callback: () => {
          if (request === generation.current) { setError("La connexion Google a été interrompue."); setLoading(false); }
        },
      });
      client.requestCode();
    } catch (failure: unknown) {
      if (request === generation.current) { reportError(failure); setLoading(false); }
    }
  }

  async function disconnect() {
    const request = ++generation.current;
    setLoading(true);
    setError(null);
    try {
      await calendarRequest({ action: "disconnect" }, isConnection);
      if (request !== generation.current) return;
      setConnected(false);
      setEvents([]);
      setCalendars([]);
      setSelectedCalendarIds([]);
    } catch (failure: unknown) {
      if (request === generation.current) reportError(failure);
    } finally {
      if (request === generation.current) setLoading(false);
    }
  }

  async function selectCalendars(ids: string[]) {
    const request = ++generation.current;
    const previousSelection = selectedCalendarIds;
    setLoading(true);
    setError(null);
    setSelectedCalendarIds(ids);
    try {
      const result = await calendarRequest({ action: "select", ids }, isSelection);
      if (request !== generation.current) return;
      setSelectedCalendarIds(result.selectedCalendarIds);
      setEvents([]);
      setRevision((value) => value + 1);
    } catch (failure: unknown) {
      if (request === generation.current) {
        setSelectedCalendarIds(previousSelection);
        reportError(failure);
      }
    } finally {
      if (request === generation.current) setLoading(false);
    }
  }

  /** Événements d'une période (jours AAAA-MM-JJ inclus), sans toucher à ceux du jour. */
  const loadEvents = useCallback(async (firstDay: string, lastDay: string) => {
    const range = { timeMin: dayRange(firstDay).timeMin, timeMax: dayRange(lastDay).timeMax };
    return (await calendarRequest({ action: "load", ...range }, isCalendarResult)).events;
  }, []);

  const refresh = () => {
    if (connected) setRevision((value) => value + 1);
    else void checkConnection();
  };
  return { configured: Boolean(clientId), connected, checking, ready, calendars, selectedCalendarIds, events, error, loading, connect, disconnect, selectCalendars, refresh, loadEvents };
}
