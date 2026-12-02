import React, { useState } from "react";
import { AlertTriangle } from "lucide-react";
import { Modal } from "../Modal";
import { Button, type ButtonProps } from "../Button";
import "./ConfirmationModal.css";

export interface ConfirmationModalItem {
  id: string;
  title: string;
  description?: string;
  icon?: React.ReactNode;
}

export interface ConfirmationModalProps {
  isOpen?: boolean;
  close: () => void;
  onConfirm: () => Promise<void> | void;
  onCancel?: () => void;
  title?: React.ReactNode;
  subtitle?: string;
  icon?: React.ReactNode;
  message?: React.ReactNode;
  items?: ConfirmationModalItem[];
  confirmLabel?: string;
  cancelLabel?: string;
  confirmVariant?: ButtonProps["variant"];
  cancelVariant?: ButtonProps["variant"];
  confirmIcon?: React.ReactNode;
  maxWidth?: string | number;
  children?: React.ReactNode;
}

/**
 * Common confirmation modal component for confirming user actions,
 * supporting explanatory messages, impact item lists, and async operations.
 */
export const ConfirmationModal: React.FC<ConfirmationModalProps> = ({
  isOpen = true,
  close,
  onConfirm,
  onCancel,
  title = "Confirm Action",
  subtitle,
  icon,
  message,
  items,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  confirmVariant = "primary",
  cancelVariant = "ghost",
  confirmIcon,
  maxWidth = "520px",
  children,
}) => {
  const [isConfirming, setIsConfirming] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Handles closing the modal and executing cancel callback if provided
  const handleClose = () => {
    if (onCancel) {
      onCancel();
    }
    close();
  };

  // Handles executing the confirmation callback with loading and error states
  const handleConfirm = async () => {
    setIsConfirming(true);
    setErrorMessage(null);
    try {
      await onConfirm();
      close();
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Action failed. Please try again.";
      setErrorMessage(msg);
      setIsConfirming(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={title}
      subtitle={subtitle}
      icon={icon}
      maxWidth={maxWidth}
      footer={
        <div className="ui-confirm-modal-footer">
          <Button
            variant={cancelVariant}
            size="sm"
            onClick={handleClose}
            disabled={isConfirming}
          >
            {cancelLabel}
          </Button>
          <Button
            variant={confirmVariant}
            size="sm"
            icon={confirmIcon}
            loading={isConfirming}
            onClick={handleConfirm}
          >
            {confirmLabel}
          </Button>
        </div>
      }
    >
      <div className="ui-confirm-modal-body">
        {/* Optional Alert Message */}
        {message && (
          <div className="ui-confirm-modal-alert">
            <AlertTriangle
              size={20}
              className="ui-confirm-modal-alert-icon"
            />
            <div className="ui-confirm-modal-alert-text">{message}</div>
          </div>
        )}

        {/* Optional Itemized Details iterated over list */}
        {items && items.length > 0 && (
          <div className="ui-confirm-modal-items">
            {items.map((item) => (
              <div key={item.id} className="ui-confirm-modal-item">
                {item.icon && (
                  <span className="ui-confirm-modal-item-icon">
                    {item.icon}
                  </span>
                )}
                <div className="ui-confirm-modal-item-content">
                  <span className="ui-confirm-modal-item-title">
                    {item.title}
                  </span>
                  {item.description && (
                    <span className="ui-confirm-modal-item-desc">
                      {item.description}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Custom child content */}
        {children}

        {/* Error message display if confirmation fails */}
        {errorMessage && (
          <div className="ui-confirm-modal-error">{errorMessage}</div>
        )}
      </div>
    </Modal>
  );
};

