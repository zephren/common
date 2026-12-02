import { logger } from "../logger";

type UpdateFunction = (() => void) | null;

export type UpdatePersistentStateFunction<
  TempStoreState,
  PersistentStoreState,
> = (persistentState: PersistentStoreState, state: TempStoreState) => void;

/**
 * Checks whether a value is a non-null plain object (and not an array).
 */
function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Recursively merges loaded persistent state values onto the initial default state.
 * Falls back to defaults when values are null/undefined or when value types do not match.
 */
function mergeWithDefaults<T>(defaults: T, current: unknown): T {
  // If no current value is provided, fall back to defaults
  if (current === null || current === undefined) {
    if (Array.isArray(defaults)) {
      return [...defaults] as unknown as T;
    }
    if (isPlainObject(defaults)) {
      return { ...defaults } as unknown as T;
    }
    return defaults;
  }

  // If the default is an array, require the current value to also be an array
  if (Array.isArray(defaults)) {
    return (Array.isArray(current)
      ? [...current]
      : [...defaults]) as unknown as T;
  }

  // If the default is a plain object, recursively merge each key with its default
  if (isPlainObject(defaults)) {
    if (!isPlainObject(current)) {
      return { ...defaults } as unknown as T;
    }

    const merged: Record<string, unknown> = { ...current };
    for (const key of Object.keys(defaults)) {
      merged[key] = mergeWithDefaults(defaults[key], current[key]);
    }
    return merged as T;
  }

  // For primitive values, require matching typeof before accepting current value
  if (typeof current !== typeof defaults) {
    return defaults;
  }

  return current as T;
}

export class BaseStore<TempStoreState, PersistentStoreState> {
  appId: string;
  state: TempStoreState;
  persistentState: PersistentStoreState;
  ready: boolean = false;
  private createInitialState: () => {
    state: TempStoreState;
    persistentState: PersistentStoreState;
  };
  private updatePersistentState?: UpdatePersistentStateFunction<
    TempStoreState,
    PersistentStoreState
  >;
  updateFunction: UpdateFunction = () => {
    logger.error(new Error("Update function not set"));
    if (typeof window !== "undefined" && typeof alert === "function") {
      alert("Update function not set");
    }
  };
  navigateFunctionSet: boolean = false;
  navigateFunction: (view: string, options?: any) => void = () => {
    logger.error(new Error("Navigate function not set"));
    if (typeof window !== "undefined" && typeof alert === "function") {
      alert("Navigate function not set");
    }
  };

  constructor({
    appId,
    createInitialState,
    updatePersistentState,
  }: {
    appId: string;
    createInitialState: () => {
      state: TempStoreState;
      persistentState: PersistentStoreState;
    };
    updatePersistentState?: UpdatePersistentStateFunction<
      TempStoreState,
      PersistentStoreState
    >;
  }) {
    this.appId = appId;
    this.createInitialState = createInitialState;
    this.updatePersistentState = updatePersistentState;

    const { state, persistentState } = createInitialState();
    this.state = state;
    this.persistentState = persistentState;

    // Bind navigateTo so passing store.navigateTo as a callback prop preserves the store context
    this.navigateTo = this.navigateTo.bind(this);

    this.loadPersistent(persistentState);
  }

  update({ save = false }: { save?: boolean } = {}) {
    if (save) {
      this.savePersistent();
    }

    if (this.updateFunction) {
      this.updateFunction();
    }
  }

  setNavigateFunction(fn: (view: string, options?: any) => void) {
    this.navigateFunction = fn;
    this.navigateFunctionSet = true;
  }

  /**
   * Resolves a view name or route path. By default, returns the view path as-is.
   * Subclasses can override this to implement domain- or app-specific routing logic.
   */
  resolveViewPath(
    view: string,
    _options?: { [key: string]: any },
  ): string {
    return view;
  }

  /**
   * Navigates to a view or route path using the configured navigateFunction.
   */
  navigateTo(
    view: string,
    options?: {
      replace?: boolean;
      [key: string]: any;
    },
  ) {
    const resolvedPath = this.resolveViewPath(view, options);
    this.navigateFunction(resolvedPath, options);
  }

  /**
   * Normalizes persistentState against initial defaults, runs the custom
   * updatePersistentState hook (if configured) to validate/reconcile with current state,
   * and saves the resulting valid state to localStorage.
   */
  syncPersistentState() {
    const { persistentState: defaultPersistentState } =
      this.createInitialState();

    this.persistentState = mergeWithDefaults(
      defaultPersistentState,
      this.persistentState,
    );

    if (this.updatePersistentState) {
      this.updatePersistentState(this.persistentState, this.state);
    }

    this.savePersistent();
  }

  savePersistent() {
    if (typeof localStorage === "undefined") {
      return;
    }

    localStorage.setItem(
      `${this.appId}-persistent`,
      JSON.stringify(this.persistentState),
    );
  }

  loadPersistent(initialPersistentState: PersistentStoreState) {
    if (typeof localStorage !== "undefined") {
      const persistentState = localStorage.getItem(`${this.appId}-persistent`);

      if (persistentState) {
        try {
          const parsed = JSON.parse(persistentState);
          this.persistentState = mergeWithDefaults(
            initialPersistentState,
            parsed,
          );
        } catch {
          this.persistentState = initialPersistentState;
        }
      } else {
        this.persistentState = initialPersistentState;
      }
    } else {
      this.persistentState = initialPersistentState;
    }

    // Validate, normalize, and persist the loaded state
    this.syncPersistentState();

    this.ready = true;
  }
}
