import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "../../../lib/supabase";

const SESSION_STARTED_AT_KEY = "vision-auth-session-started-at";
const SESSION_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

export function useAuthSession() {
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const client = supabase;
    if (!client) {
      setIsLoading(false);
      return;
    }
    const authClient = client;

    let active = true;
    let expiryLogoutScheduled = false;

    function syncSession(nextSession: Session | null, isNewLogin = false) {
      if (!nextSession) {
        try {
          localStorage.removeItem(SESSION_STARTED_AT_KEY);
        } catch (storageError: unknown) {
          setError(
            storageError instanceof Error
              ? storageError.message
              : "Impossible de nettoyer la session locale.",
          );
        }
        setSession(null);
        setIsLoading(false);
        if (!expiryLogoutScheduled) setError(null);
        return;
      }

      try {
        const now = Date.now();
        const stored = localStorage.getItem(SESSION_STARTED_AT_KEY);
        const [storedUserId, storedTimestamp] = stored?.split(":") ?? [];
        const startedAt = Number(storedTimestamp);

        if (
          isNewLogin ||
          storedUserId !== nextSession.user.id ||
          !Number.isFinite(startedAt) ||
          startedAt <= 0 ||
          startedAt > now
        ) {
          localStorage.setItem(
            SESSION_STARTED_AT_KEY,
            `${nextSession.user.id}:${now}`,
          );
          expiryLogoutScheduled = false;
          setError(null);
          setSession(nextSession);
        } else if (now - startedAt >= SESSION_MAX_AGE_MS) {
          setSession(null);
          setError("Ta connexion a expiré après 30 jours. Reconnecte-toi.");
          setIsLoading(false);
          if (!expiryLogoutScheduled) {
            expiryLogoutScheduled = true;
            window.setTimeout(() => {
              void authClient.auth
                .signOut({ scope: "local" })
                .then(({ error: signOutError }) => {
                  if (signOutError && active) setError(signOutError.message);
                })
                .catch((signOutError: unknown) => {
                  if (!active) return;
                  setError(
                    signOutError instanceof Error
                      ? signOutError.message
                      : "Impossible de terminer la session expirée.",
                  );
                });
            }, 0);
          }
        } else {
          setSession(nextSession);
        }
      } catch (storageError: unknown) {
        setSession(nextSession);
        setError(
          storageError instanceof Error
            ? `La durée de la session ne peut pas être vérifiée : ${storageError.message}`
            : "La durée de la session ne peut pas être vérifiée.",
        );
      }
      setIsLoading(false);
    }

    authClient.auth
      .getSession()
      .then(({ data, error: sessionError }) => {
        if (!active) return;
        syncSession(data.session);
        if (sessionError) setError(sessionError.message);
      })
      .catch((sessionError: unknown) => {
        if (!active) return;
        setError(
          sessionError instanceof Error
            ? sessionError.message
            : "Impossible de vérifier la session.",
        );
        setIsLoading(false);
      });

    const {
      data: { subscription },
    } = authClient.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return;
      syncSession(nextSession, _event === "SIGNED_IN");
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  async function signOut() {
    if (!supabase) return;
    const { error: signOutError } = await supabase.auth.signOut();
    if (signOutError) setError(signOutError.message);
  }

  return { session, isLoading, error, signOut };
}
