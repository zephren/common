import React, {
  useState,
  useRef,
  useEffect,
  useLayoutEffect,
  useId,
  useCallback,
} from "react";
import { createPortal } from "react-dom";
import { MoreVertical } from "lucide-react";
import { Button } from "../Button";
import "./ThreeDotMenu.css";

// Use layout effect on client to calculate positions before browser paint, fallback for SSR
const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

/**
 * Interface representing an individual action item within the 3-dot dropdown menu.
 */
export interface ThreeDotMenuItem {
  /** Optional unique identifier for tracking */
  id?: string;
  /** Visible label text for the action item */
  label: string;
  /** Optional leading Lucide icon */
  icon?: React.ReactNode;
  /** Action handler invoked when this item is clicked */
  onClick: (e: React.MouseEvent<HTMLButtonElement>) => void;
  /** Visual variant (standard grayscale or danger accent) */
  variant?: "default" | "danger";
  /** Whether this menu item is disabled */
  disabled?: boolean;
}

/**
 * Properties for configuring the ThreeDotMenu component.
 */
export interface ThreeDotMenuProps {
  /** List of menu action items to display */
  items: ThreeDotMenuItem[];
  /** Accessible label describing the button action (defaults to "More options") */
  ariaLabel?: string;
  /** Standard button size variant (defaults to standard size "md") */
  size?: "sm" | "md" | "lg";
  /** Alignment of the popover menu relative to the trigger button ("right" or "left") */
  align?: "left" | "right";
  /** Optional custom trigger icon (defaults to MoreVertical) */
  icon?: React.ReactNode;
  /** Optional trigger button variant (defaults to "ghost") */
  triggerVariant?: "ghost" | "secondary" | "outline";
  /** Additional CSS class name for the outer wrapper */
  className?: string;
  /** Additional CSS class name for the floating menu popover */
  menuClassName?: string;
  /** Whether the menu trigger button is disabled */
  disabled?: boolean;
  /** Optional HTML element id */
  id?: string;
}

/**
 * Standard 3-dot dropdown menu component for displaying contextual actions.
 * Renders the floating popover menu into document.body via React Portals.
 * This guarantees the dropdown is never clipped or hidden by any parent element's
 * overflow rules (such as Card overflow:hidden, modals, or scroll containers).
 */
export const ThreeDotMenu: React.FC<ThreeDotMenuProps> = ({
  items,
  ariaLabel = "More options",
  size = "md",
  align = "right",
  icon,
  triggerVariant = "ghost",
  className = "",
  menuClassName = "",
  disabled = false,
  id,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [menuPosition, setMenuPosition] = useState<React.CSSProperties>({});
  const containerRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const generatedId = useId();
  const menuId = id || `three-dot-menu-${generatedId}`;

  // Calculate viewport coordinates relative to trigger so it floats freely in document.body
  const updatePosition = useCallback(() => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const menuEl = menuRef.current;
    const menuHeight = menuEl ? menuEl.offsetHeight : items.length * 36 + 10;
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;

    // Flip upwards if there is not enough space below and more space exists above
    const showAbove = spaceBelow < menuHeight && spaceAbove > spaceBelow;

    const nextStyle: React.CSSProperties = {
      position: "fixed",
      zIndex: 9999,
    };

    if (showAbove) {
      nextStyle.bottom = `${window.innerHeight - rect.top + 4}px`;
    } else {
      nextStyle.top = `${rect.bottom + 4}px`;
    }

    if (align === "left") {
      nextStyle.left = `${rect.left}px`;
    } else {
      nextStyle.right = `${window.innerWidth - rect.right}px`;
    }

    setMenuPosition(nextStyle);
  }, [align, items.length]);

  // Ensure positioning is immediately computed upon opening before paint
  useIsomorphicLayoutEffect(() => {
    if (isOpen) {
      updatePosition();
    }
  }, [isOpen, updatePosition]);

  // Re-adjust coordinates on scroll or resize so the menu remains attached to the trigger
  useEffect(() => {
    if (!isOpen) return;

    window.addEventListener("scroll", updatePosition, true);
    window.addEventListener("resize", updatePosition);

    return () => {
      window.removeEventListener("scroll", updatePosition, true);
      window.removeEventListener("resize", updatePosition);
    };
  }, [isOpen, updatePosition]);

  // Close the dropdown popover when a click or tap occurs outside the component
  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node;
      // Do not dismiss if clicking inside the trigger container or the portaled menu
      if (
        (containerRef.current && containerRef.current.contains(target)) ||
        (menuRef.current && menuRef.current.contains(target))
      ) {
        return;
      }
      setIsOpen(false);
    };

    // Close the dropdown popover when the user presses Escape
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("touchstart", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("touchstart", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  // Toggle the popover state unless disabled or empty
  const handleToggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!disabled && items.length > 0) {
      updatePosition();
      setIsOpen((prev) => !prev);
    }
  };

  // Trigger item action and dismiss the popover
  const handleItemClick = (
    e: React.MouseEvent<HTMLButtonElement>,
    item: ThreeDotMenuItem,
  ) => {
    e.stopPropagation();
    if (!item.disabled) {
      setIsOpen(false);
      item.onClick(e);
    }
  };

  // Determine icon size based on standard button size
  const defaultIconSize = size === "sm" ? 14 : size === "lg" ? 18 : 16;
  const triggerIcon = icon || <MoreVertical size={defaultIconSize} />;

  return (
    <div
      ref={containerRef}
      id={menuId}
      className={`ui-three-dot-menu ${className}`.trim()}
    >
      {/* 3-Dot Trigger Button using shared Button component */}
      <Button
        variant={triggerVariant}
        size={size}
        icon={triggerIcon}
        disabled={disabled || items.length === 0}
        aria-label={ariaLabel}
        aria-haspopup="true"
        aria-expanded={isOpen}
        onClick={handleToggle}
        className={`ui-three-dot-menu-trigger ${
          isOpen ? "ui-three-dot-menu-trigger--active" : ""
        }`.trim()}
      />

      {/* Floating Dropdown Actions Popover rendered via React Portal in document.body */}
      {isOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            aria-orientation="vertical"
            style={menuPosition}
            className={`ui-three-dot-menu-dropdown ui-three-dot-menu-dropdown--align-${align} ${menuClassName}`.trim()}
          >
            {items.map((item, index) => (
              <Button
                key={item.id || `${item.label}-${index}`}
                variant="ghost"
                size={size}
                icon={item.icon}
                disabled={item.disabled}
                className={`ui-three-dot-menu-item ${
                  item.variant === "danger"
                    ? "ui-three-dot-menu-item--danger"
                    : ""
                }`.trim()}
                onClick={(e) => handleItemClick(e, item)}
                role="menuitem"
              >
                {item.label}
              </Button>
            ))}
          </div>,
          document.body,
        )}
    </div>
  );
};

export default ThreeDotMenu;
