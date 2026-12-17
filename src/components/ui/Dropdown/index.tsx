import React, {
  useState,
  useRef,
  useEffect,
  useLayoutEffect,
  useId,
  useCallback,
} from "react";
import { createPortal } from "react-dom";
import { ChevronDown, Check, Search, Plus, X } from "lucide-react";
import "./Dropdown.css";

// Compute portal coordinates before browser paint on client; fallback to useEffect during SSR
const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

const VIEWPORT_MARGIN = 8;
const MENU_GAP = 4;
const DEFAULT_LIST_MAX_HEIGHT = 240;
const TYPEAHEAD_RESET_MS = 700;

/**
 * Dropdown option contract for generic item representation.
 */
export interface DropdownOption<T = string | number> {
  value: T;
  label: string;
  description?: string;
  icon?: React.ReactNode;
  color?: string;
  badge?: React.ReactNode | string;
  disabled?: boolean;
  data?: any;
}

/**
 * Dropdown component properties.
 */
export interface DropdownProps<T = string | number> {
  // Value & callbacks
  value?: T;
  onChange?: (value: T) => void;
  onSelectOption?: (option: DropdownOption<T>) => void;
  options?: DropdownOption<T>[];

  // Visual & labeling
  label?: string;
  placeholder?: string;
  hint?: string;
  error?: string;
  icon?: React.ReactNode;
  disabled?: boolean;
  className?: string;
  triggerClassName?: string;
  menuClassName?: string;
  id?: string;

  // Search & filter configuration
  searchable?: boolean;
  searchPlaceholder?: string;
  searchValue?: string;
  onSearchChange?: (query: string) => void;
  filterOption?: (option: DropdownOption<T>, query: string) => boolean;

  // Creatable / Custom value configuration
  creatable?: boolean;
  createOptionLabel?: (query: string) => string;
  onCreateOption?: (query: string) => void;

  // Custom slots and render hooks
  headerContent?: React.ReactNode;
  footerContent?: React.ReactNode;
  renderOption?: (
    option: DropdownOption<T>,
    state: { isSelected: boolean; isHighlighted: boolean },
  ) => React.ReactNode;
  renderTrigger?: (
    selectedOption: DropdownOption<T> | undefined,
    isOpen: boolean,
  ) => React.ReactNode;
}

/**
 * Highly customizable, generic Dropdown component.
 * Provides accessible keyboard navigation, custom option rendering, search filtering,
 * and optional creatable entries while remaining decoupled from any application domain.
 */
export const Dropdown = <T extends string | number = string>({
  value,
  onChange,
  onSelectOption,
  options = [],
  label,
  placeholder = "Select an option...",
  hint,
  error,
  icon,
  disabled = false,
  className = "",
  triggerClassName = "",
  menuClassName = "",
  id,
  searchable = false,
  searchPlaceholder = "Search...",
  searchValue,
  onSearchChange,
  filterOption,
  creatable = false,
  createOptionLabel,
  onCreateOption,
  headerContent,
  footerContent,
  renderOption,
  renderTrigger,
}: DropdownProps<T>): React.ReactElement => {
  const generatedId = useId();
  const dropdownId = id || generatedId;
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const optionsListRef = useRef<HTMLDivElement>(null);
  const optionRefs = useRef<Array<HTMLDivElement | null>>([]);
  const searchInputRef = useRef<HTMLInputElement>(null);
  // Track what caused the latest highlight change so scroll behavior matches the interaction
  const navigationSourceRef = useRef<"open" | "keyboard" | "mouse" | null>(
    null,
  );
  // Ignore mouseenter events triggered by keyboard-driven scroll until the pointer actually moves
  const ignoreMouseEnterRef = useRef(false);
  // Type-ahead buffer and idle reset timer for jumping to matching options by typing
  const typeaheadBufferRef = useRef("");
  const typeaheadTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTypeahead = useCallback(() => {
    typeaheadBufferRef.current = "";
    if (typeaheadTimerRef.current !== null) {
      clearTimeout(typeaheadTimerRef.current);
      typeaheadTimerRef.current = null;
    }
  }, []);

  useEffect(() => clearTypeahead, [clearTypeahead]);

  // Open/closed state and computed viewport coordinates for the portaled menu
  const [isOpen, setIsOpen] = useState(false);
  const [menuPosition, setMenuPosition] = useState<React.CSSProperties>({});

  // Uncontrolled search query when searchValue is not controlled
  const [internalQuery, setInternalQuery] = useState("");
  const activeQuery = searchValue !== undefined ? searchValue : internalQuery;

  // Keyboard navigation index (-1 represents no highlight, or special index for creatable)
  const [highlightedIndex, setHighlightedIndex] = useState<number>(-1);

  // Locate the currently selected option from value
  const selectedOption = options.find((opt) => opt.value === value);

  // Calculate fixed viewport coordinates relative to the trigger so the menu is never clipped by parent overflow
  const updatePosition = useCallback(() => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const menuEl = menuRef.current;
    const optionsListEl = optionsListRef.current;

    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    const spaceBelow =
      viewportHeight - rect.bottom - MENU_GAP - VIEWPORT_MARGIN;
    const spaceAbove = rect.top - MENU_GAP - VIEWPORT_MARGIN;

    // Measure the menu's natural height (chrome + desired list height) rather than clamped height
    let desiredMenuHeight = Math.min(options.length * 44 + 16, 260);
    if (menuEl) {
      if (optionsListEl) {
        const chromeHeight = menuEl.offsetHeight - optionsListEl.offsetHeight;
        desiredMenuHeight =
          chromeHeight +
          Math.min(optionsListEl.scrollHeight, DEFAULT_LIST_MAX_HEIGHT);
      } else {
        desiredMenuHeight = menuEl.offsetHeight;
      }
    }

    // Flip upward when space below is insufficient and more space is available above
    const showAbove = spaceBelow < desiredMenuHeight && spaceAbove > spaceBelow;
    const availableHeight = Math.max(120, showAbove ? spaceAbove : spaceBelow);

    // Match trigger width by default while clamping width and horizontal position to the viewport
    const maxAllowedWidth = Math.max(160, viewportWidth - VIEWPORT_MARGIN * 2);
    const menuWidth = menuEl ? menuEl.offsetWidth : rect.width;
    const effectiveWidth = Math.min(menuWidth, maxAllowedWidth);

    let left = rect.left;
    if (left + effectiveWidth > viewportWidth - VIEWPORT_MARGIN) {
      left = Math.max(
        VIEWPORT_MARGIN,
        viewportWidth - VIEWPORT_MARGIN - effectiveWidth,
      );
    }
    if (left < VIEWPORT_MARGIN) {
      left = VIEWPORT_MARGIN;
    }

    const nextStyle: React.CSSProperties = {
      position: "fixed",
      zIndex: 9999,
      left: `${left}px`,
      width: `${rect.width}px`,
      maxWidth: `${maxAllowedWidth}px`,
      maxHeight: `${availableHeight}px`,
    };

    if (showAbove) {
      nextStyle.bottom = `${viewportHeight - rect.top + MENU_GAP}px`;
    } else {
      nextStyle.top = `${rect.bottom + MENU_GAP}px`;
    }

    setMenuPosition(nextStyle);
  }, [options.length]);

  // Update search query handler
  const handleQueryChange = (query: string) => {
    if (searchValue === undefined) {
      setInternalQuery(query);
    }
    onSearchChange?.(query);
    setHighlightedIndex(-1);
  };

  // Close dropdown and clear temporary search state
  const handleClose = () => {
    setIsOpen(false);
    if (searchValue === undefined) {
      setInternalQuery("");
    }
    clearTypeahead();
    navigationSourceRef.current = null;
    ignoreMouseEnterRef.current = false;
    setHighlightedIndex(-1);
  };

  // Auto-focus search input when menu opens
  useEffect(() => {
    if (isOpen && (searchable || creatable)) {
      // Short delay to ensure popover is rendered in the DOM
      const timer = setTimeout(() => {
        searchInputRef.current?.focus();
      }, 30);
      return () => clearTimeout(timer);
    }
  }, [isOpen, searchable, creatable]);

  // Filter options based on active query
  const trimmedQuery = activeQuery.trim();
  const filteredOptions = options.filter((opt) => {
    if (!trimmedQuery) return true;
    if (filterOption) return filterOption(opt, trimmedQuery);
    const searchLower = trimmedQuery.toLowerCase();
    const labelMatch = opt.label.toLowerCase().includes(searchLower);
    const descMatch = opt.description?.toLowerCase().includes(searchLower);
    const valMatch = String(opt.value).toLowerCase().includes(searchLower);
    return labelMatch || descMatch || valMatch;
  });

  // Determine if a creatable custom option should be rendered
  const hasExactMatch = options.some(
    (opt) =>
      String(opt.value).toLowerCase() === trimmedQuery.toLowerCase() ||
      opt.label.toLowerCase() === trimmedQuery.toLowerCase(),
  );
  const showCreatable = creatable && trimmedQuery.length > 0 && !hasExactMatch;

  // Compute portal coordinates synchronously before paint whenever menu opens or content changes
  useIsomorphicLayoutEffect(() => {
    if (isOpen) {
      updatePosition();
    }
  }, [isOpen, updatePosition, filteredOptions.length, showCreatable]);

  // Keep the highlighted option scrolled into view on open (centered) and on arrow-key navigation (minimal scroll)
  useIsomorphicLayoutEffect(() => {
    if (!isOpen || highlightedIndex < 0) return;

    const source = navigationSourceRef.current;
    if (source !== "open" && source !== "keyboard") return;

    const listEl = optionsListRef.current;
    const targetEl = optionRefs.current[highlightedIndex];
    if (!listEl || !targetEl) return;

    const listRect = listEl.getBoundingClientRect();
    const targetRect = targetEl.getBoundingClientRect();

    if (source === "open") {
      // Center the initially selected option in the scroll viewport, clamped to valid scroll bounds
      const targetTopInList = targetRect.top - listRect.top + listEl.scrollTop;
      const centeredScrollTop =
        targetTopInList - (listEl.clientHeight - targetRect.height) / 2;
      const maxScrollTop = Math.max(0, listEl.scrollHeight - listEl.clientHeight);
      listEl.scrollTop = Math.max(0, Math.min(centeredScrollTop, maxScrollTop));
    } else if (source === "keyboard") {
      // Scroll only when the keyboard-highlighted option falls outside the visible viewport
      const styles = getComputedStyle(listEl);
      const paddingTop = parseFloat(styles.paddingTop) || 0;
      const paddingBottom = parseFloat(styles.paddingBottom) || 0;

      if (targetRect.top < listRect.top + paddingTop) {
        listEl.scrollTop -= listRect.top + paddingTop - targetRect.top;
        ignoreMouseEnterRef.current = true;
      } else if (targetRect.bottom > listRect.bottom - paddingBottom) {
        listEl.scrollTop += targetRect.bottom - (listRect.bottom - paddingBottom);
        ignoreMouseEnterRef.current = true;
      }
    }

    navigationSourceRef.current = null;
  }, [isOpen, highlightedIndex]);

  // Re-align floating menu on scroll or window resize while open
  useEffect(() => {
    if (!isOpen) return;

    window.addEventListener("scroll", updatePosition, true);
    window.addEventListener("resize", updatePosition);

    return () => {
      window.removeEventListener("scroll", updatePosition, true);
      window.removeEventListener("resize", updatePosition);
    };
  }, [isOpen, updatePosition]);

  // Click outside and Escape listener to dismiss menu (respecting both trigger wrapper and portaled menu)
  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      if (
        (containerRef.current && containerRef.current.contains(target)) ||
        (menuRef.current && menuRef.current.contains(target))
      ) {
        return;
      }
      handleClose();
    };

    const handleDocumentKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        handleClose();
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("touchstart", handlePointerDown);
    document.addEventListener("keydown", handleDocumentKeyDown, true);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("touchstart", handlePointerDown);
      document.removeEventListener("keydown", handleDocumentKeyDown, true);
    };
  }, [isOpen]);

  // Total selectable items (filtered options + optional creatable item)
  const totalItems = filteredOptions.length + (showCreatable ? 1 : 0);
  const creatableIndex = showCreatable ? filteredOptions.length : -1;
  optionRefs.current.length = totalItems;

  // Check whether an index in the rendered option list (including creatable) is disabled
  const isIndexDisabled = (idx: number): boolean => {
    if (idx >= 0 && idx < filteredOptions.length) {
      return Boolean(filteredOptions[idx]?.disabled);
    }
    return false;
  };

  // Step forward or backward with wrap-around, skipping disabled options
  const getNextEnabledIndex = (
    currentIndex: number,
    direction: 1 | -1,
  ): number => {
    if (totalItems === 0) return -1;

    let nextIndex =
      currentIndex < 0
        ? direction === 1
          ? 0
          : totalItems - 1
        : (currentIndex + direction + totalItems) % totalItems;

    for (let checked = 0; checked < totalItems; checked++) {
      if (!isIndexDisabled(nextIndex)) {
        return nextIndex;
      }
      nextIndex = (nextIndex + direction + totalItems) % totalItems;
    }

    return -1;
  };

  // Open dropdown, starting highlight at an explicit index, stepped from selected, or at selected
  const handleOpen = (optionsArg?: {
    stepDirection?: 1 | -1;
    initialIndex?: number;
  }) => {
    updatePosition();
    const selectedIdx = filteredOptions.findIndex((opt) => opt.value === value);
    const initialIdx =
      optionsArg?.initialIndex !== undefined
        ? optionsArg.initialIndex
        : optionsArg?.stepDirection
          ? getNextEnabledIndex(selectedIdx, optionsArg.stepDirection)
          : selectedIdx;
    navigationSourceRef.current = "open";
    ignoreMouseEnterRef.current = false;
    setHighlightedIndex(initialIdx);
    setIsOpen(true);
    if (!searchable && !creatable) {
      triggerRef.current?.focus();
    }
  };

  // Find the first enabled option whose label starts with prefix, starting from startIndex with wrap-around
  const findTypeaheadMatch = (prefix: string, startIndex: number): number => {
    const count = filteredOptions.length;
    if (count === 0) return -1;

    const normalizedStart = ((startIndex % count) + count) % count;
    for (let offset = 0; offset < count; offset++) {
      const idx = (normalizedStart + offset) % count;
      const opt = filteredOptions[idx];
      if (!opt.disabled && opt.label.toLowerCase().startsWith(prefix)) {
        return idx;
      }
    }
    return -1;
  };

  // Handle printable character type-ahead to jump to matching options
  const handleTypeaheadKey = (key: string): boolean => {
    const char = key.toLowerCase();
    const prevBuffer = typeaheadBufferRef.current;

    // Ignore leading space so Space doesn't accidentally trigger type-ahead
    if (char === " " && prevBuffer.length === 0) {
      return false;
    }

    const nextBuffer = prevBuffer + char;
    if (typeaheadTimerRef.current !== null) {
      clearTimeout(typeaheadTimerRef.current);
    }
    typeaheadTimerRef.current = setTimeout(() => {
      typeaheadBufferRef.current = "";
      typeaheadTimerRef.current = null;
    }, TYPEAHEAD_RESET_MS);

    const currentIdx = isOpen
      ? highlightedIndex
      : filteredOptions.findIndex((opt) => opt.value === value);

    // Try matching the full accumulated prefix first
    let matchIdx = findTypeaheadMatch(nextBuffer, 0);
    if (matchIdx !== -1) {
      typeaheadBufferRef.current = nextBuffer;
    } else if (
      prevBuffer.length > 0 &&
      prevBuffer.split("").every((c) => c === char)
    ) {
      // Repeated single-letter press (e.g. "s", "s") cycles through options starting with that letter
      typeaheadBufferRef.current = char;
      matchIdx = findTypeaheadMatch(char, currentIdx + 1);
    } else {
      typeaheadBufferRef.current = nextBuffer;
    }

    if (matchIdx === -1) {
      return false;
    }

    if (!isOpen) {
      handleOpen({ initialIndex: matchIdx });
    } else {
      navigationSourceRef.current = "keyboard";
      setHighlightedIndex(matchIdx);
    }
    return true;
  };

  // Toggle open state
  const handleToggle = () => {
    if (disabled) return;
    if (!isOpen) {
      handleOpen();
    } else {
      handleClose();
    }
  };

  // Update highlight from mouse hover unless suppressed by an active keyboard scroll
  const handleOptionMouseEnter = (idx: number) => {
    if (ignoreMouseEnterRef.current) return;
    navigationSourceRef.current = "mouse";
    setHighlightedIndex(idx);
  };

  // Commit selected option
  const handleSelect = (option: DropdownOption<T>) => {
    if (option.disabled) return;
    onChange?.(option.value);
    onSelectOption?.(option);
    handleClose();
  };

  // Commit creatable custom value
  const handleCreate = (query: string) => {
    onCreateOption?.(query);
    onChange?.(query as unknown as T);
    handleClose();
  };

  // Keyboard navigation handler
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (disabled) return;

    // Printable character type-ahead when not typing inside the embedded search input
    const isTypingInInput =
      e.target instanceof HTMLInputElement ||
      e.target instanceof HTMLTextAreaElement;
    if (
      !isTypingInInput &&
      e.key.length === 1 &&
      !e.ctrlKey &&
      !e.metaKey &&
      !e.altKey
    ) {
      if (handleTypeaheadKey(e.key)) {
        e.preventDefault();
      }
      return;
    }

    if (!isOpen) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        handleOpen({ stepDirection: 1 });
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        handleOpen({ stepDirection: -1 });
      } else if (e.key === "Enter") {
        e.preventDefault();
        handleOpen();
      }
      return;
    }

    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      handleClose();
      return;
    }

    if (e.key === "ArrowDown") {
      e.preventDefault();
      navigationSourceRef.current = "keyboard";
      setHighlightedIndex((prev) => getNextEnabledIndex(prev, 1));
      return;
    }

    if (e.key === "ArrowUp") {
      e.preventDefault();
      navigationSourceRef.current = "keyboard";
      setHighlightedIndex((prev) => getNextEnabledIndex(prev, -1));
      return;
    }

    if (e.key === "Enter") {
      e.preventDefault();
      if (highlightedIndex >= 0 && highlightedIndex < filteredOptions.length) {
        handleSelect(filteredOptions[highlightedIndex]);
      } else if (highlightedIndex === creatableIndex && showCreatable) {
        handleCreate(trimmedQuery);
      } else if (showCreatable) {
        handleCreate(trimmedQuery);
      } else if (filteredOptions.length === 1) {
        handleSelect(filteredOptions[0]);
      }
    }
  };

  return (
    <div
      ref={containerRef}
      className={`ui-dropdown-wrapper ${className}`.trim()}
      onKeyDown={handleKeyDown}
    >
      {/* Field Label */}
      {label && (
        <label htmlFor={dropdownId} className="ui-dropdown-label">
          {icon && <span className="ui-dropdown-label-icon">{icon}</span>}
          {label}
        </label>
      )}

      {/* Trigger Button */}
      <button
        ref={triggerRef}
        id={dropdownId}
        type="button"
        role="combobox"
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        disabled={disabled}
        onClick={handleToggle}
        className={`ui-dropdown-trigger ${isOpen ? "open" : ""} ${triggerClassName}`.trim()}
      >
        {renderTrigger ? (
          renderTrigger(selectedOption, isOpen)
        ) : (
          <div className="ui-dropdown-trigger-content">
            {selectedOption?.icon && (
              <span className="ui-dropdown-trigger-icon">
                {selectedOption.icon}
              </span>
            )}
            {selectedOption?.color && (
              <span
                className="ui-dropdown-color-dot"
                style={{ backgroundColor: selectedOption.color }}
              />
            )}
            {selectedOption ? (
              <span className="ui-dropdown-trigger-label">
                {selectedOption.label}
              </span>
            ) : (
              <span className="ui-dropdown-placeholder">{placeholder}</span>
            )}
            {selectedOption?.badge && (
              <span className="ui-dropdown-trigger-badge">
                {selectedOption.badge}
              </span>
            )}
          </div>
        )}

        <ChevronDown
          size={16}
          className={`ui-dropdown-chevron ${isOpen ? "open" : ""}`}
        />
      </button>

      {/* Dropdown Menu Popover rendered via React Portal in document.body so parent overflow cannot clip it */}
      {isOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={menuRef}
            role="listbox"
            style={menuPosition}
            className={`ui-dropdown-menu ${menuClassName}`.trim()}
          >
            {/* Optional Header Slot */}
            {headerContent && (
              <div className="ui-dropdown-header-slot">{headerContent}</div>
            )}

            {/* Embedded Search Header */}
            {(searchable || creatable) && (
              <div className="ui-dropdown-search-wrapper">
                <Search size={14} className="ui-dropdown-search-icon" />
                <input
                  ref={searchInputRef}
                  type="text"
                  className="ui-dropdown-search-input"
                  placeholder={searchPlaceholder}
                  value={activeQuery}
                  onChange={(e) => handleQueryChange(e.target.value)}
                />
                {activeQuery && (
                  <button
                    type="button"
                    className="ui-dropdown-search-clear"
                    onClick={() => handleQueryChange("")}
                    aria-label="Clear search"
                  >
                    <X size={13} />
                  </button>
                )}
              </div>
            )}

            {/* Scrollable Options List */}
            <div
              ref={optionsListRef}
              className="ui-dropdown-options-list"
              onMouseMove={() => {
                ignoreMouseEnterRef.current = false;
              }}
            >
              {filteredOptions.length === 0 && !showCreatable ? (
                <div className="ui-dropdown-empty">No options found</div>
              ) : (
                filteredOptions.map((opt, idx) => {
                  const isSelected = opt.value === value;
                  const isHighlighted = idx === highlightedIndex;

                  if (renderOption) {
                    return (
                      <div
                        key={String(opt.value)}
                        ref={(el) => {
                          optionRefs.current[idx] = el;
                        }}
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => handleSelect(opt)}
                        onMouseEnter={() => handleOptionMouseEnter(idx)}
                        className={`ui-dropdown-option ${
                          isSelected ? "selected" : ""
                        } ${isHighlighted ? "highlighted" : ""} ${
                          opt.disabled ? "disabled" : ""
                        }`.trim()}
                      >
                        {renderOption(opt, { isSelected, isHighlighted })}
                      </div>
                    );
                  }

                  return (
                    <div
                      key={String(opt.value)}
                      ref={(el) => {
                        optionRefs.current[idx] = el;
                      }}
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => handleSelect(opt)}
                      onMouseEnter={() => handleOptionMouseEnter(idx)}
                      className={`ui-dropdown-option ${
                        isSelected ? "selected" : ""
                      } ${isHighlighted ? "highlighted" : ""} ${
                        opt.disabled ? "disabled" : ""
                      }`.trim()}
                    >
                      <div className="ui-dropdown-option-main">
                        {opt.icon && (
                          <span className="ui-dropdown-option-icon">
                            {opt.icon}
                          </span>
                        )}
                        {opt.color && (
                          <span
                            className="ui-dropdown-color-dot"
                            style={{ backgroundColor: opt.color }}
                          />
                        )}
                        <div className="ui-dropdown-option-text">
                          <span className="ui-dropdown-option-label">
                            {opt.label}
                          </span>
                          {opt.description && (
                            <span className="ui-dropdown-option-desc">
                              {opt.description}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="ui-dropdown-option-meta">
                        {opt.badge && <span>{opt.badge}</span>}
                        {isSelected && (
                          <Check size={14} className="ui-dropdown-check-icon" />
                        )}
                      </div>
                    </div>
                  );
                })
              )}

              {/* Creatable Custom Option */}
              {showCreatable && (
                <div
                  ref={(el) => {
                    optionRefs.current[creatableIndex] = el;
                  }}
                  role="option"
                  aria-selected={false}
                  onClick={() => handleCreate(trimmedQuery)}
                  onMouseEnter={() => handleOptionMouseEnter(creatableIndex)}
                  className={`ui-dropdown-option ui-dropdown-create-option ${
                    highlightedIndex === creatableIndex ? "highlighted" : ""
                  }`.trim()}
                >
                  <div className="ui-dropdown-option-main">
                    <Plus size={14} className="ui-dropdown-create-icon" />
                    <span className="ui-dropdown-option-label">
                      {createOptionLabel
                        ? createOptionLabel(trimmedQuery)
                        : `Add "${trimmedQuery}"`}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Optional Footer Slot */}
            {footerContent && (
              <div className="ui-dropdown-footer-slot">{footerContent}</div>
            )}
          </div>,
          document.body,
        )}

      {/* Hint and Error feedback */}
      {hint && !error && <span className="ui-dropdown-hint">{hint}</span>}
      {error && <span className="ui-dropdown-error">{error}</span>}
    </div>
  );
};

export default Dropdown;
