import { useEffect, useState } from "react";

export type Theme = "light" | "dark";

/**
 * Configurable style tokens for light and dark themes.
 * Each property maps directly to a CSS custom variable.
 */
export interface ThemeTokens {
  bgPrimary?: string;
  bgSecondary?: string;
  bgSurface?: string;
  bgCard?: string;
  bgCardHover?: string;
  bgCardActive?: string;
  bgOverlay?: string;

  borderSubtle?: string;
  borderDefault?: string;
  borderStrong?: string;
  borderActive?: string;

  textPrimary?: string;
  textSecondary?: string;
  textMuted?: string;
  textInverse?: string;

  accentPrimary?: string;
  accentPrimaryHover?: string;
  accentPrimaryLight?: string;
  accentGlow?: string;
  accentDanger?: string;
  accentDangerHover?: string;
  accentSuccess?: string;
  accentWarning?: string;

  shadowSm?: string;
  shadowMd?: string;
  shadowLg?: string;

  btnBg?: string;
  btnBgHover?: string;
  btnBgActive?: string;
  btnBorder?: string;
  btnBorderHover?: string;
  btnText?: string;
  btnTextHover?: string;

  btnDangerBg?: string;
  btnDangerBgHover?: string;
  btnDangerBgActive?: string;
  btnDangerBorder?: string;
  btnDangerBorderHover?: string;
  btnDangerText?: string;
  btnDangerTextHover?: string;

  badgeDefaultBg?: string;
  badgePrimaryBg?: string;

  cardFooterBg?: string;

  tabsBg?: string;
  tabHoverBg?: string;
  tabActiveBg?: string;
  tabActiveText?: string;

  toggleTrackInactive?: string;
  toggleTrackActive?: string;
  toggleThumbBg?: string;

  sliderThumbBg?: string;
  sliderThumbBorder?: string;

  modalHeaderBg?: string;
  modalFooterBg?: string;

  tableHeaderBg?: string;
  tableRowHover?: string;
  tableRowHoverActive?: string;

  headerBg?: string;
  heroTitleGradient?: string;
  bannerBg?: string;
  pillHoverBg?: string;
}

/**
 * Map token camelCase keys to CSS variable names.
 */
const TOKEN_TO_CSS_VAR: Record<keyof ThemeTokens, string> = {
  bgPrimary: "--bg-primary",
  bgSecondary: "--bg-secondary",
  bgSurface: "--bg-surface",
  bgCard: "--bg-card",
  bgCardHover: "--bg-card-hover",
  bgCardActive: "--bg-card-active",
  bgOverlay: "--bg-overlay",

  borderSubtle: "--border-subtle",
  borderDefault: "--border-default",
  borderStrong: "--border-strong",
  borderActive: "--border-active",

  textPrimary: "--text-primary",
  textSecondary: "--text-secondary",
  textMuted: "--text-muted",
  textInverse: "--text-inverse",

  accentPrimary: "--accent-primary",
  accentPrimaryHover: "--accent-primary-hover",
  accentPrimaryLight: "--accent-primary-light",
  accentGlow: "--accent-glow",
  accentDanger: "--accent-danger",
  accentDangerHover: "--accent-danger-hover",
  accentSuccess: "--accent-success",
  accentWarning: "--accent-warning",

  shadowSm: "--shadow-sm",
  shadowMd: "--shadow-md",
  shadowLg: "--shadow-lg",

  btnBg: "--btn-bg",
  btnBgHover: "--btn-bg-hover",
  btnBgActive: "--btn-bg-active",
  btnBorder: "--btn-border",
  btnBorderHover: "--btn-border-hover",
  btnText: "--btn-text",
  btnTextHover: "--btn-text-hover",

  btnDangerBg: "--btn-danger-bg",
  btnDangerBgHover: "--btn-danger-bg-hover",
  btnDangerBgActive: "--btn-danger-bg-active",
  btnDangerBorder: "--btn-danger-border",
  btnDangerBorderHover: "--btn-danger-border-hover",
  btnDangerText: "--btn-danger-text",
  btnDangerTextHover: "--btn-danger-text-hover",

  badgeDefaultBg: "--badge-default-bg",
  badgePrimaryBg: "--badge-primary-bg",

  cardFooterBg: "--card-footer-bg",

  tabsBg: "--tabs-bg",
  tabHoverBg: "--tab-hover-bg",
  tabActiveBg: "--tab-active-bg",
  tabActiveText: "--tab-active-text",

  toggleTrackInactive: "--toggle-track-inactive",
  toggleTrackActive: "--toggle-track-active",
  toggleThumbBg: "--toggle-thumb-bg",

  sliderThumbBg: "--slider-thumb-bg",
  sliderThumbBorder: "--slider-thumb-border",

  modalHeaderBg: "--modal-header-bg",
  modalFooterBg: "--modal-footer-bg",

  tableHeaderBg: "--table-header-bg",
  tableRowHover: "--table-row-hover",
  tableRowHoverActive: "--table-row-hover-active",

  headerBg: "--header-bg",
  heroTitleGradient: "--hero-title-gradient",
  bannerBg: "--banner-bg",
  pillHoverBg: "--pill-hover-bg",
};

export const THEME_STORAGE_KEY = "app-theme-preference";

/**
 * Shared service managing theme state, style token configuration,
 * and DOM data-theme synchronization.
 */
export class ThemeService {
  private currentTheme: Theme = "dark";
  private listeners: Set<(theme: Theme) => void> = new Set();
  private customConfigurations: Record<Theme, Partial<ThemeTokens>> = {
    light: {},
    dark: {},
  };

  /**
   * Initializes theme preference from localStorage or default.
   */
  init = (defaultTheme: Theme = "dark"): Theme => {
    let resolvedTheme = defaultTheme;

    if (typeof localStorage !== "undefined") {
      const stored = localStorage.getItem(THEME_STORAGE_KEY) as Theme | null;
      if (stored === "light" || stored === "dark") {
        resolvedTheme = stored;
      }
    }

    this.setTheme(resolvedTheme);
    return resolvedTheme;
  };

  /**
   * Returns the currently active theme.
   */
  getTheme = (): Theme => {
    return this.currentTheme;
  };

  /**
   * Sets the active theme and updates document attributes and localStorage.
   */
  setTheme = (theme: Theme): void => {
    this.currentTheme = theme;

    if (typeof document !== "undefined") {
      document.documentElement.setAttribute("data-theme", theme);
      document.documentElement.style.colorScheme = theme;
    }

    if (typeof localStorage !== "undefined") {
      try {
        localStorage.setItem(THEME_STORAGE_KEY, theme);
      } catch {
        // Handle storage quota or access errors gracefully
      }
    }

    this.applyCustomStyles(theme);
    this.notify();
  };

  /**
   * Toggles between light and dark themes.
   */
  toggleTheme = (): Theme => {
    const nextTheme: Theme = this.currentTheme === "dark" ? "light" : "dark";
    this.setTheme(nextTheme);
    return nextTheme;
  };

  /**
   * Allows configuring or overriding custom style tokens for light or dark mode.
   * Injects or updates a dynamic stylesheet with custom variable values.
   */
  configureTheme = (theme: Theme, tokens: Partial<ThemeTokens>): void => {
    this.customConfigurations[theme] = {
      ...this.customConfigurations[theme],
      ...tokens,
    };

    if (this.currentTheme === theme) {
      this.applyCustomStyles(theme);
    }
  };

  /**
   * Applies custom configured style overrides to the document via a style tag.
   */
  private applyCustomStyles = (theme: Theme): void => {
    if (typeof document === "undefined") {
      return;
    }

    const tokens = this.customConfigurations[theme];
    const styleId = `theme-custom-overrides-${theme}`;
    let styleEl = document.getElementById(styleId) as HTMLStyleElement | null;

    const tokenKeys = Object.keys(tokens) as (keyof ThemeTokens)[];
    if (tokenKeys.length === 0) {
      if (styleEl && styleEl.parentNode) {
        styleEl.parentNode.removeChild(styleEl);
      }
      return;
    }

    if (!styleEl) {
      styleEl = document.createElement("style");
      styleEl.id = styleId;
      document.head.appendChild(styleEl);
    }

    const cssRules = tokenKeys
      .map((key) => {
        const cssVar = TOKEN_TO_CSS_VAR[key];
        const val = tokens[key];
        return cssVar && val ? `  ${cssVar}: ${val};` : "";
      })
      .filter(Boolean)
      .join("\n");

    const selector =
      theme === "dark" ? ':root, [data-theme="dark"]' : '[data-theme="light"]';
    styleEl.textContent = `${selector} {\n${cssRules}\n}`;
  };

  /**
   * Subscribes a listener to theme changes.
   */
  subscribe = (listener: (theme: Theme) => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private notify = (): void => {
    this.listeners.forEach((listener) => {
      try {
        listener(this.currentTheme);
      } catch (err) {
        console.error("Error in ThemeService listener:", err);
      }
    });
  };
}

// Export singleton instance of ThemeService
export const themeService = new ThemeService();

/**
 * React hook for consuming and controlling the theme system in components.
 */
export function useTheme(): {
  theme: Theme;
  isDark: boolean;
  isLight: boolean;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => Theme;
  configureTheme: (theme: Theme, tokens: Partial<ThemeTokens>) => void;
} {
  const [theme, setLocalTheme] = useState<Theme>(() => themeService.getTheme());

  useEffect(() => {
    // Synchronize local React state with theme changes
    const unsubscribe = themeService.subscribe((newTheme) => {
      setLocalTheme(newTheme);
    });

    return () => {
      unsubscribe();
    };
  }, []);

  return {
    theme,
    isDark: theme === "dark",
    isLight: theme === "light",
    setTheme: themeService.setTheme,
    toggleTheme: themeService.toggleTheme,
    configureTheme: themeService.configureTheme,
  };
}
