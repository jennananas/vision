import { EyeOff, Flower2, Settings } from "lucide-react";
import { ContextMenu } from "radix-ui";
import { availablePage, DEFAULT_PAGE, navigationItems, type Page } from "./navigation";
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

interface SidebarProps {
  active: Page | null;
  hiddenPages: Page[];
  isSaving: boolean;
  onNavigate: (page: Page) => void;
  onHide: (page: Page) => void;
  onOpenProfile: () => void;
}

export function Sidebar({ active, hiddenPages, isSaving, onNavigate, onHide, onOpenProfile }: SidebarProps) {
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
            const target = availablePage(DEFAULT_PAGE, hiddenPages);
            if (target) navigate(target);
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
              {navigationItems.filter(({ page }) => !hiddenPages.includes(page)).map(({ page, label, icon: Icon }) => (
                <SidebarMenuItem key={page}>
                  <ContextMenu.Root>
                    <ContextMenu.Trigger asChild>
                      <div>
                        <SidebarMenuButton
                          isActive={active === page}
                          tooltip={label}
                          onClick={() => navigate(page)}
                        >
                          <Icon />
                          <span>{label}</span>
                        </SidebarMenuButton>
                      </div>
                    </ContextMenu.Trigger>
                    <ContextMenu.Portal>
                      <ContextMenu.Content className="sidebar-context-menu">
                        <ContextMenu.Item
                          className="sidebar-context-item"
                          disabled={isSaving}
                          onSelect={() => onHide(page)}
                        >
                          <EyeOff size={16} /> Masquer le module
                        </ContextMenu.Item>
                      </ContextMenu.Content>
                    </ContextMenu.Portal>
                  </ContextMenu.Root>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="app-sidebar-footer">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              tooltip="Profil et paramètres"
              onClick={() => {
                if (isMobile) setOpenMobile(false);
                onOpenProfile();
              }}
            >
              <Settings />
              <span>Profil et paramètres</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
        
      </SidebarFooter>
      <SidebarRail />
    </ShadcnSidebar>
  );
}
