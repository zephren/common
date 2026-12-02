import { InputRule, wrappingInputRule } from "@tiptap/core";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import { ReactNodeViewRenderer } from "@tiptap/react";
import taskListPlugin from "markdown-it-task-lists";
import { TaskItemNode } from "../components/TaskItemNode";

const TASK_INPUT_REGEX = /^\s*(\[(?: |x|X)?\])\s$/;

/**
 * Normalizes checkbox marker tokens inside markdown-it list items prior to
 * `markdown-it-task-lists` execution so that:
 * - `- [] text` is treated identically to `- [ ] text`
 * - Bare empty items like `- []`, `- [ ]`, `- [x]`, or `- [X]` (with no trailing text)
 *   are recognized as task list items
 */
function normalizeTaskListMarkers(state: any): void {
  const tokens = state.tokens;
  if (!Array.isArray(tokens)) return;

  for (let i = 2; i < tokens.length; i += 1) {
    const inlineToken = tokens[i];
    const paragraphToken = tokens[i - 1];
    const listItemToken = tokens[i - 2];

    if (
      inlineToken?.type !== "inline" ||
      paragraphToken?.type !== "paragraph_open" ||
      listItemToken?.type !== "list_item_open"
    ) {
      continue;
    }

    const content: string = inlineToken.content || "";
    const firstChild = inlineToken.children?.[0];
    if (!firstChild || firstChild.type !== "text") continue;

    if (content === "[]" || content === "[ ]") {
      inlineToken.content = "[ ] ";
      firstChild.content = "[ ] ";
    } else if (content === "[x]" || content === "[X]") {
      inlineToken.content = `${content} `;
      firstChild.content = `${firstChild.content} `;
    } else if (content.startsWith("[] ")) {
      inlineToken.content = `[ ] ${content.slice(3)}`;
      if (firstChild.content.startsWith("[] ")) {
        firstChild.content = `[ ] ${firstChild.content.slice(3)}`;
      }
    }
  }
}

/**
 * Custom TipTap TaskList extension.
 * Preserves tight list markdown serialization (`- [ ] ` / `- [x] `), registers
 * `markdown-it-task-lists` once per parser instance, and normalizes `- []` syntax.
 */
export const CustomTaskList = TaskList.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      tight: {
        default: true,
        parseHTML: (element: HTMLElement) =>
          element.getAttribute("data-tight") === "true" ||
          !element.querySelector("p"),
        renderHTML: (attributes: Record<string, any>) =>
          attributes.tight
            ? { class: "tight", "data-tight": "true" }
            : {},
      },
    };
  },

  addStorage() {
    return {
      markdown: {
        serialize(this: any, state: any, node: any) {
          const marker =
            this.editor?.storage?.markdown?.options?.bulletListMarker || "-";
          state.renderList(node, "  ", () => `${marker} `);
        },
        parse: {
          setup(markdownit: any) {
            if (markdownit.__taskListPluginInstalled) {
              return;
            }
            markdownit.__taskListPluginInstalled = true;
            markdownit.use(taskListPlugin);
            markdownit.core.ruler.before(
              "github-task-lists",
              "normalize_task_list_markers",
              normalizeTaskListMarkers,
            );
          },
          updateDOM(element: HTMLElement) {
            element.querySelectorAll(".contains-task-list").forEach((list) => {
              list.setAttribute("data-type", "taskList");
            });
          },
        },
      },
    };
  },
});

/**
 * Custom TipTap TaskItem extension.
 * Renders each task item using the shared grayscale Checkbox component,
 * supports nested indentation, and handles `- [] ` / `- [ ] ` input rules cleanly.
 */
export const CustomTaskItem = TaskItem.extend({
  addNodeView() {
    return ReactNodeViewRenderer(TaskItemNode, {
      as: "li",
      attrs: ({ node }) => ({
        "data-type": "taskItem",
        "data-checked": node.attrs.checked ? "true" : "false",
      }),
    });
  },

  addInputRules() {
    return [
      // Convert a bullet list item into a task item when typing `[ ] `, `[] `, or `[x] ` at its start
      new InputRule({
        find: TASK_INPUT_REGEX,
        handler: ({ state, range, match, chain }) => {
          const { $from } = state.selection;
          if ($from.depth < 3) return null;

          const parentListItem = $from.node($from.depth - 1);
          const parentList = $from.node($from.depth - 2);
          const isAtParagraphStart = range.from === $from.start();

          if (
            !isAtParagraphStart ||
            parentListItem.type.name !== "listItem" ||
            (parentList.type.name !== "bulletList" &&
              parentList.type.name !== "orderedList")
          ) {
            return null;
          }

          const checked = match[1].toLowerCase() === "[x]";
          chain()
            .deleteRange(range)
            .liftListItem("listItem")
            .toggleTaskList()
            .updateAttributes(this.name, { checked })
            .run();
        },
      }),
      // Standard wrapping input rule when typing `[ ] `, `[] `, or `[x] ` in a paragraph
      wrappingInputRule({
        find: TASK_INPUT_REGEX,
        type: this.type,
        getAttributes: (match) => ({
          checked: match[1].toLowerCase() === "[x]",
        }),
      }),
    ];
  },

  addStorage() {
    return {
      markdown: {
        serialize(state: any, node: any) {
          const check = node.attrs.checked ? "[x]" : "[ ]";
          state.write(`${check} `);
          state.renderContent(node);
        },
        parse: {
          updateDOM(element: HTMLElement) {
            element.querySelectorAll(".task-list-item").forEach((item) => {
              const input = item.querySelector("input");
              item.setAttribute("data-type", "taskItem");
              if (input) {
                item.setAttribute("data-checked", String(input.checked));
                input.remove();
              }

              // Remove stray whitespace/NBSP text node left behind on empty task items
              if (
                item.childNodes.length === 1 &&
                item.firstChild?.nodeType === Node.TEXT_NODE &&
                /^[\s\u00a0]*$/.test(item.firstChild.textContent || "")
              ) {
                item.firstChild.textContent = "";
              }
            });
          },
        },
      },
    };
  },
});
