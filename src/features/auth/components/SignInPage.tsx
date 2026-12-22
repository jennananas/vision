import { useState, type FormEvent } from "react";
import { Mail } from "lucide-react";
import { supabase } from "../../../lib/supabase";

interface SignInPageProps {
  initialError?: string | null;
}

export function SignInPage({ initialError = null }: SignInPageProps) {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState(initialError);
  const [isSending, setIsSending] = useState(false);

  if (!supabase) {
    return (
      <main className="auth-page">
        <section className="auth-card" aria-labelledby="auth-title">
          <span className="auth-mark" aria-hidden="true">✿</span>
          <p className="section-kicker">VISION BOARD</p>
          <h1 id="auth-title">Configuration Supabase requise</h1>
          <p className="auth-description">
            Renseigne VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY dans ton
            fichier .env.local, puis redémarre l’application.
          </p>
          <p className="auth-description">
            Le projet doit aussi avoir la migration SQL appliquée et le lien
            magique activé. Consulte supabase/README.md pour les étapes.
          </p>
        </section>
      </main>
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !supabase) return;

    setError(null);
    setMessage(null);
    setIsSending(true);
    try {
      const { error: signInError } = await supabase.auth.signInWithOtp({
        email: normalizedEmail,
        options: {
          emailRedirectTo: window.location.origin,
          shouldCreateUser: true,
        },
      });
      if (signInError) {
        setError(
          "Connexion impossible. Vérifie que cette adresse est autorisée et que le lien magique est configuré.",
        );
        return;
      }

      setMessage("Si cette adresse est autorisée, tu recevras un lien de connexion.");
    } catch (signInError: unknown) {
      setError(
        signInError instanceof Error
          ? signInError.message
          : "Impossible d’envoyer le lien de connexion.",
      );
    } finally {
      setIsSending(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="auth-title">
        <span className="auth-mark" aria-hidden="true">✿</span>
        <p className="section-kicker">VISION BOARD</p>
        <h1 id="auth-title">Retrouve ton espace</h1>
        <p className="auth-description">
          Reçois un lien de connexion par e-mail. Seules les adresses autorisées
          peuvent accéder à l’application.
        </p>
        <form className="auth-form" onSubmit={handleSubmit}>
          <label htmlFor="auth-email">Adresse e-mail</label>
          <input
            id="auth-email"
            autoComplete="email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="toi@exemple.com"
            required
          />
          <button type="submit" disabled={isSending}>
            <Mail size={17} />
            {isSending ? "Envoi en cours…" : "Recevoir mon lien"}
          </button>
        </form>
        {message && <p className="auth-message" role="status">{message}</p>}
        {error && <p className="storage-error" role="alert">{error}</p>}
      </section>
    </main>
  );
}
