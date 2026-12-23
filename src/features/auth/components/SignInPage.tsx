import { useState, type FormEvent } from "react";
import { KeyRound } from "lucide-react";
import { supabase } from "../../../lib/supabase";

interface SignInPageProps {
  initialError?: string | null;
}

interface LoginCodeResponse {
  access_token: string;
  refresh_token: string;
}

function getSignInErrorMessage(detail?: string) {
  const message =
    "Code invalide, trop de tentatives ou connexion momentanément indisponible. Réessaie plus tard.";
  return import.meta.env.DEV && detail
    ? `${message} Détail : ${detail}`
    : message;
}

export function SignInPage({ initialError = null }: SignInPageProps) {
  const client = supabase;
  const [code, setCode] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState(initialError);
  const [isSigningIn, setIsSigningIn] = useState(false);

  if (!client) {
    return (
      <main className="auth-page">
        <section className="auth-card" aria-labelledby="auth-title">
          <span className="auth-mark" aria-hidden="true">✿</span>
          <p className="section-kicker">VISION BOARD</p>
          <h1 id="auth-title">Configuration Supabase requise</h1>
          <p className="auth-description">
            Renseigne VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY dans ton
            fichier .env.dev ou .env.prod selon le mode utilisé, puis
            redémarre l’application.
          </p>
          <p className="auth-description">
            Applique les migrations et déploie la fonction login-with-code.
            Consulte supabase/README.md pour les étapes.
          </p>
        </section>
      </main>
    );
  }
  const authenticatedClient = client;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const enteredCode = code;
    if (!/^[A-Za-z0-9_-]{20,128}$/.test(enteredCode)) {
      setError(
        "Saisis une phrase d’au moins 20 caractères, sans espaces ni caractères spéciaux autres que _ et -.",
      );
      return;
    }

    setError(null);
    setMessage(null);
    setIsSigningIn(true);
    try {
      const { data, error: loginError } =
        await authenticatedClient.functions.invoke<LoginCodeResponse>(
          "login-with-code",
          {
            body: { code: enteredCode },
          },
        );
      if (loginError || !data?.access_token || !data.refresh_token) {
        setError(getSignInErrorMessage(loginError?.message));
        return;
      }

      const { error: sessionError } = await authenticatedClient.auth.setSession({
        access_token: data.access_token,
        refresh_token: data.refresh_token,
      });
      if (sessionError) {
        setError(getSignInErrorMessage(sessionError.message));
        return;
      }

      setMessage("Connexion réussie.");
    } catch (loginError: unknown) {
      setError(
        getSignInErrorMessage(
          loginError instanceof Error ? loginError.message : undefined,
        ),
      );
    } finally {
      setIsSigningIn(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="auth-title">
        <span className="auth-mark" aria-hidden="true">✿</span>
        <p className="section-kicker">VISION BOARD</p>
        <h1 id="auth-title">Retrouve ton espace</h1>
        <p className="auth-description">
          Saisis le code ou la phrase secrète qui t’a été transmis pour ouvrir ton espace.
        </p>
        <form className="auth-form" onSubmit={handleSubmit}>
          <label htmlFor="auth-code">Code ou phrase secrète</label>
          <input
            id="auth-code"
            autoComplete="current-password"
            autoCapitalize="none"
            spellCheck={false}
            type="password"
            value={code}
            onChange={(event) => setCode(event.target.value)}
            placeholder="Au moins 20 caractères, sans espaces"
            minLength={20}
            maxLength={128}
            pattern="[A-Za-z0-9_-]{20,128}"
            required
          />
          <button type="submit" disabled={isSigningIn}>
            <KeyRound size={17} />
            {isSigningIn ? "Connexion…" : "Se connecter"}
          </button>
        </form>
        {message && <p className="auth-message" role="status">{message}</p>}
        {error && <p className="storage-error" role="alert">{error}</p>}
      </section>
    </main>
  );
}
