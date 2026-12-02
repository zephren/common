import React from "react";
import {
  NodeViewWrapper,
  NodeViewContent,
  type ReactNodeViewProps,
} from "@tiptap/react";
import { Checkbox } from "../../../Checkbox";
import "./TaskItemNode.css";

/**
 * Custom TipTap React NodeView for task list items.
 * Renders the shared grayscale Checkbox component alongside editable item content.
 * Toggling a checkbox updates only this item's `checked` attribute without cascading to children.
 */
export const TaskItemNode: React.FC<ReactNodeViewProps> = ({
  node,
  editor,
  updateAttributes,
}) => {
  const checked = Boolean(node.attrs.checked);

  const handleToggle = (nextChecked: boolean) => {
    if (!editor.isEditable) return;
    updateAttributes({ checked: nextChecked });
  };

  return (
    <NodeViewWrapper
      className="ui-task-item"
      data-checked={checked ? "true" : "false"}
    >
      <span
        className="ui-task-item-checkbox"
        contentEditable={false}
        onMouseDown={(e) => {
          // Keep ProseMirror editor selection from jumping when clicking the checkbox
          e.preventDefault();
        }}
      >
        <Checkbox
          checked={checked}
          disabled={!editor.isEditable}
          onChange={handleToggle}
          ariaLabel={`Task item: ${node.textContent || "empty task item"}`}
        />
      </span>
      <NodeViewContent className="ui-task-item-content" />
    </NodeViewWrapper>
  );
};

