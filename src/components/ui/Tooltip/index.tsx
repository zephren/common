import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import './Tooltip.css';

export type TooltipPosition = 'top' | 'bottom' | 'left' | 'right';

export interface TooltipProps {
  content: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  position?: TooltipPosition;
}

const TOOLTIP_OFFSET = 8;

// Compute viewport anchor coordinates for each tooltip placement around the trigger rect
const getTooltipCoords = (
  rect: DOMRect,
  placement: TooltipPosition
): { top: number; left: number } => {
  const coordsByPosition: Record<TooltipPosition, { top: number; left: number }> = {
    top: {
      top: rect.top - TOOLTIP_OFFSET,
      left: rect.left + rect.width / 2,
    },
    bottom: {
      top: rect.bottom + TOOLTIP_OFFSET,
      left: rect.left + rect.width / 2,
    },
    left: {
      top: rect.top + rect.height / 2,
      left: rect.left - TOOLTIP_OFFSET,
    },
    right: {
      top: rect.top + rect.height / 2,
      left: rect.right + TOOLTIP_OFFSET,
    },
  };

  return coordsByPosition[placement];
};

/**
 * Tooltip component that renders its floating popup into document.body using React Portals.
 * This guarantees the tooltip is never clipped by parent overflow properties (e.g. Card overflow:hidden).
 */
export const Tooltip: React.FC<TooltipProps> = ({
  content,
  children,
  className = '',
  position: preferredPosition,
}) => {
  const [visible, setVisible] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number } | null>(null);
  const [resolvedPosition, setResolvedPosition] = useState<TooltipPosition>('top');
  const containerRef = useRef<HTMLDivElement>(null);

  // Recalculate viewport coordinates relative to the trigger element
  const updatePosition = () => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();

    // Default to placing tooltip above the trigger unless preferred or too close to viewport top
    const placement = preferredPosition ?? (rect.top >= 48 ? 'top' : 'bottom');
    setResolvedPosition(placement);
    setCoords(getTooltipCoords(rect, placement));
  };

  const handleMouseEnter = () => {
    updatePosition();
    setVisible(true);
  };

  const handleMouseLeave = () => {
    setVisible(false);
  };

  const handleFocus = () => {
    updatePosition();
    setVisible(true);
  };

  const handleBlur = () => {
    setVisible(false);
  };

  // Re-align popup dynamically on scroll or window resize
  useEffect(() => {
    if (!visible) return;
    updatePosition();

    window.addEventListener('scroll', updatePosition, true);
    window.addEventListener('resize', updatePosition);
    return () => {
      window.removeEventListener('scroll', updatePosition, true);
      window.removeEventListener('resize', updatePosition);
    };
  }, [visible, preferredPosition]);

  return (
    <div
      ref={containerRef}
      className={`ui-tooltip-container ${className}`.trim()}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onFocus={handleFocus}
      onBlur={handleBlur}
    >
      {children}
      {visible &&
        content &&
        coords &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className={`ui-tooltip-content position-${resolvedPosition}`}
            style={{
              top: `${coords.top}px`,
              left: `${coords.left}px`,
            }}
          >
            {content}
          </div>,
          document.body
        )}
    </div>
  );
};

export default Tooltip;
