import { useEffect, useState } from "react";
import { supabase } from "../../../lib/supabase";

export interface UserProfile {
  userId: string;
  username: string;
  avatarPath: string | null;
  avatarUrl: string | null;
}

interface ProfileRow {
  user_id: string;
  username: string;
  avatar_path: string | null;
}

const getAvatarUrl = async (path: string | null) => {
  if (!path || !supabase) return null;
  const { data, error } = await supabase.storage
    .from("avatars")
    .createSignedUrl(path, 60 * 60 * 24);
  if (error) throw error;
  return data.signedUrl;
};

export function useProfile(userId: string, email: string) {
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
        .select("user_id, username, avatar_path")
        .eq("user_id", userId)
        .maybeSingle();
      if (loadError) throw loadError;

      let row = data as ProfileRow | null;
      if (!row) {
        const { data: created, error: createError } = await authenticatedClient
          .from("profiles")
          .insert({
            user_id: userId,
            username: email.split("@")[0] || "Nouveau membre",
          })
          .select("user_id, username, avatar_path")
          .single();
        if (createError) throw createError;
        row = created as ProfileRow;
      }

      const avatarUrl = await getAvatarUrl(row.avatar_path);
      if (active) {
        setProfile({
          userId: row.user_id,
          username: row.username,
          avatarPath: row.avatar_path,
          avatarUrl,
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
  }, [email, userId]);

  async function saveUsername(username: string) {
    const trimmedUsername = username.trim();
    if (!trimmedUsername) return "Choisis un nom avant d’enregistrer.";
    if (trimmedUsername.length > 60) {
      return "Le nom ne peut pas dépasser 60 caractères.";
    }
    if (!supabase) return "Supabase n’est pas configuré.";

    const { data, error: updateError } = await supabase
      .from("profiles")
      .update({ username: trimmedUsername, updated_at: new Date().toISOString() })
      .eq("user_id", userId)
      .select("user_id, username, avatar_path")
      .single();
    if (updateError) {
      setError(updateError.message);
      return updateError.message;
    }

    const row = data as ProfileRow;
    setProfile((current) =>
      current
        ? { ...current, username: row.username }
        : {
            userId: row.user_id,
            username: row.username,
            avatarPath: row.avatar_path,
            avatarUrl: null,
          },
    );
    setError(null);
    return null;
  }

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
      const row = data as ProfileRow;
      setProfile({
        userId: row.user_id,
        username: row.username,
        avatarPath: row.avatar_path,
        avatarUrl,
      });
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

  return { profile, isLoading, error, saveUsername, uploadAvatar };
}
