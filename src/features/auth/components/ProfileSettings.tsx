import { useEffect, useState, type FormEvent } from "react";
import { Camera, LogOut, Save } from "lucide-react";
import type { UserProfile } from "../hooks/useProfile";
import { navigationItems, type Page } from "../../../components/layout/navigation";
import { palettes, type PaletteId } from "../palettes";
import type { useGoogleCalendar } from "../../dashboard/useGoogleCalendar";

interface ProfileSettingsProps {
  profile: UserProfile;
  error: string | null;
  hiddenPages: Page[];
  isSavingPages: boolean;
  onRestorePage: (page: Page) => void;
  onUploadAvatar: (file: File) => Promise<string | null>;
  onUpdateUsername: (username: string) => Promise<string | null>;
  onUpdatePalette: (palette: PaletteId) => Promise<string | null>;
  onSignOut: () => void;
  calendar: ReturnType<typeof useGoogleCalendar>;
}

export function ProfileSettings({
  profile,
  error,
  hiddenPages,
  isSavingPages,
  onRestorePage,
  onUploadAvatar,
  onUpdateUsername,
  onUpdatePalette,
  onSignOut,
  calendar,
}: ProfileSettingsProps) {
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isSavingPalette, setIsSavingPalette] = useState(false);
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

  async function handlePaletteChange(palette: PaletteId) {
    if (palette === profile.palette) return;
    setIsSavingPalette(true);
    setFeedback(null);
    const updateError = await onUpdatePalette(palette);
    setFeedback(updateError ?? "Palette mise à jour.");
    setIsSavingPalette(false);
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
          disabled={isSaving || isSavingPalette}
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
            isSaving || isSavingPalette || username.trim().length === 0 || username.trim() === profile.username
          }
        >
          <Save size={16} />
          {isSaving ? "Enregistrement…" : "Enregistrer le nom"}
        </button>
      </form>

      <fieldset className="profile-palettes">
        <legend>Palette de couleurs</legend>
        <p>Choisis les couleurs de ton espace.</p>
        <div className="profile-palette-grid">
          {palettes.map(({ id, label, colors }) => (
            <label key={id} className="profile-palette-option">
              <input
                type="radio"
                name="app-palette"
                value={id}
                checked={profile.palette === id}
                disabled={isSaving || isSavingPalette}
                onChange={() => void handlePaletteChange(id)}
              />
              <span className="profile-palette-card">
                <span className="profile-palette-swatches" aria-hidden="true">
                  {colors.map((color) => <i key={color} style={{ backgroundColor: color }} />)}
                </span>
                <span>{label}</span>
              </span>
            </label>
          ))}
        </div>
        {isSavingPalette && <p role="status">Enregistrement de la palette…</p>}
      </fieldset>

      <section className="profile-hidden-pages">
        <h3>Google Calendar</h3>
        <p>Retrouve les événements de tes agendas en lecture seule. La connexion reste associée à ton compte Vision jusqu’à sa déconnexion ou sa révocation par Google.</p>
        {!calendar.configured ? <p>La connexion Google n’est pas encore configurée.</p> : calendar.checking ? <p role="status">Vérification de la connexion Google…</p> : calendar.connected ? <>
          <button type="button" disabled={calendar.loading} onClick={() => void calendar.disconnect()}>Déconnecter Google</button>
          <fieldset className="profile-calendar-selection" disabled={calendar.loading}>
            <legend>Agendas affichés</legend>
            <p>Seuls les agendas cochés sont affichés dans Vision.</p>
            {calendar.calendars.map((item) => <label key={item.id}>
              <input type="checkbox" checked={calendar.selectedCalendarIds.includes(item.id)} onChange={(event) => {
                const ids = event.currentTarget.checked
                  ? [...calendar.selectedCalendarIds, item.id]
                  : calendar.selectedCalendarIds.filter((id) => id !== item.id);
                void calendar.selectCalendars(ids);
              }} />
              <span>{item.name}</span>
            </label>)}
            {!calendar.loading && !calendar.calendars.length && <p>Aucun agenda disponible.</p>}
          </fieldset>
        </> : <button type="button" disabled={calendar.loading || !calendar.ready} onClick={calendar.connect}>Connecter Google Calendar</button>}
        {calendar.checking === false && !calendar.connected && calendar.error && <button type="button" disabled={calendar.loading} onClick={calendar.refresh}>Réessayer la connexion</button>}
        {calendar.error && <p className="storage-error" role="alert">{calendar.error}</p>}
      </section>

      <section className="profile-hidden-pages" aria-labelledby="hidden-pages-title">
        <h3 id="hidden-pages-title">Modules masqués</h3>
        {hiddenPages.length === 0 ? (
          <p>Aucun module masqué.</p>
        ) : (
          <ul>
            {navigationItems.filter(({ page }) => hiddenPages.includes(page)).map(({ page, label }) => (
              <li key={page}>
                <span>{label}</span>
                <button type="button" disabled={isSavingPages} onClick={() => onRestorePage(page)}>
                  Réactiver
                </button>
              </li>
            ))}
          </ul>
        )}
        {isSavingPages && <p role="status">Enregistrement des modules…</p>}
      </section>

      {(feedback || error) && (
        <p className={error ? "storage-error" : "profile-feedback"} role={error ? "alert" : "status"}>
          {error ?? feedback}
        </p>
      )}
      <button className="profile-sign-out" type="button" disabled={isSavingPages || isSaving || isSavingPalette} onClick={onSignOut}>
        <LogOut size={16} /> Se déconnecter
      </button>
    </div>
  );
}
