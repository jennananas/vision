import { useCallback, useEffect, useRef, useState } from "react";

interface GoogleTokenResponse { access_token?: string; expires_in?: number; error?: string; }
class GoogleAuthorizationError extends Error {}
interface GoogleTokenClient { requestAccessToken: (options?: { prompt?: string }) => void; }
interface GoogleIdentity {
  accounts: { oauth2: {
    initTokenClient: (options: { client_id: string; scope: string; callback: (response: GoogleTokenResponse) => void; error_callback: () => void }) => GoogleTokenClient;
    revoke: (token: string, callback: () => void) => void;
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

async function getPages(url: URL, token: string): Promise<unknown[]> {
  const items: unknown[] = [];
  let next: string | undefined;
  do {
    if (next) url.searchParams.set("pageToken", next);
    const response = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
    if (response.status === 401) throw new GoogleAuthorizationError("La connexion Google a expiré. Reconnecte ton compte.");
    if (!response.ok) throw new Error(`Impossible de charger Google Calendar (erreur ${response.status}).`);
    const page: { items?: unknown[]; nextPageToken?: string } = await response.json();
    if (page.items && !Array.isArray(page.items)) throw new Error("La réponse de Google Calendar est invalide.");
    items.push(...(page.items ?? []));
    next = page.nextPageToken;
  } while (next);
  return items;
}

function isCalendar(value: unknown): value is { id: string } {
  return !!value && typeof value === "object" && "id" in value && typeof value.id === "string";
}

interface GoogleEvent { id: string; summary?: string; status?: string; location?: string; start: { date?: string; dateTime?: string }; end: { date?: string; dateTime?: string }; }
function isGoogleEvent(value: unknown): value is GoogleEvent {
  if (!value || typeof value !== "object" || !("id" in value) || typeof value.id !== "string" || !("start" in value) || !("end" in value)) return false;
  return !!value.start && typeof value.start === "object" && !!value.end && typeof value.end === "object";
}

export async function fetchEvents(token: string, day: string): Promise<CalendarEvent[]> {
  const calendars = await getPages(new URL("https://www.googleapis.com/calendar/v3/users/me/calendarList?maxResults=250"), token);
  if (!calendars.every(isCalendar)) throw new Error("La liste des agendas reçue est invalide.");
  const start = new Date(`${day}T00:00:00`);
  const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 1);
  const groups = await Promise.all(calendars.map(async (calendar) => {
    const url = new URL(`https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendar.id)}/events`);
    url.search = new URLSearchParams({ timeMin: start.toISOString(), timeMax: end.toISOString(), singleEvents: "true", orderBy: "startTime", maxResults: "250" }).toString();
    const items = (await getPages(url, token)).filter((event) => !(event && typeof event === "object" && "status" in event && event.status === "cancelled"));
    if (!items.every(isGoogleEvent)) throw new Error("Les événements reçus sont invalides.");
    return items.filter((event) => event.status !== "cancelled").map((event) => ({
      id: `${calendar.id}:${event.id}`,
      title: event.summary || "Sans titre",
      start: event.start.dateTime ?? event.start.date ?? "",
      end: event.end.dateTime ?? event.end.date ?? "",
      location: event.location,
      allDay: !event.start.dateTime,
    })).filter((event) => event.start && event.end);
  }));
  return groups.flat().sort((a, b) => a.allDay !== b.allDay ? (a.allDay ? -1 : 1) : a.allDay ? a.start.localeCompare(b.start) : Date.parse(a.start) - Date.parse(b.start));
}

export function useGoogleCalendar(day: string) {
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim();
  const [token, setToken] = useState<string | null>(null);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [ready, setReady] = useState(false);
  const [revision, setRevision] = useState(0);
  const expiry = useRef<number | undefined>();
  const generation = useRef(0);

  useEffect(() => {
    if (!clientId) return;
    let active = true;
    void loadGoogleIdentity().then(() => { if (active) setReady(true); }).catch((failure: unknown) => {
      if (active) setError(failure instanceof Error ? failure.message : "Impossible de charger le service Google.");
    });
    return () => { active = false; };
  }, [clientId]);

  const disconnect = useCallback(() => {
    generation.current += 1;
    if (token && window.google) window.google.accounts.oauth2.revoke(token, () => {});
    window.clearTimeout(expiry.current);
    setToken(null);
    setEvents([]);
    setError(null);
    setLoading(false);
  }, [token]);

  useEffect(() => {
    if (!token) return;
    let active = true;
    setLoading(true);
    void fetchEvents(token, day).then((result) => {
      if (active) { setEvents(result); setError(null); }
    }).catch((failure: unknown) => {
      if (active) { setEvents([]); if (failure instanceof GoogleAuthorizationError) setToken(null); setError(failure instanceof Error ? failure.message : "Impossible de charger Google Calendar."); }
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [token, day, revision]);
  useEffect(() => () => { generation.current += 1; window.clearTimeout(expiry.current); }, []);

  function connect() {
    if (!clientId) { setError("Google Calendar n’est pas encore configuré."); return; }
    if (!ready || !window.google) { setError("Le service Google n’est pas disponible. Recharge la page pour réessayer."); return; }
    const request = ++generation.current;
    setLoading(true);
    setError(null);
    try {
      const client = window.google.accounts.oauth2.initTokenClient({
        client_id: clientId,
        scope: "https://www.googleapis.com/auth/calendar.readonly",
        callback: (response) => {
          if (request !== generation.current) return;
          if (response.error || !response.access_token || !response.expires_in) { setError("La connexion Google a échoué."); setLoading(false); return; }
          setToken(response.access_token);
          window.clearTimeout(expiry.current);
          expiry.current = window.setTimeout(() => { setToken(null); setEvents([]); setError("La connexion Google a expiré. Reconnecte ton compte."); }, response.expires_in * 1000);
        },
        error_callback: () => { if (request === generation.current) { setError("La connexion Google a été interrompue."); setLoading(false); } },
      });
      client.requestAccessToken({ prompt: "consent" });
    } catch (failure: unknown) {
      if (request === generation.current) { setError(failure instanceof Error ? failure.message : "Impossible de se connecter à Google."); setLoading(false); }
    }
  }
  const refresh = () => setRevision((value) => value + 1);
  return { configured: Boolean(clientId), connected: Boolean(token), ready, events, error, loading, connect, disconnect, refresh };
}
