import React from "react";
import { Inbox, Plus } from "lucide-react";
import { Button } from "../Button";
import "./EmptyState.css";

export interface EmptyStateProps
  extends Omit<React.HTMLAttributes<HTMLDivElement>, "title"> {
  /** Primary heading displayed in the empty state */
  title: React.ReactNode;
  /** Supporting description displayed below the title */
  description?: React.ReactNode;
  /** Icon rendered above the title; defaults to a standard Inbox icon */
  icon?: React.ReactNode;
  /** Label for the primary action button */
  actionLabel?: string;
  /** Callback invoked when the primary action button is clicked */
  onAction?: () => void;
  /** Optional custom action elements rendered below the description; overrides the default action button */
  actions?: React.ReactNode;
  /** Whether to use a more compact layout for nested empty states */
  compact?: boolean;
}

/**
 * Standardized dashed empty state card displayed when a view or container has no items yet.
 */
export const EmptyState: React.FC<EmptyStateProps> = ({
  title,
  description,
  icon,
  actionLabel,
  onAction,
  actions,
  compact = false,
  className = "",
  ...props
}) => {
  return (
    <div
      className={`ui-empty-state ${compact ? "ui-empty-state--compact" : ""} ${className}`.trim()}
      {...props}
    >
      <div className="ui-empty-state-icon" aria-hidden="true">
        {icon ?? <Inbox size={compact ? 36 : 48} />}
      </div>
      <h3 className="ui-empty-state-title">{title}</h3>
      {description && <p className="ui-empty-state-desc">{description}</p>}
      {actions ? (
        <div className="ui-empty-state-actions">{actions}</div>
      ) : (
        actionLabel &&
        onAction && (
          <Button
            variant="primary"
            icon={<Plus size={15} />}
            onClick={onAction}
          >
            {actionLabel}
          </Button>
        )
      )}
    </div>
  );
};
