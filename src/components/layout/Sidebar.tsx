import {
  Archive,
  CalendarDays,
  Flower2,
  Grid3X3,
  House,
  Settings,
  Sparkles,
} from "lucide-react";
import {
  Sidebar as ShadcnSidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";

type Page = "home" | "archive" | "victories" | "bilan" | "pixels";

interface SidebarProps {
  active: Page;
  onNavigate: (page: Page) => void;
  onOpenProfile: () => void;
}

const navigationItems = [
  { page: "home", label: "Mon board", icon: House },
  { page: "pixels", label: "Year in pixels", icon: Grid3X3 },
  { page: "victories", label: "Victoires", icon: Sparkles },
  { page: "archive", label: "Archives", icon: Archive },
  { page: "bilan", label: "Bilan", icon: CalendarDays },
] satisfies { page: Page; label: string; icon: typeof House }[];

export function Sidebar({ active, onNavigate, onOpenProfile }: SidebarProps) {
  const { isMobile, setOpenMobile } = useSidebar();

  function navigate(page: Page) {
    onNavigate(page);
    if (isMobile) setOpenMobile(false);
  }

  return (
    <ShadcnSidebar collapsible="icon" className="app-sidebar">
      <SidebarHeader className="app-sidebar-header">
        <a
          className="app-sidebar-brand"
          href="#"
          onClick={(event) => {
            event.preventDefault();
            navigate("home");
          }}
        >
          <span className="app-sidebar-brand-mark">
            <Flower2 size={26} strokeWidth={1.6} />
          </span>
          <span className="app-sidebar-brand-name">
            vision<span className="brand-dot">.</span>
          </span>
        </a>
        <SidebarTrigger
          className="app-sidebar-trigger"
          aria-label="Réduire ou développer la barre latérale"
          title="Réduire ou développer la barre latérale"
        />
      </SidebarHeader>

      <SidebarContent className="app-sidebar-content">
        <SidebarGroup className="app-sidebar-group">
          <SidebarGroupContent>
            <SidebarMenu>
              {navigationItems.map(({ page, label, icon: Icon }) => (
                <SidebarMenuItem key={page}>
                  <SidebarMenuButton
                    isActive={active === page}
                    tooltip={label}
                    onClick={() => navigate(page)}
                  >
                    <Icon />
                    <span>{label}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="app-sidebar-footer">
        <div className="app-sidebar-note">
          <span aria-hidden="true">✿</span>
          <p>Les petits pas font les grands changements.</p>
        </div>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              tooltip="Profil et paramètres"
              onClick={onOpenProfile}
            >
              <Settings />
              <span>Profil et paramètres</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
        <div className="app-sidebar-bottom">MADE FOR YOUR DREAMS</div>
      </SidebarFooter>
      <SidebarRail />
    </ShadcnSidebar>
  );
}
