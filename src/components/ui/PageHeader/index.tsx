import React from "react";
import "./PageHeader.css";

export interface PageHeaderProps
  extends Omit<React.HTMLAttributes<HTMLElement>, "title"> {
  /** Main heading title displayed in the header */
  title: React.ReactNode;
  /** Optional subtitle/description displayed below the title */
  description?: React.ReactNode;
  /** Optional Lucide icon rendered next to the title */
  icon?: React.ReactNode;
  /** Optional action buttons or controls rendered on the right side */
  actions?: React.ReactNode;
}

/**
 * Standardized page header component used at the top of main application views.
 */
export const PageHeader: React.FC<PageHeaderProps> = ({
  title,
  description,
  icon,
  actions,
  className = "",
  ...props
}) => {
  return (
    <header className={`ui-page-header ${className}`.trim()} {...props}>
      <div className="ui-page-header-title-wrap">
        <h2 className="ui-page-header-title">
          {icon}
          <span>{title}</span>
        </h2>
        {description && <p className="ui-page-header-desc">{description}</p>}
      </div>
      {actions && <div className="ui-page-header-actions">{actions}</div>}
    </header>
  );
};

export default PageHeader;

