import React from 'react';
import './Badge.css';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'primary' | 'secondary' | 'success' | 'danger' | 'warning';
  color?: string;
  icon?: React.ReactNode;
  size?: 'sm' | 'md';
}

export const Badge: React.FC<BadgeProps> = ({
  children,
  variant = 'default',
  color,
  icon,
  size = 'md',
  className = '',
  style,
  ...props
}) => {
  const customStyle: React.CSSProperties = { ...style };

  if (color) {
    customStyle.color = color;
    customStyle.borderColor = `${color}66`;
    customStyle.backgroundColor = `${color}18`;
  }

  const sizeClass = size === 'sm' ? 'ui-badge-sm' : '';

  return (
    <span
      className={`ui-badge ui-badge-${variant} ${sizeClass} ${className}`.trim()}
      style={customStyle}
      {...props}
    >
      {icon}
      <span>{children}</span>
    </span>
  );
};

export default Badge;
