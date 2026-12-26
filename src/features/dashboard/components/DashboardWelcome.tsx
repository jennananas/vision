interface DashboardWelcomeProps {
  username: string;
  avatar: string | null;
}

export function DashboardWelcome({ username, avatar }: DashboardWelcomeProps) {
  return (
    <div className="dashboard-greeting">
      <div className="welcome-copy">
        <div className="welcome-heading">
          <h1>Bonjour, {username}</h1>
          <div className="welcome-stamp">
            {avatar ? <img src={avatar} alt={`Photo de profil de ${username}`} /> : <span aria-hidden="true">{username.slice(0, 1).toUpperCase()}</span>}
          </div>
        </div>
      </div>
    </div>
  );
}
