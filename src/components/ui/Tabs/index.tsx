import React from "react";
import { Badge } from "../Badge";
import "./Tabs.css";
import { useLocation } from "react-router";

export interface TabContext {
  itemCount?: number;
  [key: string]: any;
}

export interface TabItem {
  id: string;
  label: string;
  url?: string;
  pathMatcher?: (path: string) => boolean;
  icon?: React.ReactNode;
  badge?: React.ReactNode;
  count?: () => number;
  hasConflict?: boolean;
  tabComponent?: any;
  onClick?: () => void;
}

export interface TabsProps {
  tabs: TabItem[];
  activeTab?: string;
  onTabChange?: (tabId: string) => void;
  onChange?: (tabId: string) => void;
  /**
   * Optional navigate function for routing to tab URLs.
   */
  navigate?: (to: string) => void;
  className?: string;
  id?: string;
  "aria-label"?: string;
  style?: React.CSSProperties;
  /**
   * When true, allows tabs to wrap to multiple lines instead of scrolling horizontally.
   */
  wrap?: boolean;
  /**
   * Layout mode for tab items: 'wrap' allows multiline wrapping, 'scroll' forces horizontal scrolling.
   */
  wrapMode?: boolean | "wrap" | "scroll";
}

export const Tabs: React.FC<TabsProps> = ({
  tabs,
  activeTab,
  onTabChange,
  onChange,
  navigate,
  className = "",
  id,
  "aria-label": ariaLabel,
  style,
  wrap = false,
  wrapMode,
}) => {
  const location = useLocation();
  const isWrapped = Boolean(wrap || wrapMode === true || wrapMode === "wrap");
  const wrapClasses = isWrapped ? "ui-tab-list--wrap wrap" : "";
  const combinedClassName = ["ui-tab-list", wrapClasses, className]
    .filter(Boolean)
    .join(" ");

  return (
    <div
      id={id}
      className={combinedClassName}
      role="tablist"
      aria-label={ariaLabel}
      style={style}
    >
      {tabs.map((tab) => {
        const isActive =
          activeTab !== undefined
            ? activeTab === tab.id
            : tab.pathMatcher?.(location.pathname) || false;
        const rawCount = tab.count?.();
        const badgeContent =
          tab.badge !== undefined
            ? tab.badge
            : rawCount !== null && rawCount !== undefined
              ? rawCount
              : undefined;

        return (
          <button
            key={tab.id}
            id={`tab-${tab.id}`}
            type="button"
            role="tab"
            aria-selected={isActive}
            className={`ui-tab-trigger ${isActive ? "active" : ""}`}
            onClick={() => {
              if (tab.onClick) {
                tab.onClick();
              }
              if (onTabChange) {
                onTabChange(tab.id);
              }
              if (onChange) {
                onChange(tab.id);
              }
              // Navigate to URL if defined and navigate function was provided via props
              if (tab.url && navigate) {
                navigate(tab.url);
              }
            }}
          >
            {tab.icon}
            <span>{tab.label}</span>
            {tab.hasConflict && (
              <Badge variant="danger" size="sm" className="conflict-badge">
                !
              </Badge>
            )}
            {badgeContent !== undefined &&
              (React.isValidElement(badgeContent) ? (
                badgeContent
              ) : (
                <Badge
                  variant={isActive ? "primary" : "default"}
                  size="sm"
                  className="ui-tab-badge"
                >
                  {badgeContent}
                </Badge>
              ))}
          </button>
        );
      })}
    </div>
  );
};

export default Tabs;
