import React, { useMemo } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkDirective from "remark-directive";
import { visit } from "unist-util-visit";
import "./MarkdownViewer.css";

/**
 * Props passed to custom remark-directive components rendered by MarkdownViewer.
 * Directive attributes (e.g. `{type="note" title="Tip"}`) are forwarded as string props.
 */
export interface MarkdownDirectiveProps {
  children?: React.ReactNode;
  [attribute: string]: unknown;
}

export type MarkdownDirectiveComponent =
  React.ComponentType<MarkdownDirectiveProps>;

export interface MarkdownViewerProps {
  /**
   * Raw markdown string to render.
   */
  content: string;
  /**
   * Map of custom remark-directive names (e.g. `callout` for `:::callout`)
   * to React components that render them.
   */
  directives?: Record<string, MarkdownDirectiveComponent>;
  /**
   * Optional additional react-markdown component overrides.
   */
  components?: Components;
  /**
   * Optional CSS class name for the root container.
   */
  className?: string;
}

interface DirectiveMdastNode {
  type: "containerDirective" | "leafDirective" | "textDirective";
  name: string;
  attributes?: Record<string, string | null | undefined>;
  data?: {
    hName?: string;
    hProperties?: Record<string, unknown>;
  };
}

/**
 * Prefix used for custom HAST tag names so directive names never collide
 * with standard HTML elements.
 */
const DIRECTIVE_TAG_PREFIX = "md-directive-";

/**
 * Remark plugin that bridges registered remark-directive nodes into custom HAST
 * elements so react-markdown can render them with custom React components.
 */
function createRemarkDirectiveBridge(registeredNames: Set<string>) {
  return () => {
    return (tree: unknown) => {
      visit(tree as Parameters<typeof visit>[0], (node: unknown) => {
        const candidate = node as Partial<DirectiveMdastNode>;
        if (
          candidate.type !== "containerDirective" &&
          candidate.type !== "leafDirective" &&
          candidate.type !== "textDirective"
        ) {
          return;
        }

        if (!candidate.name || !registeredNames.has(candidate.name)) {
          return;
        }

        const data = candidate.data ?? (candidate.data = {});
        data.hName = `${DIRECTIVE_TAG_PREFIX}${candidate.name}`;
        data.hProperties = {
          ...(candidate.attributes ?? {}),
        };
      });
    };
  };
}

/**
 * Read-only markdown viewer powered by react-markdown, remark-gfm, and remark-directive.
 * Supports GFM tables/task lists/strikethrough and extensible custom directive syntax.
 */
export const MarkdownViewer: React.FC<MarkdownViewerProps> = ({
  content,
  directives,
  components,
  className = "",
}) => {
  // Build the remark plugin list and merged component map whenever directives change
  const { remarkPlugins, mergedComponents } = useMemo(() => {
    const directiveEntries = Object.entries(directives ?? {});
    const registeredNames = new Set(directiveEntries.map(([name]) => name));

    const directiveComponents: Record<string, MarkdownDirectiveComponent> = {};
    for (const [name, Component] of directiveEntries) {
      directiveComponents[`${DIRECTIVE_TAG_PREFIX}${name}`] = Component;
    }

    return {
      remarkPlugins: [
        remarkGfm,
        remarkDirective,
        createRemarkDirectiveBridge(registeredNames),
      ],
      mergedComponents: {
        ...components,
        ...directiveComponents,
      } as Components,
    };
  }, [directives, components]);

  const containerClassName = ["ui-markdown-viewer", className]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={containerClassName}>
      <ReactMarkdown
        remarkPlugins={remarkPlugins}
        components={mergedComponents}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
};
