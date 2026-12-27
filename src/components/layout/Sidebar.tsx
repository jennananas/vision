import { EyeOff, Flower2, GripVertical, Settings } from "lucide-react";
import { useState, type PointerEvent } from "react";
import { SwipeToHide } from "./SwipeToHide";
import { ContextMenu } from "radix-ui";
import { availablePage, DEFAULT_PAGE, moveNavigationPage, navigationItems, type Page } from "./navigation";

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
  const [dropTarget, setDropTarget] = useState<{ page: Page; placement: "before" | "after" } | null>(null);
  const orderedItems = navigationOrder
    .map((page) => navigationItems.find((item) => item.page === page))
    .filter((item): item is (typeof navigationItems)[number] => Boolean(item))
    .filter(({ page }) => !hiddenPages.includes(page));

  function navigate(page: Page) {
    onNavigate(page);
    if (isMobile) setOpenMobile(false);
  }

  function resetDrag() {
  setDraggedPage(null);
  setDropTarget(null);
}


function findDropTarget(x: number, y: number) {
  const item = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-page]");
  if (!item) return null;
  const page = item.dataset.page as Page;
  if (page === draggedPage) return null;
  const rect = item.getBoundingClientRect();
  const placement: "before" | "after" = y < rect.top + rect.height / 2 ? "before" : "after";
  return { page, placement };
}

function startTouchDrag(event: PointerEvent<HTMLButtonElement>, page: Page) {
  if (isSaving) return;
  event.stopPropagation();
  event.currentTarget.setPointerCapture(event.pointerId);
  setDraggedPage(page);
}

function moveTouchDrag(event: PointerEvent<HTMLButtonElement>) {
  if (!draggedPage) return;
  setDropTarget(findDropTarget(event.clientX, event.clientY));
}

function endTouchDrag(event: PointerEvent<HTMLButtonElement>) {
  const target = findDropTarget(event.clientX, event.clientY);
  if (draggedPage && target && !isSaving) {
    onReorder(moveNavigationPage(navigationOrder, draggedPage, target.page, target.placement));
  }
  resetDrag();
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
            <SidebarMenu onDragLeave={(event) => {
              if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setDropTarget(null);
            }}>
              {orderedItems.map(({ page, label, icon: Icon }) => (
                <SidebarMenuItem
                  key={page}
                  data-page={page}
                  draggable={!isSaving && !isMobile}
                  onDragStart={(event) => {
                    if (isSaving) { event.preventDefault(); return; }
                    event.dataTransfer.effectAllowed = "move";
                    event.dataTransfer.setData("text/plain", page);
                    setDraggedPage(page);
                  }}
                  onDragOver={(event) => {
                    if (!draggedPage) return;
                    if (draggedPage === page) { setDropTarget(null); return; }
                    event.preventDefault();
                    event.dataTransfer.dropEffect = "move";
                    const rect = event.currentTarget.getBoundingClientRect();
                    const placement = event.clientY < rect.top + rect.height / 2 ? "before" : "after";
                    setDropTarget((current) => current?.page === page && current.placement === placement ? current : { page, placement });
                  }}
                  onDrop={(event) => {
                    event.preventDefault();
                    if (draggedPage && draggedPage !== page && !isSaving) {
                      const rect = event.currentTarget.getBoundingClientRect();
                      const placement = event.clientY < rect.top + rect.height / 2 ? "before" : "after";
                      onReorder(moveNavigationPage(navigationOrder, draggedPage, page, placement));
                    }
                    setDraggedPage(null);
                    setDropTarget(null);
                  }}
                  onDragEnd={() => { setDraggedPage(null); setDropTarget(null); }}
                  className={`app-sidebar-menu-item${draggedPage === page ? " is-dragging" : ""}${dropTarget?.page === page ? ` drop-${dropTarget.placement}` : ""}`}
                >
                  <SwipeToHide enabled={isMobile} disabled={isSaving} onHide={() => onHide(page)}>
  <div className="flex items-center gap-1">
    {isMobile && (
  <button
    type="button"
    className="flex h-12 w-8 shrink-0 touch-none items-center justify-center text-muted-foreground disabled:opacity-50"
    aria-label={`Déplacer ${label}`}
    disabled={isSaving}
    onPointerDown={(event) => startTouchDrag(event, page)}
    onPointerMove={moveTouchDrag}
    onPointerUp={endTouchDrag}
    onPointerCancel={resetDrag}
  >
    <GripVertical size={18} />
  </button>
)}
    <ContextMenu.Root>
      <ContextMenu.Trigger asChild>
        <div className="min-w-0 flex-1">
          <SidebarMenuButton
            isActive={active === page}
            tooltip={label}
            onClick={() => navigate(page)}
            className={isMobile ? "h-12 gap-3 text-base [&>svg]:size-5" : "h-10 [&>svg]:size-4.5"}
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

    
  </div>
</SwipeToHide>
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
