const json = (body, status, origin) => new Response(JSON.stringify(body), {
  status,
  headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": origin, "Vary": "Origin" },
});

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin");
    if (!env.APP_ORIGIN || origin !== env.APP_ORIGIN) return new Response("Origine non autorisée.", { status: 403 });
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: {
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Authorization, Content-Type",
      "Vary": "Origin",
    } });
    if (request.method !== "POST") return json({ error: "Méthode non autorisée." }, 405, origin);
    if (!env.SUPABASE_URL || !env.SUPABASE_ANON_KEY || !env.GROQ_API_KEY || !env.GROQ_MODEL || !env.AI_RATE_LIMITER) {
      return json({ error: "Service non configuré." }, 503, origin);
    }
    const authorization = request.headers.get("Authorization");
    if (!authorization?.startsWith("Bearer ")) return json({ error: "Connexion requise." }, 401, origin);
    try {
      const profileResponse = await fetch(`${env.SUPABASE_URL.replace(/\/$/, "")}/rest/v1/profiles?select=user_id&limit=1`, {
        headers: { apikey: env.SUPABASE_ANON_KEY, Authorization: authorization },
      });
      if (!profileResponse.ok) return json({ error: "Session non autorisée." }, 401, origin);
      const profiles = await profileResponse.json();
      if (!Array.isArray(profiles) || profiles.length !== 1 || typeof profiles[0].user_id !== "string") {
        return json({ error: "Session non autorisée." }, 401, origin);
      }
      const limit = await env.AI_RATE_LIMITER.limit({ key: profiles[0].user_id });
      if (!limit.success) return json({ error: "Trop de demandes. Réessaie plus tard." }, 429, origin);
      const text = await request.text();
      if (text.length > 12000) return json({ error: "Demande trop longue." }, 413, origin);
      let payload;
      try { payload = JSON.parse(text); } catch { return json({ error: "Demande invalide." }, 400, origin); }
      if (typeof payload?.text !== "string" || !payload.text.trim() || payload.text.length > 4000) {
        return json({ error: "Le texte doit contenir entre 1 et 4 000 caractères." }, 400, origin);
      }
      const groqResponse = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: { Authorization: `Bearer ${env.GROQ_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model: env.GROQ_MODEL,
          messages: [
            { role: "system", content: "Organise les idées de l'utilisateur en tâches courtes et concrètes, sans en inventer. Réponds uniquement en JSON : {\"tasks\":[\"tâche\", ...]}. Au maximum 20 tâches." },
            { role: "user", content: payload.text.trim() },
          ],
          response_format: { type: "json_object" },
          max_completion_tokens: 1024,
        }),
      });
      if (!groqResponse.ok) return json({ error: "Le service IA est indisponible." }, 502, origin);
      const result = await groqResponse.json();
      let parsed;
      try { parsed = JSON.parse(result.choices?.[0]?.message?.content); } catch { return json({ error: "Réponse IA invalide." }, 502, origin); }
      if (!Array.isArray(parsed.tasks) || parsed.tasks.length < 1 || parsed.tasks.length > 20 || !parsed.tasks.every((task) => typeof task === "string" && task.trim().length > 0 && task.length <= 200)) {
        return json({ error: "Réponse IA invalide." }, 502, origin);
      }
      return json({ tasks: parsed.tasks.map((task) => task.trim()) }, 200, origin);
    } catch {
      return json({ error: "Service temporairement indisponible." }, 502, origin);
    }
  },
};
