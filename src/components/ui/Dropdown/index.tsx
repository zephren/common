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
  const searchInputRef = useRef<HTMLInputElement>(null);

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
    setHighlightedIndex(-1);
  };

  // Toggle open state
  const handleToggle = () => {
    if (disabled) return;
    if (!isOpen) {
      updatePosition();
      setIsOpen(true);
      setHighlightedIndex(-1);
    } else {
      handleClose();
    }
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

    if (!isOpen) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Enter") {
        e.preventDefault();
        updatePosition();
        setIsOpen(true);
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
      setHighlightedIndex((prev) => (prev + 1 >= totalItems ? 0 : prev + 1));
      return;
    }

    if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev <= 0 ? totalItems - 1 : prev - 1));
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
            <div ref={optionsListRef} className="ui-dropdown-options-list">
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
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => handleSelect(opt)}
                        onMouseEnter={() => setHighlightedIndex(idx)}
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
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => handleSelect(opt)}
                      onMouseEnter={() => setHighlightedIndex(idx)}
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
                  role="option"
                  aria-selected={false}
                  onClick={() => handleCreate(trimmedQuery)}
                  onMouseEnter={() => setHighlightedIndex(creatableIndex)}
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
