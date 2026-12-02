import { mergeAttributes } from "@tiptap/core";
import Mention from "@tiptap/extension-mention";
import { ReactRenderer } from "@tiptap/react";
import type {
  SuggestionKeyDownProps,
  SuggestionProps,
} from "@tiptap/suggestion";
import {
  MentionList,
  type MentionSuggestionItem,
  type MentionListRef,
} from "../components/MentionList";

/**
 * Calculates screen coordinates and repositions the popup element near the typing cursor.
 */
function updatePopupPosition(
  rect: DOMRect | null,
  popupElement: HTMLDivElement | null,
) {
  if (!rect || !popupElement) return;

  const viewportWidth = window.innerWidth;
  const viewportHeight = window.innerHeight;
  const popupEstimatedHeight = 250;
  const popupEstimatedWidth = 280;

  // Position vertically: flip above cursor if not enough room below
  let top = rect.bottom + 4;
  if (
    top + popupEstimatedHeight > viewportHeight &&
    rect.top > popupEstimatedHeight
  ) {
    top = rect.top - popupEstimatedHeight - 4;
  }

  // Position horizontally: keep within screen borders
  const left = Math.max(
    8,
    Math.min(rect.left, viewportWidth - popupEstimatedWidth - 8),
  );

  popupElement.style.position = "fixed";
  popupElement.style.top = `${top}px`;
  popupElement.style.left = `${left}px`;
  popupElement.style.zIndex = "99999";
}

/**
 * Factory for creating suggestion configuration with custom MentionList popup.
 */
export function createMentionSuggestion(
  getItems: (
    query: string,
  ) => Promise<MentionSuggestionItem[]> | MentionSuggestionItem[],
) {
  return {
    char: "@",
    allowSpaces: true,
    allowedPrefixes: [" ", "\n", "\t", "("],
    items: async ({ query }: { query: string }) => {
      const result = await getItems(query);
      return result;
    },
    render: () => {
      let component: ReactRenderer<MentionListRef> | null = null;
      let popupElement: HTMLDivElement | null = null;

      return {
        onStart: (props: SuggestionProps<MentionSuggestionItem>) => {
          component = new ReactRenderer(MentionList, {
            props,
            editor: props.editor,
          });

          if (!props.clientRect) return;

          popupElement = document.createElement("div");
          popupElement.className = "ui-mention-popup-wrapper";
          popupElement.appendChild(component.element);
          document.body.appendChild(popupElement);

          updatePopupPosition(props.clientRect(), popupElement);
        },

        onUpdate: (props: SuggestionProps<MentionSuggestionItem>) => {
          component?.updateProps(props);
          if (props.clientRect && popupElement) {
            updatePopupPosition(props.clientRect(), popupElement);
          }
        },

        onKeyDown: (props: SuggestionKeyDownProps) => {
          if (props.event.key === "Escape") {
            popupElement?.remove();
            component?.destroy();
            popupElement = null;
            component = null;
            return true;
          }

          return component?.ref?.onKeyDown(props.event) ?? false;
        },

        onExit: () => {
          popupElement?.remove();
          component?.destroy();
          popupElement = null;
          component = null;
        },
      };
    },
  };
}

/**
 * Custom TipTap Mention extension.
 * Provides:
 * 1. Atom mention node rendering as a clickable, grayscale pill badge.
 * 2. Suggestion popup integration with MentionList and keyboard navigation.
 * 3. Serialization and deserialization to/from standard Markdown link format: [@Entity](entity://id).
 */
export const CustomMention = Mention.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      id: {
        default: null,
        parseHTML: (element: HTMLElement) => {
          return (
            element.getAttribute("data-id") ||
            element.getAttribute("href")?.replace(/^entity:\/\//, "") ||
            null
          );
        },
        renderHTML: (attributes: Record<string, any>) => {
          if (!attributes.id) return {};
          return { "data-id": attributes.id };
        },
      },
      label: {
        default: null,
        parseHTML: (element: HTMLElement) => {
          const dataLabel = element.getAttribute("data-label");
          if (dataLabel) return dataLabel;
          const text = element.textContent || "";
          return text.startsWith("@") ? text.slice(1) : text || null;
        },
        renderHTML: (attributes: Record<string, any>) => {
          if (!attributes.label) return {};
          return { "data-label": attributes.label };
        },
      },
      mentionSuggestionChar: {
        default: "@",
        parseHTML: (element: HTMLElement) => {
          return element.getAttribute("data-mention-suggestion-char") || "@";
        },
        renderHTML: (attributes: Record<string, any>) => {
          return {
            "data-mention-suggestion-char":
              attributes.mentionSuggestionChar || "@",
          };
        },
      },
    };
  },

  parseHTML() {
    return [
      {
        tag: 'span[data-type="mention"]',
        priority: 1000,
      },
      {
        tag: 'a[href^="entity://"]',
        priority: 1000,
      },
    ];
  },

  renderHTML({ node, HTMLAttributes }) {
    const label = node.attrs.label || node.attrs.id || "";
    return [
      "span",
      mergeAttributes(
        {
          class: "ui-mention-node",
          "data-type": "mention",
          "data-id": node.attrs.id,
          "data-label": label,
          title: `Open ${label}`,
        },
        HTMLAttributes,
      ),
      `@${label}`,
    ];
  },

  addStorage() {
    return {
      markdown: {
        serialize(state: any, node: any) {
          const label = node.attrs.label || "entity";
          const id = node.attrs.id || "";
          state.write(`[@${label}](entity://${id})`);
        },
        parse: {
          updateDOM(element: HTMLElement) {
            // Convert markdown link nodes for entity:// into standard mention spans
            element.querySelectorAll('a[href^="entity://"]').forEach((a) => {
              const href = a.getAttribute("href") || "";
              const id = href.replace(/^entity:\/\//, "");
              const rawText = a.textContent || "";
              const label = rawText.startsWith("@") ? rawText.slice(1) : rawText;

              const span = document.createElement("span");
              span.setAttribute("data-type", "mention");
              span.setAttribute("data-id", id);
              span.setAttribute("data-label", label);
              span.setAttribute("data-mention-suggestion-char", "@");
              span.textContent = `@${label}`;
              a.replaceWith(span);
            });
          },
        },
      },
    };
  },
});

export default CustomMention;
