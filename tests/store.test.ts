import { describe, it, expect, beforeEach, afterEach } from "bun:test";
import { BaseStore } from "../src/lib/store";

describe("BaseStore Persistent Storage", () => {
  let storageMap: Map<string, string>;
  const originalLocalStorage = (globalThis as any).localStorage;

  beforeEach(() => {
    storageMap = new Map();
    (globalThis as any).localStorage = {
      getItem: (key: string) => storageMap.get(key) ?? null,
      setItem: (key: string, value: string) => storageMap.set(key, value),
      removeItem: (key: string) => storageMap.delete(key),
      clear: () => storageMap.clear(),
    };
  });

  afterEach(() => {
    (globalThis as any).localStorage = originalLocalStorage;
  });

  it("saves persistentState to localStorage and loads it back on initialization", () => {
    interface TempState {
      count: number;
    }
    interface PersistState {
      filterObj: {
        searchTerm: string;
        sortBy: string;
      };
    }

    const initialPersist: PersistState = {
      filterObj: {
        searchTerm: "items",
        sortBy: "date-desc",
      },
    };

    const storeInstance = new BaseStore<TempState, PersistState>({
      appId: "testApp",
      createInitialState: () => ({
        state: { count: 0 },
        persistentState: { ...initialPersist },
      }),
    });
    storeInstance.updateFunction = () => {};

    // Verify initial values
    expect(storeInstance.persistentState.filterObj.searchTerm).toBe("items");

    // Mutate persistent state and update with save: true
    storeInstance.persistentState.filterObj = {
      searchTerm: "projects",
      sortBy: "name-asc",
    };
    storeInstance.update({ save: true });

    // Verify localStorage has saved persistentState
    const rawSaved = storageMap.get("testApp-persistent");
    expect(rawSaved).toBeDefined();
    const parsed = JSON.parse(rawSaved!);
    expect(parsed.filterObj.searchTerm).toBe("projects");
    expect(parsed.filterObj.sortBy).toBe("name-asc");

    // Simulate page refresh by creating a new store instance with the same appId
    const reloadedStore = new BaseStore<TempState, PersistState>({
      appId: "testApp",
      createInitialState: () => ({
        state: { count: 0 },
        persistentState: { ...initialPersist },
      }),
    });

    expect(reloadedStore.persistentState.filterObj.searchTerm).toBe("projects");
    expect(reloadedStore.persistentState.filterObj.sortBy).toBe("name-asc");
  });

  it("restores default values when localStorage contains null, undefined, or wrong types, and deep-merges nested objects", () => {
    interface TempState {
      validFolders?: string[];
    }
    interface PersistState {
      sidebarCollapsed: boolean;
      expandedFolders: string[];
      nested: {
        searchTerm: string;
        pageSize: number;
      };
    }

    const createInitialState = () => ({
      state: { validFolders: ["/", "/projects"] },
      persistentState: {
        sidebarCollapsed: false,
        expandedFolders: ["/"],
        nested: {
          searchTerm: "default",
          pageSize: 20,
        },
      },
    });

    // Seed localStorage with corrupted/incomplete values
    storageMap.set(
      "corruptApp-persistent",
      JSON.stringify({
        sidebarCollapsed: "not-a-boolean",
        expandedFolders: null,
        nested: {
          // searchTerm is present, pageSize is missing
          searchTerm: "custom",
        },
      }),
    );

    const storeInstance = new BaseStore<TempState, PersistState>({
      appId: "corruptApp",
      createInitialState,
    });

    // Wrong type and null values should fall back to defaults
    expect(storeInstance.persistentState.sidebarCollapsed).toBe(false);
    expect(storeInstance.persistentState.expandedFolders).toEqual(["/"]);
    // Nested object should preserve custom valid key while filling missing key from defaults
    expect(storeInstance.persistentState.nested.searchTerm).toBe("custom");
    expect(storeInstance.persistentState.nested.pageSize).toBe(20);
  });

  it("runs updatePersistentState on initialization and when syncPersistentState is called", () => {
    interface TempState {
      validFolders?: string[];
    }
    interface PersistState {
      expandedFolders: string[];
    }

    storageMap.set(
      "syncApp-persistent",
      JSON.stringify({
        expandedFolders: ["/", "/projects", "/deleted-folder"],
      }),
    );

    const storeInstance = new BaseStore<TempState, PersistState>({
      appId: "syncApp",
      createInitialState: () => ({
        state: {},
        persistentState: {
          expandedFolders: [],
        },
      }),
      updatePersistentState: (persistentState, state) => {
        if (state.validFolders) {
          const validSet = new Set(state.validFolders);
          persistentState.expandedFolders =
            persistentState.expandedFolders.filter((f) => validSet.has(f));
        }
      },
    });

    // Before workspace is loaded, all string folder paths remain intact
    expect(storeInstance.persistentState.expandedFolders).toEqual([
      "/",
      "/projects",
      "/deleted-folder",
    ]);

    // Simulate workspace loading by populating state.validFolders and syncing persistentState
    storeInstance.state.validFolders = ["/", "/projects"];
    storeInstance.syncPersistentState();

    // Deleted folder path should be pruned from both memory and localStorage
    expect(storeInstance.persistentState.expandedFolders).toEqual([
      "/",
      "/projects",
    ]);
    const saved = JSON.parse(storageMap.get("syncApp-persistent")!);
    expect(saved.expandedFolders).toEqual(["/", "/projects"]);
  });

  it("navigates to view path directly via navigateTo and navigateFunction", () => {
    const storeInstance = new BaseStore<Record<string, never>, Record<string, never>>({
      appId: "navApp",
      createInitialState: () => ({
        state: {},
        persistentState: {},
      }),
    });

    let navigatedPath = "";
    let navOptions: any;
    storeInstance.setNavigateFunction((path, options) => {
      navigatedPath = path;
      navOptions = options;
    });

    storeInstance.navigateTo("/dashboard", { replace: true });
    expect(navigatedPath).toBe("/dashboard");
    expect(navOptions).toEqual({ replace: true });
  });

  it("allows subclasses to customize resolveViewPath", () => {
    class CustomStore extends BaseStore<Record<string, never>, Record<string, never>> {
      override resolveViewPath(view: string, options?: { prefix?: string }): string {
        return `/${options?.prefix ?? "custom"}/${view}`;
      }
    }

    const storeInstance = new CustomStore({
      appId: "customApp",
      createInitialState: () => ({
        state: {},
        persistentState: {},
      }),
    });

    let navigatedPath = "";
    storeInstance.setNavigateFunction((path) => {
      navigatedPath = path;
    });

    storeInstance.navigateTo("items", { prefix: "app" });
    expect(navigatedPath).toBe("/app/items");
  });

  it("preserves store binding when navigateTo is passed as an unbound callback", () => {
    class CustomStore extends BaseStore<Record<string, never>, Record<string, never>> {
      override resolveViewPath(view: string): string {
        return `/scoped/${view}`;
      }
    }

    const storeInstance = new CustomStore({
      appId: "boundNavApp",
      createInitialState: () => ({
        state: {},
        persistentState: {},
      }),
    });

    let navigatedPath = "";
    storeInstance.setNavigateFunction((path) => {
      navigatedPath = path;
    });

    const { navigateTo } = storeInstance;
    navigateTo("deleted");
    expect(navigatedPath).toBe("/scoped/deleted");
  });
});
