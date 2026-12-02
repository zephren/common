import React, {
  useState,
  useEffect,
  useImperativeHandle,
  forwardRef,
  useRef,
} from "react";
import { Tag } from "lucide-react";
import "./MentionList.css";

/**
 * Contract for individual mention suggestion item.
 */
export interface MentionSuggestionItem {
  id: string;
  label: string;
  sublabel?: string;
  icon?: React.ReactNode;
}

/**
 * Properties passed to the MentionList component from TipTap suggestion renderer.
 */
export interface MentionListProps {
  items: MentionSuggestionItem[];
  command: (item: MentionSuggestionItem) => void;
}

/**
 * Imperative handle interface for keyboard interactions dispatched by TipTap suggestion plugin.
 */
export interface MentionListRef {
  onKeyDown: (event: KeyboardEvent) => boolean;
}

/**
 * Dropdown list component for TipTap entity mentions.
 * Displays matching entity items, highlights currently selected item,
 * and handles keyboard navigation (ArrowUp, ArrowDown, Enter, Tab).
 */
export const MentionList = forwardRef<MentionListRef, MentionListProps>(
  ({ items, command }, ref) => {
    const [selectedIndex, setSelectedIndex] = useState(0);
    const containerRef = useRef<HTMLDivElement>(null);

    // Reset selection index whenever the items list changes
    useEffect(() => {
      setSelectedIndex(0);
    }, [items]);

    // Ensure selected item stays scrolled into view
    useEffect(() => {
      if (!containerRef.current) return;
      const selectedEl = containerRef.current.querySelector(
        ".ui-mention-list-item.selected",
      ) as HTMLElement | null;
      if (selectedEl) {
        selectedEl.scrollIntoView({ block: "nearest" });
      }
    }, [selectedIndex]);

    // Clean payload command helper ensuring only primitive attributes reach ProseMirror node attrs
    const selectItem = (item: MentionSuggestionItem) => {
      command({
        id: item.id,
        label: item.label,
      });
    };

    // Handle keyboard navigation from parent TipTap suggestion lifecycle
    useImperativeHandle(ref, () => ({
      onKeyDown: (event: KeyboardEvent): boolean => {
        if (event.key === "ArrowUp") {
          setSelectedIndex((prev) =>
            items.length > 0 ? (prev - 1 + items.length) % items.length : 0,
          );
          return true;
        }

        if (event.key === "ArrowDown") {
          setSelectedIndex((prev) =>
            items.length > 0 ? (prev + 1) % items.length : 0,
          );
          return true;
        }

        if (event.key === "Enter" || event.key === "Tab") {
          if (items.length > 0 && items[selectedIndex]) {
            selectItem(items[selectedIndex]);
            return true;
          }
          return false;
        }

        return false;
      },
    }));

    if (items.length === 0) {
      return (
        <div className="ui-mention-list-container" ref={containerRef}>
          <div className="ui-mention-list-empty">
            No matching entities found
          </div>
        </div>
      );
    }

    return (
      <div className="ui-mention-list-container" ref={containerRef}>
        {items.map((item, index) => {
          const isSelected = index === selectedIndex;
          return (
            <button
              key={item.id}
              type="button"
              className={`ui-mention-list-item ${isSelected ? "selected" : ""}`}
              onMouseDown={(e) => {
                // Prevent mouse click from stealing focus from editor before selection solidifies
                e.preventDefault();
              }}
              onClick={() => selectItem(item)}
              onMouseEnter={() => setSelectedIndex(index)}
            >
              <div className="ui-mention-item-main">
                <span className="ui-mention-item-icon">
                  {item.icon || <Tag size={14} />}
                </span>
                <span className="ui-mention-item-label">{item.label}</span>
              </div>
              {item.sublabel && (
                <span className="ui-mention-item-sublabel">
                  {item.sublabel}
                </span>
              )}
            </button>
          );
        })}
      </div>
    );
  },
);

MentionList.displayName = "MentionList";

export default MentionList;
