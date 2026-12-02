import React, { useState } from "react";
import { useLocation } from "react-router";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { Button } from "../Button";
import { Badge } from "../Badge";
import { Tooltip } from "../Tooltip";
import type { TabItem } from "../Tabs";
import "./Sidebar.css";

export interface SidebarProps {
  /**
   * Brand or section title shown in the sidebar header when expanded.
   */
  title?: React.ReactNode;
  /**
   * Optional brand icon displayed in the sidebar header.
   */
  headerIcon?: React.ReactNode;
  /**
   * Optional content rendered directly below the header (e.g. Workspace Switcher).
   */
  subHeader?: React.ReactNode;
  /**
   * Primary navigation items rendered in the main menu list.
   */
  items: TabItem[];
  /**
   * Navigation items anchored to the bottom section (e.g., Account).
   */
  bottomItems?: TabItem[];
  /**
   * Additional utility actions rendered at the bottom of the sidebar.
   */
  footerActions?: React.ReactNode;
  /**
   * Controlled collapsed state of the sidebar.
   */
  collapsed?: boolean;
  /**
   * Callback invoked when the user toggles the collapsed state.
   */
  onCollapsedChange?: (collapsed: boolean) => void;
  /**
   * Optional explicit active item ID override.
   */
  activeId?: string;
  /**
   * Callback invoked when a navigation item is selected.
   */
  onSelect?: (id: string) => void;
  /**
   * Optional navigate function for routing to item URLs.
   */
  navigate?: (to: string) => void;
  /**
   * Optional custom CSS class name.
   */
  className?: string;
  /**
   * Accessible label for the navigation landmark.
   */
  "aria-label"?: string;
}

/**
 * Reusable collapsible left Sidebar component with a dedicated header,
 * primary navigation items list, and a bottom section for secondary links/actions.
 */
export const Sidebar: React.FC<SidebarProps> = ({
  title,
  headerIcon,
  subHeader,
  items,
  bottomItems = [],
  footerActions,
  collapsed: controlledCollapsed,
  onCollapsedChange,
  activeId,
  onSelect,
  navigate,
  className = "",
  "aria-label": ariaLabel = "Sidebar navigation",
}) => {
  const [internalCollapsed, setInternalCollapsed] = useState(false);
  const isCollapsed =
    controlledCollapsed !== undefined ? controlledCollapsed : internalCollapsed;

  const location = useLocation();

  // Toggle between collapsed (icon-only) and expanded states
  const handleToggleCollapse = () => {
    const next = !isCollapsed;
    if (controlledCollapsed === undefined) {
      setInternalCollapsed(next);
    }
    onCollapsedChange?.(next);
  };

  // Render an individual navigation item using the shared Button component
  const renderNavItem = (item: TabItem) => {
    const isActive =
      activeId !== undefined
        ? activeId === item.id
        : item.pathMatcher?.(location.pathname) || false;

    const rawCount = item.count?.();
    const badgeContent =
      item.badge !== undefined
        ? item.badge
        : rawCount !== null && rawCount !== undefined
          ? rawCount
          : undefined;

    const badgeNode =
      !isCollapsed && badgeContent !== undefined ? (
        React.isValidElement(badgeContent) ? (
          badgeContent
        ) : (
          <Badge
            variant={isActive ? "primary" : "default"}
            size="sm"
            className="ui-sidebar-badge"
          >
            {badgeContent}
          </Badge>
        )
      ) : undefined;

    const buttonElement = (
      <Button
        id={`sidebar-item-${item.id}`}
        variant={isActive ? "primary" : "ghost"}
        size="md"
        icon={item.icon}
        iconRight={badgeNode}
        aria-current={isActive ? "page" : undefined}
        aria-label={item.label}
        title={isCollapsed ? item.label : undefined}
        className={`ui-sidebar-item ${isActive ? "active" : ""}`.trim()}
        onClick={() => {
          item.onClick?.();
          onSelect?.(item.id);
          // Navigate to URL if defined and navigate function was provided via props
          if (item.url && navigate) {
            navigate(item.url);
          }
        }}
      >
        {!isCollapsed ? item.label : undefined}
      </Button>
    );

    return (
      <div key={item.id} className="ui-sidebar-item-wrap">
        {isCollapsed ? (
          <Tooltip content={item.label} position="right">
            {buttonElement}
          </Tooltip>
        ) : (
          buttonElement
        )}
      </div>
    );
  };

  const sidebarClasses = [
    "ui-sidebar",
    isCollapsed ? "ui-sidebar--collapsed" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  const toggleLabel = isCollapsed ? "Expand sidebar" : "Collapse sidebar";

  return (
    <aside className={sidebarClasses} aria-label={ariaLabel}>
      {/* Sidebar Header with Brand Title and Collapse/Expand Button */}
      <div className="ui-sidebar-header">
        {!isCollapsed && (title || headerIcon) && (
          <div className="ui-sidebar-brand">
            {headerIcon && (
              <span className="ui-sidebar-brand-icon">{headerIcon}</span>
            )}
            {title && <h1 className="ui-sidebar-title">{title}</h1>}
          </div>
        )}
        <Button
          variant="ghost"
          size="sm"
          className="ui-sidebar-toggle-btn"
          icon={
            isCollapsed ? (
              <PanelLeftOpen size={16} />
            ) : (
              <PanelLeftClose size={16} />
            )
          }
          onClick={handleToggleCollapse}
          aria-label={toggleLabel}
          title={toggleLabel}
        />
      </div>

      {/* Optional Subheader Slot (e.g. Workspace Selector) */}
      {subHeader && <div className="ui-sidebar-subheader">{subHeader}</div>}

      {/* Main Navigation Items */}
      <nav className="ui-sidebar-nav" aria-label="Primary navigation">
        {items.map(renderNavItem)}
      </nav>

      {/* Bottom Section for Secondary Links (e.g., Account) and Utility Actions */}
      {(bottomItems.length > 0 || footerActions) && (
        <div className="ui-sidebar-footer">
          {bottomItems.length > 0 && (
            <nav
              className="ui-sidebar-bottom-nav"
              aria-label="Secondary navigation"
            >
              {bottomItems.map(renderNavItem)}
            </nav>
          )}
          {footerActions && (
            <div className="ui-sidebar-footer-actions">{footerActions}</div>
          )}
        </div>
      )}
    </aside>
  );
};

export default Sidebar;

