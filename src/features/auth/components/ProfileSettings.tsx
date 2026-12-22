import { useEffect, useState, type FormEvent } from "react";
import { Camera, LogOut, Save } from "lucide-react";
import type { UserProfile } from "../hooks/useProfile";

interface ProfileSettingsProps {
  email: string;
  profile: UserProfile;
  error: string | null;
  onSaveUsername: (username: string) => Promise<string | null>;
  onUploadAvatar: (file: File) => Promise<string | null>;
  onSignOut: () => void;
}

export function ProfileSettings({
  email,
  profile,
  error,
  onSaveUsername,
  onUploadAvatar,
  onSignOut,
}: ProfileSettingsProps) {
  const [username, setUsername] = useState(profile.username);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    setUsername(profile.username);
  }, [profile.username]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSaving(true);
    setFeedback(null);
    const saveError = await onSaveUsername(username);
    setFeedback(saveError ?? "Nom enregistré.");
    setIsSaving(false);
  }

  async function handleAvatarChange(file: File | undefined) {
    if (!file) return;
    setIsSaving(true);
    setFeedback(null);
    const uploadError = await onUploadAvatar(file);
    setFeedback(uploadError ?? "Photo de profil mise à jour.");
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
        Choisir une photo
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(event) => {
            void handleAvatarChange(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
      </label>
      <p className="profile-photo-hint">JPEG, PNG ou WebP · 5 Mo maximum</p>

      <form className="profile-form" onSubmit={handleSubmit}>
        <label htmlFor="profile-username">Nom affiché</label>
        <input
          id="profile-username"
          autoComplete="nickname"
          maxLength={60}
          value={username}
          onChange={(event) => setUsername(event.target.value)}
          required
        />
        <label htmlFor="profile-email">Adresse e-mail</label>
        <input id="profile-email" value={email} readOnly />
        <button type="submit" disabled={isSaving}>
          <Save size={16} /> Enregistrer le nom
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
