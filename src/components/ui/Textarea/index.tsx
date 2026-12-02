import React, { forwardRef, useEffect, useRef } from "react";
import "./Textarea.css";

export interface TextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  hint?: string;
  error?: string;
  /** Whether the textarea content should be automatically selected on mount for quick editing */
  autoSelect?: boolean;
}

/**
 * Standardized multi-line text input component matching the grayscale design system.
 */
export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(({
  label,
  hint,
  error,
  id,
  className = "",
  rows = 4,
  autoSelect = false,
  autoFocus,
  ...props
}, forwardedRef) => {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  // Synchronize internal reference with forwarded ref
  const setRef = (node: HTMLTextAreaElement | null) => {
    textareaRef.current = node;
    if (typeof forwardedRef === "function") {
      forwardedRef(node);
    } else if (forwardedRef) {
      (forwardedRef as React.MutableRefObject<HTMLTextAreaElement | null>).current = node;
    }
  };

  // Automatically focus and select textarea text content when autoSelect is true
  useEffect(() => {
    if (autoSelect && textareaRef.current) {
      textareaRef.current.focus();
      textareaRef.current.select();

      // Defer a secondary select call to ensure selection persists after pointer event bubbling
      const timer = setTimeout(() => {
        if (textareaRef.current) {
          textareaRef.current.focus();
          textareaRef.current.select();
        }
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [autoSelect]);

  const textareaId =
    id ||
    (label
      ? `textarea-${label.toLowerCase().replace(/\s+/g, "-")}`
      : undefined);

  return (
    <div className={`ui-textarea-wrapper ${className}`.trim()}>
      {label && (
        <label htmlFor={textareaId} className="ui-label">
          {label}
        </label>
      )}
      <div className="ui-textarea-container">
        <textarea
          ref={setRef}
          id={textareaId}
          rows={rows}
          className="ui-textarea-field"
          autoFocus={autoFocus}
          {...props}
        />
      </div>
      {hint && !error && (
        <span className="ui-textarea-hint">{hint}</span>
      )}
      {error && (
        <span className="ui-textarea-error">{error}</span>
      )}
    </div>
  );
});

Textarea.displayName = "Textarea";


