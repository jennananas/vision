import { useEffect, useState, type FormEvent } from "react";
import { Camera, LogOut, Save } from "lucide-react";
import type { UserProfile } from "../hooks/useProfile";

interface ProfileSettingsProps {
  profile: UserProfile;
  error: string | null;
  onUploadAvatar: (file: File) => Promise<string | null>;
  onUpdateUsername: (username: string) => Promise<string | null>;
  onSignOut: () => void;
}

export function ProfileSettings({
  profile,
  error,
  onUploadAvatar,
  onUpdateUsername,
  onSignOut,
}: ProfileSettingsProps) {
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [username, setUsername] = useState(profile.username);

  useEffect(() => {
    setUsername(profile.username);
  }, [profile.username]);

  async function handleAvatarChange(file: File | undefined) {
    if (!file) return;
    setIsSaving(true);
    setFeedback(null);
    const uploadError = await onUploadAvatar(file);
    setFeedback(uploadError ?? "Photo de profil mise à jour.");
    setIsSaving(false);
  }

  async function handleUsernameSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalizedUsername = username.trim();
    if (normalizedUsername === profile.username) return;

    setIsSaving(true);
    setFeedback(null);
    const updateError = await onUpdateUsername(normalizedUsername);
    setFeedback(updateError ?? "Nom d’utilisateur mis à jour.");
    setIsSaving(false);
  }

  return (
    <div className="profile-settings">
      <div className="profile-avatar">
        {profile.avatarUrl ? (
          <img src={profile.avatarUrl} alt={`Photo de ${profile.username}`} />
        ) : (
          <span aria-hidden="true">{profile.username.slice(0, 1).toUpperCase()}</span>
        )}
      </div>
      <label className="profile-photo-button">
        <Camera size={16} />
        {isSaving ? "Enregistrement…" : "Choisir une photo"}
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          disabled={isSaving}
          onChange={(event) => {
            void handleAvatarChange(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
      </label>
      <p className="profile-photo-hint">JPEG, PNG ou WebP · 5 Mo maximum</p>

      <form className="profile-form" onSubmit={handleUsernameSubmit}>
        <label htmlFor="profile-username">Nom d’utilisateur</label>
        <input
          id="profile-username"
          autoComplete="nickname"
          maxLength={60}
          value={username}
          onChange={(event) => setUsername(event.target.value)}
          required
        />
        <small>Entre 1 et 60 caractères. Le code reste géré par l’administrateur.</small>
        <button
          type="submit"
          disabled={
            isSaving || username.trim().length === 0 || username.trim() === profile.username
          }
        >
          <Save size={16} />
          {isSaving ? "Enregistrement…" : "Enregistrer le nom"}
        </button>
      </form>

      {(feedback || error) && (
        <p className={error ? "storage-error" : "profile-feedback"} role={error ? "alert" : "status"}>
          {error ?? feedback}
        </p>
      )}
      <button className="profile-sign-out" type="button" onClick={onSignOut}>
        <LogOut size={16} /> Se déconnecter
      </button>
    </div>
  );
}
