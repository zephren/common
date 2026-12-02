import React from "react";

export interface ModalInstance<P = any> {
  id: string;
  component: React.ComponentType<P>;
  props: P;
  close: () => void;
}

let modalIdCounter = 0;

/**
 * Shared modal service to manage and track active modal instances across the application.
 * Only a single instance should exist per application lifecycle.
 */
export class ModalService {
  /**
   * Array keeping track of all currently opened modals.
   */
  public modals: ModalInstance<any>[] = [];
  private listeners: Set<() => void> = new Set();

  /**
   * Opens a modal component with the specified properties.
   *
   * @param component - The React component to render as a modal.
   * @param props - The properties for the modal instance.
   */
  open = <P extends object = Record<string, any>>(
    component: React.ComponentType<P>,
    props: Omit<P, "close"> = {} as any,
  ): void => {
    const id = `modal_${++modalIdCounter}_${Date.now()}`;

    const close = () => {
      const p = props as any;
      if (typeof p?.onClose === "function") {
        try {
          p.onClose();
        } catch (err) {
          console.error("Error executing modal onClose:", err);
        }
      }
      if (typeof p?.close === "function" && p.close !== close) {
        try {
          p.close();
        } catch (err) {
          console.error("Error executing modal close prop:", err);
        }
      }
      this.close(id);
    };

    const modalInstance: ModalInstance<P> = {
      id,
      component,
      props: { ...(props as any), close },
      close,
    };

    this.modals = [...this.modals, modalInstance];
    this.notify();
  };

  /**
   * Removes a modal from the active modals array by ID or instance.
   */
  close = (idOrInstance: string | ModalInstance): void => {
    const id =
      typeof idOrInstance === "string" ? idOrInstance : idOrInstance.id;
    const initialCount = this.modals.length;
    this.modals = this.modals.filter((m) => m.id !== id);
    if (this.modals.length !== initialCount) {
      this.notify();
    }
  };

  /**
   * Clears all open modals. Useful for application reset and test isolation.
   */
  reset = (): void => {
    if (this.modals.length > 0) {
      this.modals = [];
      this.notify();
    }
  };

  /**
   * Subscribes a listener to modal state changes.
   * Returns an unsubscribe function.
   */
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private notify = (): void => {
    this.listeners.forEach((listener) => {
      try {
        listener();
      } catch (err) {
        console.error("Error in ModalService listener:", err);
      }
    });
  };
}
