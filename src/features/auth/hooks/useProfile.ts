import { useEffect, useState } from "react";
import { supabase } from "../../../lib/supabase";
import { isPaletteId, type PaletteId } from "../palettes";

export interface UserProfile {
  userId: string;
  username: string;
  avatarPath: string | null;
  avatarUrl: string | null;
  palette: PaletteId;
}

interface ProfileRow {
  user_id: string;
  username: string;
  avatar_path: string | null;
  palette: string;
}

const getAvatarUrl = async (path: string | null) => {
  if (!path || !supabase) return null;
  const { data, error } = await supabase.storage
    .from("avatars")
    .createSignedUrl(path, 60 * 60 * 24);
  if (error) throw error;
  return data.signedUrl;
};

export function useProfile(userId: string) {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const client = supabase;
    setIsLoading(true);
    setError(null);
    if (!client) {
      setError("Supabase n’est pas configuré.");
      setIsLoading(false);
      return () => {
        active = false;
      };
    }
    const authenticatedClient = client;

    async function loadProfile() {
      const { data, error: loadError } = await authenticatedClient
        .from("profiles")
        .select("user_id, username, avatar_path, palette")
        .eq("user_id", userId)
        .maybeSingle();
      if (loadError) throw loadError;

      if (!data) {
        throw new Error(
          "Cette session ne peut pas accéder au profil. Déconnecte-toi puis reconnecte-toi avec ton code d’accès.",
        );
      }
      const row = data as ProfileRow;
      if (!isPaletteId(row.palette)) {
        throw new Error("La palette enregistrée dans ton profil est inconnue.");
      }

      const avatarUrl = await getAvatarUrl(row.avatar_path);
      if (active) {
        setProfile({
          userId: row.user_id,
          username: row.username,
          avatarPath: row.avatar_path,
          avatarUrl,
          palette: row.palette,
        });
        setIsLoading(false);
      }
    }

    loadProfile().catch((loadError: unknown) => {
      if (!active) return;
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Impossible de charger le profil.",
      );
      setIsLoading(false);
    });

    return () => {
      active = false;
    };
  }, [userId]);

  async function uploadAvatar(file: File) {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      return "Choisis une image JPEG, PNG ou WebP.";
    }
    if (file.size > 5 * 1024 * 1024) {
      return "L’image doit faire 5 Mo maximum.";
    }
    if (!supabase) return "Supabase n’est pas configuré.";

    const path = `${userId}/avatar`;
    const { error: uploadError } = await supabase.storage
      .from("avatars")
      .upload(path, file, {
        cacheControl: "3600",
        contentType: file.type,
        upsert: true,
      });
    if (uploadError) {
      setError(uploadError.message);
      return uploadError.message;
    }

    const { data, error: updateError } = await supabase
      .from("profiles")
      .update({ avatar_path: path, updated_at: new Date().toISOString() })
      .eq("user_id", userId)
      .select("user_id, username, avatar_path")
      .single();
    if (updateError) {
      setError(updateError.message);
      return updateError.message;
    }

    try {
      const avatarUrl = await getAvatarUrl(path);
      const row = data as Pick<ProfileRow, "username" | "avatar_path">;
      setProfile((current) => current ? {
        ...current,
        username: row.username,
        avatarPath: row.avatar_path,
        avatarUrl,
      } : current);
      setError(null);
      return null;
    } catch (avatarError) {
      const message =
        avatarError instanceof Error
          ? avatarError.message
          : "Impossible de charger la photo de profil.";
      setError(message);
      return message;
    }
  }

  async function updateUsername(username: string) {
    const normalizedUsername = username.trim();
    const usernameLength = Array.from(normalizedUsername).length;
    if (usernameLength < 1 || usernameLength > 60) {
      return "Le nom d’utilisateur doit contenir entre 1 et 60 caractères.";
    }
    if (!supabase) return "Supabase n’est pas configuré.";

    const { data, error: updateError } = await supabase
      .from("profiles")
      .update({
        username: normalizedUsername,
        updated_at: new Date().toISOString(),
      })
      .eq("user_id", userId)
      .select("user_id, username, avatar_path")
      .single();
    if (updateError) {
      setError(updateError.message);
      return updateError.message;
    }

    const row = data as Pick<ProfileRow, "username">;
    setProfile((current) =>
      current
        ? {
            ...current,
            username: row.username,
          }
        : current,
    );
    setError(null);
    return null;
  }

  async function updatePalette(palette: PaletteId) {
    if (!supabase) return "Supabase n’est pas configuré.";
    try {
      const { error: updateError } = await supabase
        .from("profiles")
        .update({ palette, updated_at: new Date().toISOString() })
        .eq("user_id", userId)
        .select("palette")
        .single();
      if (updateError) {
        setError(updateError.message);
        return updateError.message;
      }
      setProfile((current) => current ? { ...current, palette } : current);
      setError(null);
      return null;
    } catch (updateError: unknown) {
      const message = updateError instanceof Error
        ? updateError.message
        : "Impossible d’enregistrer la palette.";
      setError(message);
      return message;
    }
  }

  return { profile, isLoading, error, uploadAvatar, updateUsername, updatePalette };
}
