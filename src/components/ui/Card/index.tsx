import React from 'react';
import './Card.css';

export type CardShadow = 'none' | 'sm' | 'md' | 'lg';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  interactive?: boolean;
  borderColor?: string;
  size?: 'sm' | 'md' | 'lg';
  shadow?: CardShadow;
}

export const Card: React.FC<CardProps> = ({
  children,
  interactive = false,
  borderColor,
  size = 'md',
  shadow = 'md',
  className = '',
  style,
  ...props
}) => {
  const customStyle: React.CSSProperties & Record<string, string | number> = { ...style };
  if (borderColor) {
    customStyle['--card-border-color'] = borderColor;
    customStyle.borderColor = borderColor;
  }

  const sizeClass = size === 'sm' ? 'ui-card-sm' : size === 'lg' ? 'ui-card-lg' : '';
  // Apply standardized shadow utility class and step up one tier on hover when interactive
  const shadowClass = `shadow-${shadow}${interactive ? ' shadow-interactive' : ''}`;

  return (
    <div
      className={`ui-card ${sizeClass} ${interactive ? 'ui-card-interactive' : ''} ${shadowClass} ${className}`.trim()}
      style={customStyle}
      {...props}
    >
      {children}
    </div>
  );
};

export const CardHeader: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  children,
  className = '',
  ...props
}) => <div className={`ui-card-header ${className}`.trim()} {...props}>{children}</div>;

export interface CardTitleProps extends React.HTMLAttributes<HTMLHeadingElement> {
  children: React.ReactNode;
  icon?: React.ReactNode;
}

export const CardTitle: React.FC<CardTitleProps> = ({
  children,
  icon,
  className = '',
  ...props
}) => {
  return (
    <h3 className={`ui-card-title ${className}`.trim()} {...props}>
      {icon}
      <span>{children}</span>
    </h3>
  );
};

export const CardBody: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  children,
  className = '',
  ...props
}) => <div className={`ui-card-body ${className}`.trim()} {...props}>{children}</div>;

export const CardFooter: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  children,
  className = '',
  ...props
}) => <div className={`ui-card-footer ${className}`.trim()} {...props}>{children}</div>;

export default Card;
