import React, { useEffect, useState } from "react";
import { Loader2, Layers } from "lucide-react";
import { Card, CardBody } from "../Card";
import { Badge } from "../Badge";
import "./LoadingOverlay.css";

export interface LoadingOverlayProps {
  /** Primary title displayed inside the overlay card */
  title?: React.ReactNode;
  /** Descriptive subtitle displayed below the title */
  subtitle?: React.ReactNode;
  /** Optional badge label displayed above the title */
  badge?: React.ReactNode;
  /** Custom icon displayed in the center of the status emblem */
  icon?: React.ReactNode;
  /** Whether the overlay should cover the full viewport (fixed) instead of its parent container (absolute) */
  fullScreen?: boolean;
  /** Optional delay in milliseconds before showing the overlay so quick loads avoid flashing */
  delayMs?: number;
  /** Optional additional CSS class name */
  className?: string;
  /** Optional children rendered within the content container */
  children?: React.ReactNode;
}

/**
 * Presentational loading overlay component.
 * Renders a backdrop and centered status card with spinner indicator,
 * optionally delaying appearance so fast loads do not flash loading chrome.
 */
export const LoadingOverlay: React.FC<LoadingOverlayProps> = ({
  title = "Loading...",
  subtitle,
  badge,
  icon,
  fullScreen = true,
  delayMs = 0,
  className = "",
  children,
}) => {
  const [visible, setVisible] = useState(delayMs <= 0);

  // Delay rendering until delayMs elapses so quick loads avoid flashing the overlay
  useEffect(() => {
    if (delayMs <= 0) {
      setVisible(true);
      return;
    }

    setVisible(false);
    const timer = window.setTimeout(() => {
      setVisible(true);
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [delayMs]);

  if (!visible) {
    return null;
  }

  return (
    <div
      className={`ui-loading-overlay ${
        fullScreen ? "ui-loading-overlay--fullscreen" : ""
      } ${className}`.trim()}
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <div className="ui-loading-overlay-viewport">
        <Card className="ui-loading-overlay-card">
          <CardBody className="ui-loading-overlay-body">
            <div className="ui-loading-overlay-icon-wrap">
              {icon || <Layers size={22} />}
              <span className="ui-loading-overlay-spinner-badge">
                <Loader2 size={13} className="ui-loading-overlay-spinner" />
              </span>
            </div>

            <div className="ui-loading-overlay-content">
              {badge && <Badge variant="default">{badge}</Badge>}
              <h3 className="ui-loading-overlay-title">{title}</h3>
              {subtitle && (
                <p className="ui-loading-overlay-subtitle">{subtitle}</p>
              )}
              {children}
            </div>
          </CardBody>

          <div className="ui-loading-overlay-progress-track">
            <div className="ui-loading-overlay-progress-bar" />
          </div>
        </Card>
      </div>
    </div>
  );
};
