import React, { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { Button } from "../Button";
import "./Modal.css";

// Stack of currently open modal tokens so Escape only dismisses the topmost modal
const openModalStack: symbol[] = [];

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  subtitle?: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxWidth?: string | number;
  className?: string;
  backdropClassName?: string;
  id?: string;
  backdropId?: string;
  dialogId?: string;
  showHeader?: boolean;
  showCloseButton?: boolean;
  closeOnBackdropClick?: boolean;
}

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  icon,
  children,
  footer,
  maxWidth = "680px",
  className = "",
  backdropClassName = "",
  id,
  backdropId,
  dialogId,
  showHeader = true,
  showCloseButton = true,
  closeOnBackdropClick = true,
}) => {
  // Reference to track the element where mousedown started.
  // This ensures the user intentionally clicked the backdrop directly (mouse down AND mouse up on backdrop),
  // preventing accidental modal closure when dragging to highlight text inside the dialog and releasing outside.
  const mouseDownTargetRef = useRef<EventTarget | null>(null);

  // Clear tracked mousedown target whenever open state changes
  useEffect(() => {
    mouseDownTargetRef.current = null;
  }, [isOpen]);

  // Keep latest onClose in a ref so re-renders never re-register or reorder the modal stack
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // Register open modal in the stack and handle Escape only when this modal is topmost
  useEffect(() => {
    if (!isOpen) return;

    const modalToken = Symbol("modal");
    openModalStack.push(modalToken);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === "Escape" &&
        !e.repeat &&
        openModalStack[openModalStack.length - 1] === modalToken
      ) {
        onCloseRef.current();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      const index = openModalStack.lastIndexOf(modalToken);
      if (index !== -1) {
        openModalStack.splice(index, 1);
      }
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const maxWidthVal = typeof maxWidth === "number" ? `${maxWidth}px` : maxWidth;

  // Checks whether the mouse event occurred on a scrollbar of the container element
  const isEventOnScrollbar = (e: React.MouseEvent<HTMLElement>) => {
    const element = e.currentTarget;
    const hasVerticalScrollbar = element.scrollHeight > element.clientHeight;
    const hasHorizontalScrollbar = element.scrollWidth > element.clientWidth;
    if (!hasVerticalScrollbar && !hasHorizontalScrollbar) {
      return false;
    }
    const rect = element.getBoundingClientRect();
    return (
      (hasVerticalScrollbar && e.clientX >= rect.left + element.clientWidth) ||
      (hasHorizontalScrollbar && e.clientY >= rect.top + element.clientHeight)
    );
  };

  // Record mousedown target only if it originated directly on the backdrop itself (not on dialog or scrollbars)
  const handleBackdropMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget || isEventOnScrollbar(e)) {
      mouseDownTargetRef.current = null;
      return;
    }
    mouseDownTargetRef.current = e.currentTarget;
  };

  // Invalidate intentional backdrop click if mouseup ended somewhere other than the backdrop directly
  const handleBackdropMouseUp = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget || isEventOnScrollbar(e)) {
      mouseDownTargetRef.current = null;
    }
  };

  // Only close if both mousedown and mouseup originated and concluded directly on the backdrop
  const handleBackdropClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (
      closeOnBackdropClick &&
      e.target === e.currentTarget &&
      mouseDownTargetRef.current === e.currentTarget
    ) {
      onClose();
    }
    mouseDownTargetRef.current = null;
  };

  return (
    <div
      className={`ui-modal-backdrop ${backdropClassName}`.trim()}
      onMouseDown={handleBackdropMouseDown}
      onMouseUp={handleBackdropMouseUp}
      onClick={handleBackdropClick}
      id={backdropId || id}
      role="presentation"
    >
      <div
        className={`ui-modal-dialog ${className}`.trim()}
        style={{ maxWidth: maxWidthVal }}
        onMouseDown={() => {
          mouseDownTargetRef.current = null;
        }}
        onMouseUp={() => {
          mouseDownTargetRef.current = null;
        }}
        onClick={(e) => e.stopPropagation()}
        id={dialogId}
        role="dialog"
        aria-modal="true"
      >
        {showHeader && (title || icon || showCloseButton) && (
          <div className="ui-modal-header">
            <div className="ui-modal-header-content">
              {icon && <span className="ui-modal-header-icon">{icon}</span>}
              <div className="ui-modal-title-wrap">
                {title && <h3 className="ui-modal-title">{title}</h3>}
                {subtitle && <p className="ui-modal-subtitle">{subtitle}</p>}
              </div>
            </div>
            {showCloseButton && (
              <Button
                variant="ghost"
                size="sm"
                onClick={onClose}
                aria-label="Close modal"
              >
                <X size={18} />
              </Button>
            )}
          </div>
        )}
        <div className="ui-modal-body">{children}</div>
        {footer && <div className="ui-modal-footer">{footer}</div>}
      </div>
    </div>
  );
};

export default Modal;
