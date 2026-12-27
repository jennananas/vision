const CALENDAR_SCOPE = "https://www.googleapis.com/auth/calendar.readonly";

class ServiceError extends Error {
  constructor(message, status = 500, code = "service_error") {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function response(body, status, origin) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      "Access-Control-Allow-Origin": origin,
      "Vary": "Origin",
    },
  });
}

function decodeBase64(value) {
  return Uint8Array.from(atob(value), (char) => char.charCodeAt(0));
}

function encodeBase64(value) {
  return btoa(String.fromCharCode(...new Uint8Array(value)));
}

async function encryptionKey(value) {
  let bytes;
  try { bytes = decodeBase64(value); } catch { throw new ServiceError("Clé de chiffrement Google Calendar invalide."); }
  if (bytes.length !== 32) throw new ServiceError("Clé de chiffrement Google Calendar invalide.");
  return crypto.subtle.importKey("raw", bytes, "AES-GCM", false, ["encrypt", "decrypt"]);
}

async function encryptToken(token, userId, key) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: new TextEncoder().encode(userId) },
    key,
    new TextEncoder().encode(token),
  );
  return `v1.${encodeBase64(iv)}.${encodeBase64(ciphertext)}`;
}

async function decryptToken(value, userId, key) {
  try {
    const [version, iv, ciphertext, extra] = value.split(".");
    if (version !== "v1" || !iv || !ciphertext || extra) throw new Error("Invalid encrypted token.");
    const plaintext = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: decodeBase64(iv), additionalData: new TextEncoder().encode(userId) },
      key,
      decodeBase64(ciphertext),
    );
    return new TextDecoder().decode(plaintext);
  } catch {
    throw new ServiceError("Impossible de déchiffrer la connexion Google. Vérifie la clé serveur.");
  }
}

async function requestGoogleToken(parameters) {
  const result = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(parameters),
  });
  const data = await result.json().catch(() => null);
  if (!result.ok) {
    if (data?.error === "invalid_grant") {
      if (parameters.grant_type === "authorization_code") {
        throw new ServiceError("Le code de connexion Google a expiré, a déjà été utilisé ou ne correspond pas au client configuré. Relance la connexion et vérifie l’identifiant OAuth.", 400, "google_invalid_code");
      }
      throw new ServiceError("La connexion Google a expiré ou a été révoquée. Reconnecte ton compte.", 401, "google_reconnect");
    }
    if (["invalid_client", "unauthorized_client", "deleted_client", "disabled_client"].includes(data?.error)) {
      throw new ServiceError("Google refuse le client OAuth. Vérifie que GOOGLE_CLIENT_ID et GOOGLE_CLIENT_SECRET correspondent au même client Google Cloud, et que son identifiant est aussi utilisé par l’application.", 502, "google_invalid_client");
    }
    if (data?.error === "redirect_uri_mismatch") {
      throw new ServiceError("L’origine de l’application ne correspond pas à celle attendue par Google. Vérifie l’origine JavaScript autorisée du client OAuth.", 502, "google_redirect_mismatch");
    }
    if (data?.error === "invalid_request") {
      throw new ServiceError("Google refuse la requête OAuth. Vérifie la configuration du client OAuth et de l’origine de l’application.", 502, "google_invalid_request");
    }
    if (data?.error === "invalid_scope") {
      throw new ServiceError("Google refuse les autorisations demandées. Vérifie la configuration des autorisations Google Calendar.", 502, "google_invalid_scope");
    }
    if (["access_denied", "admin_policy_enforced", "org_internal"].includes(data?.error)) {
      throw new ServiceError("L’accès Google a été refusé par le compte ou par sa politique d’organisation.", 403, "google_access_denied");
    }
    if (data?.error === "unsupported_grant_type") {
      throw new ServiceError("Google refuse le type de connexion demandé. Vérifie la configuration de la fonction Google Calendar.", 502, "google_unsupported_grant");
    }
    throw new ServiceError(`Google refuse l’échange de connexion (statut HTTP ${result.status}, motif non reconnu).`, 502, "google_token_error");
  }
  if (!data || typeof data.access_token !== "string") throw new ServiceError("Réponse de connexion Google invalide.", 502);
  return data;
}

async function googlePages(url, token) {
  const items = [];
  let next;
  do {
    if (next) url.searchParams.set("pageToken", next);
    const result = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
    if (result.status === 401) throw new ServiceError("La connexion Google a expiré. Reconnecte ton compte.", 401, "google_reconnect");
    if (!result.ok) throw new ServiceError(`Impossible de charger Google Calendar (erreur ${result.status}).`, 502);
    const data = await result.json();
    if (!data || (data.items !== undefined && !Array.isArray(data.items)) ||
        (data.nextPageToken !== undefined && typeof data.nextPageToken !== "string")) {
      throw new ServiceError("Réponse Google Calendar invalide.", 502);
    }
    items.push(...(data.items ?? []));
    next = data.nextPageToken;
  } while (next);
  return items;
}

export async function fetchCalendars(token) {
  const items = await googlePages(new URL("https://www.googleapis.com/calendar/v3/users/me/calendarList?maxResults=250"), token);
  if (!items.every((item) => item && typeof item.id === "string")) {
    throw new ServiceError("Liste des agendas Google invalide.", 502);
  }
  return items.map((item) => ({
    id: item.id,
    name: typeof item.summaryOverride === "string" && item.summaryOverride.trim()
      ? item.summaryOverride : typeof item.summary === "string" && item.summary.trim() ? item.summary : "Agenda sans nom",
  }));
}

export async function fetchEvents(token, calendarIds, timeMin, timeMax) {
  const groups = await Promise.all(calendarIds.map(async (calendarId) => {
    const url = new URL(`https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events`);
    url.search = new URLSearchParams({ timeMin, timeMax, singleEvents: "true", orderBy: "startTime", maxResults: "250" }).toString();
    const items = (await googlePages(url, token)).filter((item) => item?.status !== "cancelled");
    if (!items.every((item) => item && typeof item.id === "string" && item.start && typeof item.start === "object" && item.end && typeof item.end === "object")) {
      throw new ServiceError("Événements Google Calendar invalides.", 502);
    }
    return items.map((item) => ({
      id: `${calendarId}:${item.id}`,
      title: typeof item.summary === "string" && item.summary ? item.summary : "Sans titre",
      start: item.start.dateTime ?? item.start.date ?? "",
      end: item.end.dateTime ?? item.end.date ?? "",
      location: typeof item.location === "string" ? item.location : undefined,
      allDay: !item.start.dateTime,
    })).filter((event) => typeof event.start === "string" && event.start && typeof event.end === "string" && event.end);
  }));
  return groups.flat().sort((a, b) => a.allDay !== b.allDay ? (a.allDay ? -1 : 1) : a.allDay ? a.start.localeCompare(b.start) : Date.parse(a.start) - Date.parse(b.start));
}

export async function handleRequest(request, env, createClient) {
  const origin = request.headers.get("Origin");
  const allowedOrigins = (env.GOOGLE_CALENDAR_ALLOWED_ORIGINS ?? "").split(",").map((value) => value.trim()).filter(Boolean);
  if (!origin || !allowedOrigins.includes(origin)) return new Response("Origine non autorisée.", { status: 403 });
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-requested-with",
    "Vary": "Origin",
  } });
  if (request.method !== "POST") return response({ error: "Méthode non autorisée." }, 405, origin);
  if (request.headers.get("X-Requested-With") !== "XMLHttpRequest") return response({ error: "Requête non autorisée." }, 403, origin);
  if (!env.SUPABASE_URL || !env.SUPABASE_ANON_KEY || !env.SUPABASE_SERVICE_ROLE_KEY ||
      !env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET || !env.GOOGLE_CALENDAR_ENCRYPTION_KEY) {
    return response({ error: "Google Calendar n’est pas configuré côté serveur." }, 503, origin);
  }

  try {
    const authorization = request.headers.get("Authorization");
    if (!authorization?.startsWith("Bearer ")) throw new ServiceError("Connexion Vision requise.", 401);
    const client = createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
      global: { headers: { Authorization: authorization } },
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data: auth, error: authError } = await client.auth.getUser(authorization.slice(7));
    if (authError || !auth.user) throw new ServiceError("Session Vision invalide.", 401);
    const userId = auth.user.id;
    const { data: profile, error: profileError } = await client.from("profiles").select("user_id").eq("user_id", userId).maybeSingle();
    if (profileError || !profile) throw new ServiceError("Session Vision non autorisée.", 403);
    const admin = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { autoRefreshToken: false, persistSession: false } });
    const text = await request.text();
    if (text.length > 20000) throw new ServiceError("Requête trop longue.", 413);
    let payload;
    try { payload = JSON.parse(text); } catch { throw new ServiceError("Requête invalide.", 400); }
    if (!payload || typeof payload !== "object" || typeof payload.action !== "string") throw new ServiceError("Requête invalide.", 400);
    const table = () => admin.from("google_calendar_connections");
    const { data: connection, error: readError } = await table().select("refresh_token_ciphertext, selected_calendar_ids").eq("user_id", userId).maybeSingle();
    if (readError) throw new ServiceError("Impossible de charger la connexion Google.");
    if (payload.action === "status") return response({ connected: Boolean(connection) }, 200, origin);
    const key = await encryptionKey(env.GOOGLE_CALENDAR_ENCRYPTION_KEY);

    if (payload.action === "connect") {
      if (typeof payload.code !== "string" || !payload.code || payload.code.length > 4096) throw new ServiceError("Code Google invalide.", 400);
      const tokens = await requestGoogleToken({ code: payload.code, client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, redirect_uri: origin, grant_type: "authorization_code" });
      if (typeof tokens.scope !== "string" || !tokens.scope.split(" ").includes(CALENDAR_SCOPE)) {
        throw new ServiceError("L’accès en lecture à Google Calendar n’a pas été accordé.", 403);
      }
      if (typeof tokens.refresh_token !== "string" || !tokens.refresh_token) {
        throw new ServiceError("Google n’a pas fourni de connexion durable. Révoque l’accès de l’application dans ton compte Google, puis reconnecte-la.", 400);
      }
      const encrypted = await encryptToken(tokens.refresh_token, userId, key);
      const { error: saveError } = await table().upsert({ user_id: userId, refresh_token_ciphertext: encrypted, selected_calendar_ids: null, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
      if (saveError) throw new ServiceError("Impossible d’enregistrer la connexion Google.");
      return response({ connected: true }, 200, origin);
    }
    if (!connection) throw new ServiceError("Connecte d’abord ton compte Google.", 409, "google_reconnect");
    const refreshToken = await decryptToken(connection.refresh_token_ciphertext, userId, key);
    if (payload.action === "disconnect") {
      const revoked = await fetch("https://oauth2.googleapis.com/revoke", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ token: refreshToken }),
      });
      if (!revoked.ok) {
        const detail = await revoked.json().catch(() => null);
        if (detail?.error !== "invalid_token") throw new ServiceError("Impossible de révoquer l’accès Google. Réessaie.", 502);
      }
      const { error: deleteError } = await table().delete().eq("user_id", userId);
      if (deleteError) throw new ServiceError("Impossible de supprimer la connexion Google.");
      return response({ connected: false }, 200, origin);
    }
    if (payload.action !== "load" && payload.action !== "select") throw new ServiceError("Action inconnue.", 400);
    const tokens = await requestGoogleToken({ refresh_token: refreshToken, client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, grant_type: "refresh_token" });
    const calendars = await fetchCalendars(tokens.access_token);
    const availableIds = new Set(calendars.map((calendar) => calendar.id));
    if (payload.action === "select") {
      if (!Array.isArray(payload.ids) || payload.ids.length > 1000 || !payload.ids.every((id) => typeof id === "string" && availableIds.has(id))) {
        throw new ServiceError("Sélection d’agendas invalide. Actualise la liste.", 400);
      }
      const ids = [...new Set(payload.ids)];
      const { error: saveError } = await table().update({ selected_calendar_ids: ids, updated_at: new Date().toISOString() }).eq("user_id", userId);
      if (saveError) throw new ServiceError("Impossible d’enregistrer les agendas sélectionnés.");
      return response({ selectedCalendarIds: ids }, 200, origin);
    }
    const start = Date.parse(payload.timeMin);
    const end = Date.parse(payload.timeMax);
    if (typeof payload.timeMin !== "string" || typeof payload.timeMax !== "string" ||
        !Number.isFinite(start) || !Number.isFinite(end) || end <= start || end - start > 28 * 60 * 60 * 1000) {
      throw new ServiceError("Période demandée invalide.", 400);
    }
    const selectedCalendarIds = connection.selected_calendar_ids === null
      ? calendars.map((calendar) => calendar.id)
      : connection.selected_calendar_ids.filter((id) => availableIds.has(id));
    const events = await fetchEvents(tokens.access_token, selectedCalendarIds, payload.timeMin, payload.timeMax);
    return response({ calendars, selectedCalendarIds, events }, 200, origin);
  } catch (error) {
    if (error instanceof ServiceError) return response({ error: error.message, code: error.code }, error.status, origin);
    console.error("Google Calendar request failed.", error instanceof Error ? error.name : "Unknown error");
    return response({ error: "Google Calendar est temporairement indisponible." }, 502, origin);
  }
}
