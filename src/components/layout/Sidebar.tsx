import {
  Archive,
  CalendarDays,
  Compass,
  Flower2,
  House,
  Sparkles,
  Settings,
} from "lucide-react";

interface SidebarProps {
  active: "home" | "archive" | "victories" | "bilan" | "year";
  onNavigate: (
    page: "home" | "archive" | "victories" | "bilan" | "year",
  ) => void;
}

export function Sidebar({ active, onNavigate }: SidebarProps) {
  return (
    <aside className="sidebar">
      <a
        className="brand"
        href="#"
        onClick={(event) => {
          event.preventDefault();
          onNavigate("home");
        }}
      >
        <span className="brand-mark">
          <Flower2 size={26} strokeWidth={1.6} />
        </span>
        <span>
          vision<span className="brand-dot">.</span>
        </span>
      </a>
      <nav className="side-nav" aria-label="Navigation principale">
        <button
          className={`nav-item ${active === "home" ? "is-active" : ""}`}
          onClick={() => onNavigate("home")}
          aria-label="Mon board"
        >
          <House size={18} /> <span>Mon board</span>
        </button>
        <button
          className={`nav-item ${active === "year" ? "is-active" : ""}`}
          onClick={() => onNavigate("year")}
          aria-label="Mon année"
        >
          <Compass size={18} /> <span>Mon année</span>
        </button>
        <button
          className={`nav-item ${active === "archive" ? "is-active" : ""}`}
          onClick={() => onNavigate("archive")}
          aria-label="Archives"
        >
          <Archive size={18} /> <span>Archives</span>
        </button>
        <button
          className={`nav-item ${active === "victories" ? "is-active" : ""}`}
          onClick={() => onNavigate("victories")}
          aria-label="Victoires"
        >
          <Sparkles size={18} /> <span>Victoires</span>
        </button>
        <button
          className={`nav-item ${active === "bilan" ? "is-active" : ""}`}
          onClick={() => onNavigate("bilan")}
          aria-label="Bilan"
        >
          <CalendarDays size={18} /> <span>Bilan</span>
        </button>
        <button
          className="nav-item nav-item--muted"
          type="button"
          title="À venir"
        >
          <Settings size={18} /> <span>Paramètres</span>
        </button>
      </nav>
      <div className="sidebar-note">
        <span>✿</span>
        <p>Les petits pas font les grands changements.</p>
      </div>
      <div className="sidebar-bottom">MADE FOR YOUR DREAMS</div>
    </aside>
  );
}
