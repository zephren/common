import React, { forwardRef, useEffect, useRef } from 'react';
import { Check, Minus } from 'lucide-react';
import './Checkbox.css';

export interface CheckboxProps {
  id?: string;
  checked?: boolean;
  indeterminate?: boolean;
  onChange?: (checked: boolean) => void;
  label?: React.ReactNode;
  disabled?: boolean;
  className?: string;
  style?: React.CSSProperties;
  boxStyle?: React.CSSProperties;
  labelStyle?: React.CSSProperties;
  ariaLabel?: string;
  title?: string;
  onClick?: (e: React.MouseEvent<HTMLLabelElement>) => void;
}

export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(
  (
    {
      id,
      checked = false,
      indeterminate = false,
      onChange,
      label,
      disabled = false,
      className = '',
      style,
      boxStyle,
      labelStyle,
      ariaLabel,
      title,
      onClick,
    },
    ref
  ) => {
    const internalRef = useRef<HTMLInputElement>(null);
    const inputRef = (ref as React.RefObject<HTMLInputElement>) || internalRef;

    useEffect(() => {
      if (inputRef && 'current' in inputRef && inputRef.current) {
        inputRef.current.indeterminate = indeterminate;
      }
    }, [indeterminate, inputRef]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      if (disabled) return;
      onChange?.(e.target.checked);
    };

    const containerClasses = [
      'ui-checkbox',
      disabled ? 'ui-checkbox-disabled' : '',
      checked ? 'ui-checkbox-checked' : '',
      indeterminate ? 'ui-checkbox-indeterminate' : '',
      className,
    ]
      .filter(Boolean)
      .join(' ');

    const boxClasses = [
      'ui-checkbox-box',
      checked ? 'is-checked' : '',
      indeterminate ? 'is-indeterminate' : '',
      disabled ? 'is-disabled' : '',
    ]
      .filter(Boolean)
      .join(' ');

    return (
      <label
        htmlFor={id}
        className={containerClasses}
        onClick={onClick}
        style={style}
        title={title}
      >
        <span className="ui-checkbox-wrapper">
          <input
            ref={inputRef}
            id={id}
            type="checkbox"
            checked={checked}
            disabled={disabled}
            onChange={handleChange}
            aria-label={ariaLabel || (typeof label === 'string' ? label : undefined)}
            aria-checked={indeterminate ? 'mixed' : checked}
            className="ui-checkbox-input"
          />
          <span className={boxClasses} style={boxStyle}>
            {indeterminate ? (
              <Minus size={12} strokeWidth={3} />
            ) : checked ? (
              <Check size={12} strokeWidth={3} />
            ) : null}
          </span>
        </span>
        {label && (
          <span className="ui-checkbox-label" style={labelStyle}>
            {label}
          </span>
        )}
      </label>
    );
  }
);

Checkbox.displayName = 'Checkbox';

export default Checkbox;
