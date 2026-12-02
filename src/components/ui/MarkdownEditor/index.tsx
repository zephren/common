import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
} from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import { Extension, type Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import Paragraph from "@tiptap/extension-paragraph";
import HardBreak from "@tiptap/extension-hard-break";
import { Markdown } from "tiptap-markdown";
import {
  Heading1,
  Heading2,
  Heading3,
  Bold,
  Italic,
  List,
  ListOrdered,
  ListTodo,
  Quote,
  Code,
} from "lucide-react";
import { CustomMention, createMentionSuggestion } from "./extensions/Mention";
import { CustomTaskList, CustomTaskItem } from "./extensions/TaskList";
import type { MentionSuggestionItem } from "./components/MentionList";
import "./MarkdownEditor.css";

export type { MentionSuggestionItem };

export interface MarkdownEditorHandle {
  focus: () => void;
}

export interface MarkdownEditorProps {
  id?: string;
  label?: string;
  value: string;
  onChange: (markdown: string) => void;
  hint?: string;
  error?: string;
  disabled?: boolean;
  className?: string;
  mentionItems?:
    | MentionSuggestionItem[]
    | ((
        query: string,
      ) => Promise<MentionSuggestionItem[]> | MentionSuggestionItem[]);
  onMentionClick?: (id: string) => void;
  deletedMentionIds?: string[];
  autoFocus?: boolean;
  hideToolbar?: boolean;
}

/**
 * Configuration item contract for toolbar formatting actions.
 */
interface IToolbarItem {
  id: string;
  title: string;
  icon: React.ReactNode;
  action: (editor: ReturnType<typeof useEditor>) => void;
  isActive: (editor: ReturnType<typeof useEditor>) => boolean;
}

/**
 * Toolbar items configuration.
 * Adheres to rule: when rendering 3 or more items, iterate over configuration.
 */
const TOOLBAR_ITEMS: IToolbarItem[] = [
  {
    id: "h1",
    title: "Heading 1 (# )",
    icon: <Heading1 size={15} />,
    action: (editor) =>
      editor?.chain().focus().toggleHeading({ level: 1 }).run(),
    isActive: (editor) => Boolean(editor?.isActive("heading", { level: 1 })),
  },
  {
    id: "h2",
    title: "Heading 2 (## )",
    icon: <Heading2 size={15} />,
    action: (editor) =>
      editor?.chain().focus().toggleHeading({ level: 2 }).run(),
    isActive: (editor) => Boolean(editor?.isActive("heading", { level: 2 })),
  },
  {
    id: "h3",
    title: "Heading 3 (### )",
    icon: <Heading3 size={15} />,
    action: (editor) =>
      editor?.chain().focus().toggleHeading({ level: 3 }).run(),
    isActive: (editor) => Boolean(editor?.isActive("heading", { level: 3 })),
  },
  {
    id: "bold",
    title: "Bold (**text**)",
    icon: <Bold size={15} />,
    action: (editor) => editor?.chain().focus().toggleBold().run(),
    isActive: (editor) => Boolean(editor?.isActive("bold")),
  },
  {
    id: "italic",
    title: "Italic (*text*)",
    icon: <Italic size={15} />,
    action: (editor) => editor?.chain().focus().toggleItalic().run(),
    isActive: (editor) => Boolean(editor?.isActive("italic")),
  },
  {
    id: "bullet-list",
    title: "Bullet List (- )",
    icon: <List size={15} />,
    action: (editor) => editor?.chain().focus().toggleBulletList().run(),
    isActive: (editor) => Boolean(editor?.isActive("bulletList")),
  },
  {
    id: "ordered-list",
    title: "Ordered List (1. )",
    icon: <ListOrdered size={15} />,
    action: (editor) => editor?.chain().focus().toggleOrderedList().run(),
    isActive: (editor) => Boolean(editor?.isActive("orderedList")),
  },
  {
    id: "task-list",
    title: "Task List (- [ ] )",
    icon: <ListTodo size={15} />,
    action: (editor) => editor?.chain().focus().toggleTaskList().run(),
    isActive: (editor) => Boolean(editor?.isActive("taskList")),
  },
  {
    id: "blockquote",
    title: "Blockquote (> )",
    icon: <Quote size={15} />,
    action: (editor) => editor?.chain().focus().toggleBlockquote().run(),
    isActive: (editor) => Boolean(editor?.isActive("blockquote")),
  },
  {
    id: "code-block",
    title: "Code Block (```)",
    icon: <Code size={15} />,
    action: (editor) => editor?.chain().focus().toggleCodeBlock().run(),
    isActive: (editor) => Boolean(editor?.isActive("codeBlock")),
  },
];

/**
 * Returns the innermost list item node type enclosing the current cursor selection.
 * Walking from the deepest ancestor upward ensures mixed nested lists (e.g. a taskList
 * inside a bulletList or vice versa) indent and outdent the active inner item.
 */
function getActiveListItemType(editor: Editor): "taskItem" | "listItem" | null {
  const { $from } = editor.state.selection;
  for (let depth = $from.depth; depth > 0; depth -= 1) {
    const name = $from.node(depth).type.name;
    if (name === "taskItem" || name === "listItem") {
      return name;
    }
  }
  return null;
}

/**
 * Custom keyboard navigation extension for the Markdown editor.
 * Ensures Tab and Shift-Tab ALWAYS stay within the editor:
 * - In lists (bullet, ordered, or task): indents / outdents the innermost list item.
 * - Elsewhere: inserts two spaces (standard Markdown indentation).
 * Never permits the Tab key to blur or advance focus to the next input.
 */
const EditorKeymapExtension = Extension.create({
  name: "editorKeymap",
  priority: 1000,
  addKeyboardShortcuts() {
    return {
      Tab: () => {
        const activeListItemType = getActiveListItemType(this.editor);
        if (activeListItemType) {
          this.editor.commands.sinkListItem(activeListItemType);
          return true;
        }

        // Anywhere else in the editor, insert 2 spaces for indentation
        this.editor.commands.insertContent("  ");
        return true;
      },
      "Shift-Tab": () => {
        const activeListItemType = getActiveListItemType(this.editor);
        if (activeListItemType) {
          this.editor.commands.liftListItem(activeListItemType);
          return true;
        }

        // Everywhere else, consume Shift-Tab to keep focus inside the editor
        return true;
      },
    };
  },
});

/**
 * Custom Paragraph extension for TipTap that preserves empty lines / paragraphs.
 * By default, tiptap-markdown uses prosemirror-markdown's serializer which completely drops
 * empty paragraph nodes during serialization, and markdown-it collapses multiple newlines.
 *
 * This extension:
 * 1. Serializes empty paragraphs as non-breaking space markers ("&nbsp;") so that intentional blank lines
 *    are represented in the markdown output and persist upon saving.
 * 2. Pre-processes markdown during parsing to recognize intentional extra blank lines and convert them to &nbsp; blocks.
 * 3. Normalizes DOM nodes during parsing so that &nbsp; paragraphs turn into clean, empty <p></p> nodes,
 *    allowing natural cursor placement, typing without stray spaces, and standard backspace behavior.
 */
const CustomParagraph = Paragraph.extend({
  addStorage() {
    return {
      markdown: {
        serialize(state: any, node: any, parent: any) {
          // Check if paragraph has any non-text child nodes (e.g. mentions, atom nodes)
          let hasNonTextChild = false;
          node.forEach((child: any) => {
            if (!child.isText) {
              hasNonTextChild = true;
            }
          });

          // Check if paragraph is genuinely empty
          const isEmpty =
            !hasNonTextChild &&
            (node.childCount === 0 ||
              node.textContent === "" ||
              node.textContent === "\u00a0" ||
              node.textContent.trim() === "");

          // If the entire document is just a single empty paragraph (blank document),
          // do not output markers so the serialized markdown remains an empty string.
          if (
            parent.type?.name === "doc" &&
            parent.childCount === 1 &&
            isEmpty
          ) {
            return;
          }

          // For an empty sole paragraph inside a taskItem, omit "&nbsp;" so empty tasks
          // serialize cleanly as "- [ ] " / "- [x] " instead of "- [ ] &nbsp;".
          if (
            parent.type?.name === "taskItem" &&
            parent.childCount === 1 &&
            isEmpty
          ) {
            state.closeBlock(node);
            return;
          }

          if (isEmpty) {
            // Write non-breaking space marker to represent the empty paragraph in markdown
            state.write("&nbsp;");
            state.closeBlock(node);
          } else {
            state.renderInline(node);
            state.closeBlock(node);
          }
        },
        parse: {
          setup(markdownit: any) {
            // Prevent duplicate registration of the newline normalization rule
            if (markdownit.__preserveNewlinesPluginInstalled) {
              return;
            }
            markdownit.__preserveNewlinesPluginInstalled = true;

            markdownit.core.ruler.before(
              "normalize",
              "preserve_empty_lines",
              (state: any) => {
                if (!state.src || !state.src.trim()) return;

                // Normalize Windows CRLF line endings to LF
                const normalized = state.src.replace(/\r\n/g, "\n");

                // Split on fenced code blocks so code block internal newlines are preserved as-is
                const parts = normalized.split(/(```[\s\S]*?```)/g);
                state.src = parts
                  .map((part: string, index: number) => {
                    // Odd indices are fenced code blocks
                    if (index % 2 === 1) return part;

                    let res = part;
                    // Handle leading 2+ newlines (blank lines before content)
                    res = res.replace(/^\n{2,}/, (match: string) => {
                      return (
                        Array(match.length - 1)
                          .fill("&nbsp;")
                          .join("\n\n") + "\n\n"
                      );
                    });
                    // Handle 3+ consecutive newlines between blocks (each extra \n is an empty paragraph)
                    res = res.replace(/\n{3,}/g, (match: string) => {
                      const extra = match.length - 2;
                      return (
                        "\n\n" +
                        Array(extra).fill("&nbsp;").join("\n\n") +
                        "\n\n"
                      );
                    });
                    // Handle trailing 2+ newlines (blank lines after content)
                    res = res.replace(/\n{2,}$/, (match: string) => {
                      return (
                        "\n\n" +
                        Array(match.length - 1)
                          .fill("&nbsp;")
                          .join("\n\n")
                      );
                    });
                    return res;
                  })
                  .join("");
              },
            );
          },
          updateDOM(element: HTMLElement) {
            // Convert paragraphs containing only &nbsp; or non-breaking spaces into truly empty paragraphs
            element.querySelectorAll("p").forEach((p) => {
              // If paragraph has any child elements (e.g. mention spans), do not clear it
              if (p.children.length > 0) {
                return;
              }
              if (
                p.textContent === "\u00a0" ||
                p.innerHTML === "&nbsp;" ||
                p.textContent?.trim() === ""
              ) {
                p.innerHTML = "";
              }
            });
          },
        },
      },
    };
  },
});

/**
 * Custom HardBreak extension for TipTap that preserves consecutive hard breaks (Shift+Enter).
 * Default tiptap-markdown skips consecutive hard breaks because of a child type equality check.
 */
const CustomHardBreak = HardBreak.extend({
  addStorage() {
    return {
      markdown: {
        serialize(state: any, _node: any, parent: any, index: number) {
          // If hardBreak is at the end of the block, append &nbsp; to prevent CommonMark
          // from treating the trailing backslash before \n\n as a literal backslash.
          const isAtEnd = index === parent.childCount - 1;
          if (isAtEnd) {
            state.write("\\\n&nbsp;");
          } else {
            state.write("\\\n");
          }
        },
        parse: {
          // Handled by markdown-it
        },
      },
    };
  },
});

/**
 * Standardized TipTap Markdown Editor component.
 * Converts markdown string into TipTap ProseMirror document structure on render,
 * and converts TipTap structure back into markdown string before persistence.
 */
export const MarkdownEditor = forwardRef<
  MarkdownEditorHandle,
  MarkdownEditorProps
>(
  (
    {
      id,
      label,
      value,
      onChange,
      hint,
      error,
      disabled = false,
      className = "",
      mentionItems,
      onMentionClick,
      deletedMentionIds = [],
      autoFocus = false,
      hideToolbar = false,
    },
    ref,
  ) => {
    const editorId =
      id ||
      (label
        ? `markdown-editor-${label.toLowerCase().replace(/\s+/g, "-")}`
        : "markdown-editor");

    const contentContainerRef = useRef<HTMLDivElement>(null);

    // Keep fresh references for dynamic items and click handlers
    const mentionItemsRef = useRef(mentionItems);
    useEffect(() => {
      mentionItemsRef.current = mentionItems;
    }, [mentionItems]);

    const onMentionClickRef = useRef(onMentionClick);
    useEffect(() => {
      onMentionClickRef.current = onMentionClick;
    }, [onMentionClick]);

    const deletedMentionIdsRef = useRef<Set<string>>(
      new Set(deletedMentionIds),
    );
    useEffect(() => {
      deletedMentionIdsRef.current = new Set(deletedMentionIds);
    }, [deletedMentionIds]);

    /**
     * Synchronizes visual deleted status on inline mention DOM pills.
     */
    const syncDeletedMentionNodes = () => {
      const container = contentContainerRef.current;
      if (!container) return;
      const deletedSet = deletedMentionIdsRef.current;
      const mentionNodes = container.querySelectorAll('[data-type="mention"]');
      mentionNodes.forEach((node) => {
        const entityId = node.getAttribute("data-id");
        if (entityId && deletedSet.has(entityId)) {
          node.classList.add("ui-mention-node--deleted");
          node.setAttribute("data-deleted", "true");
        } else {
          node.classList.remove("ui-mention-node--deleted");
          node.removeAttribute("data-deleted");
        }
      });
    };

    // Initialize TipTap editor instance
    const editor = useEditor({
      autofocus: autoFocus ? "all" : false,
      extensions: [
        StarterKit.configure({
          heading: { levels: [1, 2, 3] },
          paragraph: false,
          hardBreak: false,
        }),
        CustomParagraph,
        CustomHardBreak,
        CustomTaskList,
        CustomTaskItem.configure({
          nested: true,
        }),
        CustomMention.configure({
          suggestion: createMentionSuggestion(async (query: string) => {
            const current = mentionItemsRef.current;
            if (typeof current === "function") {
              return await current(query);
            }
            if (Array.isArray(current)) {
              const normalized = query.toLowerCase().trim();
              if (!normalized) return current;
              return current.filter((item) => {
                const labelMatch = item.label
                  .toLowerCase()
                  .includes(normalized);
                const sublabelMatch = item.sublabel
                  ?.toLowerCase()
                  .includes(normalized);
                return Boolean(labelMatch || sublabelMatch);
              });
            }
            return [];
          }),
        }),
        Markdown.configure({
          html: false,
          tightLists: true,
          bulletListMarker: "-",
        }),
        EditorKeymapExtension,
      ],
      editorProps: {
        handleClick: (_view, _pos, event) => {
          const target = (event.target as HTMLElement)?.closest(
            '[data-type="mention"]',
          );
          if (target) {
            const entityId = target.getAttribute("data-id");
            if (entityId && onMentionClickRef.current) {
              event.preventDefault();
              onMentionClickRef.current(entityId);
              return true;
            }
          }
          return false;
        },
      },
      // TipTap-markdown parses the markdown string into ProseMirror nodes automatically
      content: value || "",
      editable: !disabled,
      onCreate: () => {
        syncDeletedMentionNodes();
      },
      onUpdate: ({ editor: currentEditor }) => {
        // Serialize TipTap structure to markdown string on every change
        const markdownOutput = (
          currentEditor.storage as any
        ).markdown.getMarkdown();
        onChange(markdownOutput);
        syncDeletedMentionNodes();
      },
    });

    // Handle click on editor container to focus editor or navigate mention
    const handleContentClick = (e: React.MouseEvent) => {
      const htmlTarget = e.target as HTMLElement;
      const target = htmlTarget.closest('[data-type="mention"]');
      if (target) {
        const entityId = target.getAttribute("data-id");
        if (entityId && onMentionClickRef.current) {
          e.preventDefault();
          e.stopPropagation();
          onMentionClickRef.current(entityId);
          return;
        }
      }
      if (htmlTarget.closest(".ui-task-item-checkbox")) {
        return;
      }
      editor?.commands.focus();
    };

    // Synchronize incoming markdown value changes if they differ from current editor state
    useEffect(() => {
      if (!editor) return;
      const currentMarkdown = (editor.storage as any).markdown.getMarkdown();
      if (value !== currentMarkdown && !editor.isFocused) {
        // Load updated markdown content into the TipTap document structure
        editor.commands.setContent(value || "", { emitUpdate: false });
      }
      syncDeletedMentionNodes();
    }, [value, editor, deletedMentionIds]);

    // Expose imperative focus control so parent components can move focus into the editor
    useImperativeHandle(
      ref,
      () => ({
        focus: () => {
          editor?.commands.focus();
        },
      }),
      [editor],
    );

    // Synchronize disabled editable status without emitting a synthetic document update
    useEffect(() => {
      if (!editor) return;
      if (editor.options.editable !== !disabled) {
        editor.setEditable(!disabled, false);
      }
    }, [disabled, editor]);

    return (
      <div className={`ui-markdown-editor-wrapper ${className}`.trim()}>
        {label && (
          <label htmlFor={editorId} className="ui-label">
            {label}
          </label>
        )}

        <div
          className={`ui-markdown-editor-container ${disabled ? "disabled" : ""}`}
        >
          {/* Formatting Toolbar */}
          {!hideToolbar && (
            <div
              className="ui-markdown-toolbar"
              role="toolbar"
              aria-label="Formatting options"
            >
              {TOOLBAR_ITEMS.map((item) => {
                const active = item.isActive(editor);
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`ui-markdown-toolbar-btn ${active ? "active" : ""}`}
                    title={item.title}
                    aria-label={item.title}
                    disabled={disabled || !editor}
                    onClick={() => item.action(editor)}
                  >
                    {item.icon}
                  </button>
                );
              })}
            </div>
          )}

          {/* Editor ProseMirror Content Area */}
          <div
            ref={contentContainerRef}
            id={editorId}
            className="ui-markdown-content"
            onClick={handleContentClick}
          >
            <EditorContent editor={editor} />
          </div>
        </div>

        {hint && !error && <span className="ui-markdown-hint">{hint}</span>}
        {error && <span className="ui-markdown-error">{error}</span>}
      </div>
    );
  },
);

MarkdownEditor.displayName = "MarkdownEditor";
