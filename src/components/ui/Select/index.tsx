import React from 'react';
import './Select.css';

export interface SelectOption {
  value: string | number;
  label: string;
  color?: string;
  id?: string;
  disabled?: boolean;
}

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  options?: SelectOption[];
  icon?: React.ReactNode;
  hint?: string;
  emptyOption?: string;
  onValueChange?: (value: string) => void;
}

export const Select: React.FC<SelectProps> = ({
  label,
  options = [],
  icon,
  hint,
  emptyOption,
  id,
  className = '',
  children,
  onChange,
  onValueChange,
  ...props
}) => {
  const selectId = id || (label ? `select-${label.toLowerCase().replace(/\s+/g, '-')}` : undefined);

  const handleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    onChange?.(e);
    onValueChange?.(e.target.value);
  };

  return (
    <div className={`ui-input-wrapper ${className}`.trim()}>
      {label && (
        <label htmlFor={selectId} className="ui-label">
          {icon && <span style={{ display: 'flex' }}>{icon}</span>}
          {label}
        </label>
      )}
      <select id={selectId} className={`ui-select-field ${className.includes('nodrag') ? 'nodrag' : ''}`.trim()} onChange={handleChange} {...props}>
        {options.length === 0 && emptyOption ? (
          <option value="" disabled>
            {emptyOption}
          </option>
        ) : (
          options.map((opt) => (
            <option
              key={opt.value}
              value={opt.value}
              id={opt.id}
              disabled={opt.disabled}
            >
              {opt.label}
            </option>
          ))
        )}
        {children}
      </select>
      {hint && <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{hint}</span>}
    </div>
  );
};

