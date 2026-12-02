import { useSyncExternalStore } from "react";
import { ModalService } from "../../../services/ModalService";

/**
 * Common modals host component.
 * Subscribes to the ModalService and renders all currently active modals,
 * passing through original props as well as the required "close" parameter.
 */
export const Modals = ({ modalService }: { modalService: ModalService }) => {
  const modals = useSyncExternalStore(
    modalService.subscribe,
    () => modalService.modals,
    () => modalService.modals,
  );

  if (!modals || modals.length === 0) {
    return null;
  }

  const renderedModals = modals.map((modal) => {
    const Component = modal.component;
    return <Component key={modal.id} {...modal.props} close={modal.close} />;
  });

  return <>{renderedModals}</>;
};

export const ModalsContainer = Modals;
