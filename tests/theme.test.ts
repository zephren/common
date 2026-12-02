import { describe, it, expect, beforeEach, afterEach } from "bun:test";
import { ThemeService, THEME_STORAGE_KEY } from "../src/styles/theme";

describe("ThemeService and Style System", () => {
  let storageMap: Map<string, string>;
  const originalLocalStorage = (globalThis as any).localStorage;
  const originalDocument = (globalThis as any).document;

  beforeEach(() => {
    storageMap = new Map();
    (globalThis as any).localStorage = {
      getItem: (key: string) => storageMap.get(key) ?? null,
      setItem: (key: string, value: string) => storageMap.set(key, value),
      removeItem: (key: string) => storageMap.delete(key),
      clear: () => storageMap.clear(),
    };

    const docAttributes = new Map<string, string>();
    (globalThis as any).document = {
      documentElement: {
        setAttribute: (k: string, v: string) => docAttributes.set(k, v),
        getAttribute: (k: string) => docAttributes.get(k) ?? null,
        style: {} as any,
      },
      head: {
        appendChild: () => {},
      },
      getElementById: () => null,
      createElement: () => ({
        id: "",
        textContent: "",
        parentNode: null,
      }),
    };
  });

  afterEach(() => {
    (globalThis as any).localStorage = originalLocalStorage;
    (globalThis as any).document = originalDocument;
  });

  it("should initialize with default dark theme when no storage preference exists", () => {
    const service = new ThemeService();
    const initialized = service.init("dark");

    expect(initialized).toBe("dark");
    expect(service.getTheme()).toBe("dark");
    expect(storageMap.get(THEME_STORAGE_KEY)).toBe("dark");
    expect((globalThis as any).document.documentElement.getAttribute("data-theme")).toBe("dark");
  });

  it("should initialize from localStorage if already saved", () => {
    storageMap.set(THEME_STORAGE_KEY, "light");

    const service = new ThemeService();
    const initialized = service.init("dark");

    expect(initialized).toBe("light");
    expect(service.getTheme()).toBe("light");
    expect((globalThis as any).document.documentElement.getAttribute("data-theme")).toBe("light");
  });

  it("should toggle between light and dark modes", () => {
    const service = new ThemeService();
    service.init("dark");
    expect(service.getTheme()).toBe("dark");

    const next = service.toggleTheme();
    expect(next).toBe("light");
    expect(service.getTheme()).toBe("light");
    expect(storageMap.get(THEME_STORAGE_KEY)).toBe("light");
    expect((globalThis as any).document.documentElement.getAttribute("data-theme")).toBe("light");

    const toggledAgain = service.toggleTheme();
    expect(toggledAgain).toBe("dark");
    expect(service.getTheme()).toBe("dark");
    expect(storageMap.get(THEME_STORAGE_KEY)).toBe("dark");
    expect((globalThis as any).document.documentElement.getAttribute("data-theme")).toBe("dark");
  });

  it("should notify subscribers when theme changes", () => {
    const service = new ThemeService();
    service.init("dark");

    const themeChanges: string[] = [];
    const unsubscribe = service.subscribe((theme) => {
      themeChanges.push(theme);
    });

    service.setTheme("light");
    service.setTheme("dark");

    expect(themeChanges).toEqual(["light", "dark"]);

    unsubscribe();
    service.setTheme("light");
    expect(themeChanges).toEqual(["light", "dark"]);
  });

  it("should allow configuring custom style tokens for light and dark modes", () => {
    let createdElement: any = null;
    (globalThis as any).document.createElement = () => {
      createdElement = {
        id: "",
        textContent: "",
        parentNode: {
          removeChild: () => {},
        },
      };
      return createdElement;
    };

    const service = new ThemeService();
    service.init("light");

    service.configureTheme("light", {
      bgPrimary: "#f5f5f5",
      textPrimary: "#111111",
    });

    expect(createdElement).not.toBeNull();
    expect(createdElement.textContent).toContain("--bg-primary: #f5f5f5;");
    expect(createdElement.textContent).toContain("--text-primary: #111111;");
  });
});

