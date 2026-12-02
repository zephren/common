import React from 'react';
import './Toggle.css';

export interface ToggleProps {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  description?: string;
  icon?: React.ReactNode;
  disabled?: boolean;
  className?: string;
  id?: string;
  style?: React.CSSProperties;
  labelWidth?: number | string;
}

export const Toggle: React.FC<ToggleProps> = ({
  label,
  checked,
  onChange,
  description,
  icon,
  disabled = false,
  className = '',
  id,
  style,
  labelWidth,
}) => {
  return (
    <div
      id={id}
      style={style}
      className={`ui-toggle-wrapper ${disabled ? 'disabled' : ''} ${className}`.trim()}
      onClick={() => {
        if (!disabled) {
          onChange(!checked);
        }
      }}
      role="switch"
      aria-checked={checked}
      aria-disabled={disabled}
      tabIndex={disabled ? -1 : 0}
      onKeyDown={(e) => {
        if (!disabled && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onChange(!checked);
        }
      }}
    >
      <div
        className="ui-toggle-text-container"
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 2,
          ...(labelWidth !== undefined
            ? {
                width: typeof labelWidth === 'number' ? `${labelWidth}px` : labelWidth,
                minWidth: typeof labelWidth === 'number' ? `${labelWidth}px` : labelWidth,
                flexShrink: 0,
              }
            : {}),
        }}
      >
        <span className="ui-label" style={{ cursor: disabled ? 'not-allowed' : 'pointer' }}>
          {icon && <span style={{ display: 'flex' }}>{icon}</span>}
          {label}
        </span>
        {description && (
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
            {description}
          </span>
        )}
      </div>
      <div className={`ui-toggle-track ${checked ? 'active' : ''}`}>
        <div className="ui-toggle-thumb" />
      </div>
    </div>
  );
};

export default Toggle;
