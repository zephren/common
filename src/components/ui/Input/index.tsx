import React, { forwardRef, useEffect, useRef } from "react";
import "./Input.css";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  icon?: React.ReactNode;
  hint?: string;
  error?: string;
  /** Whether the input value should be selected automatically on mount for quick editing */
  autoSelect?: boolean;
}

/**
 * Standardized single-line text input component matching the grayscale design system.
 */
export const Input = forwardRef<HTMLInputElement, InputProps>(({
  label,
  icon,
  hint,
  error,
  id,
  className = "",
  autoSelect = false,
  autoFocus,
  ...props
}, forwardedRef) => {
  const inputRef = useRef<HTMLInputElement | null>(null);

  // Synchronize internal reference with forwarded ref
  const setRef = (node: HTMLInputElement | null) => {
    inputRef.current = node;
    if (typeof forwardedRef === "function") {
      forwardedRef(node);
    } else if (forwardedRef) {
      (forwardedRef as React.MutableRefObject<HTMLInputElement | null>).current = node;
    }
  };

  // Automatically focus and select the input text content when autoSelect is true
  useEffect(() => {
    if (autoSelect && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();

      // Defer a secondary select call to ensure selection persists after pointer event bubbling
      const timer = setTimeout(() => {
        if (inputRef.current) {
          inputRef.current.focus();
          inputRef.current.select();
        }
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [autoSelect]);

  const inputId =
    id ||
    (label ? `input-${label.toLowerCase().replace(/\s+/g, "-")}` : undefined);

  return (
    <div className={`ui-input-wrapper ${className}`.trim()}>
      {label ||
        (label === "" && (
          <label htmlFor={inputId} className="ui-label">
            {label}&nbsp;
          </label>
        ))}
      <div className="ui-input-container">
        {icon && (
          <span
            style={{
              marginRight: 8,
              color: "var(--text-muted)",
              display: "flex",
            }}
          >
            {icon}
          </span>
        )}
        <input
          ref={setRef}
          id={inputId}
          className="ui-input-field"
          autoFocus={autoFocus}
          {...props}
        />
      </div>
      {hint && !error && (
        <span style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
          {hint}
        </span>
      )}
      {error && (
        <span style={{ fontSize: "0.75rem", color: "var(--accent-danger)" }}>
          {error}
        </span>
      )}
    </div>
  );
});

Input.displayName = "Input";

