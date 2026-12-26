import { EyeOff, Flower2, Settings } from "lucide-react";
import { ContextMenu } from "radix-ui";
import { availablePage, DEFAULT_PAGE, navigationItems, type Page } from "./navigation";
import { useState } from "react";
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
  navigationOrder: Page[];
  onReorder: (next: Page[]) => void;
}

export function Sidebar({ active, hiddenPages, isSaving, onNavigate, onHide, onOpenProfile, navigationOrder, onReorder }: SidebarProps) {
  const { isMobile, setOpenMobile } = useSidebar();
  const [draggedPage, setDraggedPage] = useState<Page | null>(null);
  const orderedItems = navigationOrder
    .map((page) => navigationItems.find((item) => item.page === page))
    .filter((item): item is (typeof navigationItems)[number] => Boolean(item))
    .filter(({ page }) => !hiddenPages.includes(page));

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
              {orderedItems.map(({ page, label, icon: Icon }) => (
                <SidebarMenuItem
                  key={page}
                  draggable
                  onDragStart={() => setDraggedPage(page)}
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={(event) => {
                    event.preventDefault();
                    if (!draggedPage || draggedPage === page) return;
                    const next = [...navigationOrder];
                    const from = next.indexOf(draggedPage);
                    const to = next.indexOf(page);
                    if (from < 0 || to < 0) return;
                    next.splice(from, 1);
                    next.splice(to, 0, draggedPage);
                    onReorder(next);
                    setDraggedPage(null);
                  }}
                  onDragEnd={() => setDraggedPage(null)}
                  className="app-sidebar-menu-item"
                >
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
