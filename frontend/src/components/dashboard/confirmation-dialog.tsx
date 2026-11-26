"use client";

import { useEffect, useId, useRef } from "react";

export function ConfirmationDialog({ title, message, cancelLabel = "Cancel", confirmLabel, onCancel, onConfirm }: {
  title: string;
  message: string;
  cancelLabel?: string;
  confirmLabel: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  function finish(action: () => void) {
    dialog.current?.close();
    action();
  }

  return <dialog
    ref={dialog}
    className="dashboard-confirmation"
    aria-labelledby={`${id}-title`}
    aria-describedby={`${id}-message`}
    onCancel={(event) => { event.preventDefault(); finish(onCancel); }}
  >
    <h2 id={`${id}-title`}>{title}</h2>
    <p id={`${id}-message`}>{message}</p>
    <div>
      <button type="button" data-ui-action="secondary" onClick={() => finish(onCancel)}>{cancelLabel}</button>
      <button type="button" data-ui-action="primary" onClick={() => finish(onConfirm)}>{confirmLabel}</button>
    </div>
  </dialog>;
}
