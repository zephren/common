import React from "react";
import { Sun, Moon } from "lucide-react";
import { useTheme, type Theme } from "../../../styles/theme";
import { Button } from "../Button";
import { Toggle } from "../Toggle";
import "./ThemeToggle.css";

export interface ThemeToggleProps {
  /**
   * Display mode: "button" renders an icon button; "switch" renders a toggle switch.
   */
  variant?: "button" | "switch";
  /**
   * Size of the toggle button ("sm" | "md" | "lg").
   */
  size?: "sm" | "md" | "lg";
  /**
   * Whether to show text indicating the mode.
   */
  showLabel?: boolean;
  /**
   * Additional custom CSS classes.
   */
  className?: string;
  /**
   * Optional override for theme change handler.
   */
  onThemeChange?: (newTheme: Theme) => void;
}

/**
 * Shared ThemeToggle component for switching between light and dark modes.
 * Uses Lucide icons (Sun and Moon) and grayscale styling per project standards.
 */
export const ThemeToggle: React.FC<ThemeToggleProps> = ({
  variant = "button",
  size = "md",
  showLabel = false,
  className = "",
  onThemeChange,
}) => {
  const { isDark, toggleTheme } = useTheme();

  const handleToggle = () => {
    const nextTheme = toggleTheme();
    onThemeChange?.(nextTheme);
  };

  const iconSize = size === "sm" ? 14 : size === "lg" ? 18 : 16;
  const labelText = isDark ? "Light Mode" : "Dark Mode";
  const ariaLabel = isDark ? "Switch to light mode" : "Switch to dark mode";

  if (variant === "switch") {
    return (
      <div className={`ui-theme-toggle ${className}`.trim()}>
        <Toggle
          label={showLabel ? labelText : ""}
          checked={isDark}
          onChange={handleToggle}
          icon={
            <span className="ui-theme-toggle-icon">
              {isDark ? <Moon size={14} /> : <Sun size={14} />}
            </span>
          }
        />
      </div>
    );
  }

  return (
    <div className={`ui-theme-toggle ${className}`.trim()}>
      <Button
        variant="ghost"
        size={size}
        className="ui-theme-toggle-btn"
        icon={
          <span className="ui-theme-toggle-icon">
            {isDark ? <Sun size={iconSize} /> : <Moon size={iconSize} />}
          </span>
        }
        onClick={handleToggle}
        aria-label={ariaLabel}
        title={ariaLabel}
      >
        {showLabel ? labelText : undefined}
      </Button>
    </div>
  );
};

export default ThemeToggle;

