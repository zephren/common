import React, { useEffect, useRef } from 'react';
import { Minus, Plus } from 'lucide-react';
import { Button } from '../Button';
import './NumberInput.css';

export interface NumberInputProps {
  label?: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  hint?: string;
  icon?: React.ReactNode;
  id?: string;
  className?: string;
  disabled?: boolean;
  autoFocus?: boolean;
  /** Whether the number input content should be automatically selected on mount for quick editing */
  autoSelect?: boolean;
}

export const NumberInput: React.FC<NumberInputProps> = ({
  label,
  value,
  onChange,
  min = 1,
  max = 100,
  step = 1,
  hint,
  icon,
  id,
  className = '',
  disabled = false,
  autoFocus = false,
  autoSelect = false,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);

  // Automatically focus and select the input text when autoSelect is true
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

  const inputId = id || (label ? `input-${label.toLowerCase().replace(/\s+/g, '-')}` : undefined);

  const handleDecrement = () => {
    if (disabled) return;
    if (min === undefined || value > min) {
      onChange(Math.max(min, value - step));
    }
  };

  const handleIncrement = () => {
    if (disabled) return;
    if (max === undefined || value < max) {
      onChange(Math.min(max, value + step));
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (disabled) return;
    const num = parseFloat(e.target.value);
    if (!isNaN(num)) {
      let clamped = num;
      if (min !== undefined) clamped = Math.max(min, clamped);
      if (max !== undefined) clamped = Math.min(max, clamped);
      onChange(clamped);
    }
  };

  return (
    <div className={`ui-input-wrapper ui-number-input-wrapper ${className}`.trim()}>
      {label && (
        <label htmlFor={inputId} className="ui-label">
          {label}
        </label>
      )}
      <div className="ui-input-container ui-number-input-container">
        {icon && <span className="ui-number-input-icon">{icon}</span>}
        <Button
          type="button"
          size="sm"
          onClick={handleDecrement}
          disabled={disabled || value <= min}
          aria-label="Decrement value"
          icon={<Minus size={13} />}
        />
        <input
          ref={inputRef}
          id={inputId}
          type="number"
          className="ui-input-field ui-number-input-field"
          value={value}
          min={min}
          max={max}
          step={step}
          disabled={disabled}
          autoFocus={autoFocus}
          onChange={handleChange}
        />
        <Button
          type="button"
          size="sm"
          onClick={handleIncrement}
          disabled={disabled || value >= max}
          aria-label="Increment value"
          icon={<Plus size={13} />}
        />
      </div>
      {hint && <span className="ui-number-input-hint">{hint}</span>}
    </div>
  );
};

