import React from 'react';
import { Loader2 } from 'lucide-react';
import './Button.css';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'accent' | 'warning';
  size?: 'sm' | 'md' | 'lg';
  icon?: React.ReactNode;
  iconRight?: React.ReactNode;
  loading?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
  children,
  variant = 'secondary',
  size = 'md',
  icon,
  iconRight,
  loading = false,
  className = '',
  disabled,
  style,
  ...props
}) => {
  // Disallow visual variance overrides to strictly enforce uniform button formatting
  const sanitizedStyle: React.CSSProperties = { ...style };
  delete sanitizedStyle.background;
  delete sanitizedStyle.backgroundColor;
  delete sanitizedStyle.backgroundImage;
  delete sanitizedStyle.borderColor;
  delete sanitizedStyle.border;
  delete sanitizedStyle.color;
  delete sanitizedStyle.boxShadow;
  delete sanitizedStyle.padding;
  delete sanitizedStyle.fontSize;

  const iconSize = size === 'sm' ? 14 : size === 'lg' ? 18 : 16;

  return (
    <button
      className={`ui-button ui-button-${size} ui-button-${variant} ${className}`.trim()}
      disabled={disabled || loading}
      style={sanitizedStyle}
      {...props}
    >
      {loading ? <Loader2 size={iconSize} /> : icon}
      {children && <span>{children}</span>}
      {!loading && iconRight}
    </button>
  );
};

export default Button;
