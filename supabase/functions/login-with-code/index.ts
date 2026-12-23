import { createClient } from "npm:@supabase/supabase-js@2.109.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function jsonResponse(
  body: Record<string, unknown>,
  status = 200,
  extraHeaders: Record<string, string> = {},
) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      ...extraHeaders,
      "Content-Type": "application/json",
    },
  });
}

async function hashCode(code: string) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(code),
  );
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

function getClientIp(request: Request) {
  const connectingIp = request.headers.get("cf-connecting-ip")?.trim();
  if (connectingIp) return connectingIp;

  return request.headers.get("x-forwarded-for")?.split(",").pop()?.trim() || null;
}

async function hashClientIp(ip: string, secret: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const digest = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(ip),
  );
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

function getSessionId(accessToken: string) {
  const payload = accessToken.split(".")[1];
  if (!payload) return null;

  try {
    const base64 = payload.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
    const claims: unknown = JSON.parse(atob(padded));
    if (
      typeof claims === "object" &&
      claims !== null &&
      "session_id" in claims &&
      typeof claims.session_id === "string" &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        claims.session_id,
      )
    ) {
      return claims.session_id;
    }
  } catch {
    return null;
  }
  return null;
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (request.method !== "POST") {
    return jsonResponse({ error: "Method not allowed." }, 405);
  }

  let code: string;
  try {
    const body: unknown = await request.json();
    if (
      typeof body !== "object" ||
      body === null ||
      !("code" in body) ||
      typeof body.code !== "string"
    ) {
      return jsonResponse({ error: "Invalid code." }, 400);
    }
    code = body.code;
  } catch {
    return jsonResponse({ error: "Invalid request." }, 400);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    console.error("Login function is missing Supabase environment variables.");
    return jsonResponse({ error: "Login is temporarily unavailable." }, 500);
  }

  try {
    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const clientIp = getClientIp(request);
    if (!clientIp) {
      console.error("Could not determine the login request IP.");
      return jsonResponse({ error: "Login is temporarily unavailable." }, 503);
    }

    const clientHash = await hashClientIp(clientIp, serviceRoleKey);
    const { data: canAttemptLogin, error: rateLimitError } = await adminClient
      .rpc("consume_code_login_attempt", { p_client_hash: clientHash });
    if (rateLimitError) {
      console.error("Could not check the login rate limit.");
      return jsonResponse({ error: "Login is temporarily unavailable." }, 500);
    }
    if (canAttemptLogin !== true) {
      return jsonResponse(
        { error: "Too many attempts. Try again in 15 minutes." },
        429,
        { "Retry-After": "900" },
      );
    }

    if (!/^[A-Za-z0-9_-]{20,128}$/.test(code)) {
      return jsonResponse({ error: "Invalid code." }, 401);
    }

    const { data: credential, error: credentialError } = await adminClient
      .from("login_codes")
      .select("user_id")
      .eq("code_hash", await hashCode(code))
      .maybeSingle();

    if (credentialError) {
      console.error("Could not check a login code.");
      return jsonResponse({ error: "Login is temporarily unavailable." }, 500);
    }
    if (!credential) {
      return jsonResponse({ error: "Invalid code." }, 401);
    }

    const { data: userResult, error: userError } =
      await adminClient.auth.admin.getUserById(credential.user_id);
    if (userError || !userResult.user?.email) {
      console.error("The account associated with a login code is unavailable.");
      return jsonResponse({ error: "Login is temporarily unavailable." }, 500);
    }

    const { data: generatedLink, error: linkError } =
      await adminClient.auth.admin.generateLink({
        type: "magiclink",
        email: userResult.user.email,
      });
    if (linkError || !generatedLink.properties.hashed_token) {
      console.error("Could not create an internal auth token.");
      return jsonResponse({ error: "Login is temporarily unavailable." }, 500);
    }

    const authClient = createClient(supabaseUrl, anonKey, {
      auth: {
        autoRefreshToken: false,
        detectSessionInUrl: false,
        persistSession: false,
      },
    });
    const { data: authResult, error: authError } =
      await authClient.auth.verifyOtp({
        token_hash: generatedLink.properties.hashed_token,
        type: "magiclink",
      });
    if (authError || !authResult.session) {
      console.error("Could not establish an authenticated session.");
      return jsonResponse({ error: "Login is temporarily unavailable." }, 500);
    }

    const sessionId = getSessionId(authResult.session.access_token);
    if (!sessionId || authResult.session.user.id !== credential.user_id) {
      console.error("The generated session did not match its login code.");
      return jsonResponse({ error: "Login is temporarily unavailable." }, 500);
    }

    const { error: sessionRecordError } = await adminClient
      .from("code_login_sessions")
      .insert({
        session_id: sessionId,
        user_id: credential.user_id,
        expires_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      });
    if (sessionRecordError) {
      console.error("Could not authorize the generated session.");
      return jsonResponse({ error: "Login is temporarily unavailable." }, 500);
    }

    const { error: rateLimitResetError } = await adminClient
      .rpc("clear_code_login_attempts", { p_client_hash: clientHash });
    if (rateLimitResetError) {
      console.error("Could not clear successful login attempts.");
    }

    const { error: cleanupError } = await adminClient
      .from("code_login_sessions")
      .delete()
      .lt("expires_at", new Date().toISOString());
    if (cleanupError) {
      console.error("Could not clean expired code login sessions.");
    }

    return jsonResponse(
      {
        access_token: authResult.session.access_token,
        refresh_token: authResult.session.refresh_token,
      },
      200,
    );
  } catch {
    console.error("Unexpected error while signing in with a code.");
    return jsonResponse({ error: "Login is temporarily unavailable." }, 500);
  }
});
