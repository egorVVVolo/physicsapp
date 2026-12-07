import { useLayoutEffect, useRef, type KeyboardEvent } from 'react';
import type { LeaveDialogBoundaryProps } from './LeaveDialogBoundary';

const ACTIONS = 'button:not([disabled]), [tabindex="0"]:not([aria-disabled="true"])';

export function LeaveDialogBoundary({ titleId, descriptionId, onStay, children }: LeaveDialogBoundaryProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    // The browser moves focus into the sheet, makes the whole page behind it inert,
    // and remembers the invoking close button until the sheet is actually closed.
    dialog.showModal();
    return () => { dialog.close(); };
  }, []);

  function containTab(event: KeyboardEvent<HTMLDialogElement>) {
    if (event.key !== 'Tab' || event.altKey || event.ctrlKey || event.metaKey) return;
    const actions = Array.from(event.currentTarget.querySelectorAll<HTMLElement>(ACTIONS));
    const first = actions[0];
    const last = actions.at(-1);
    if (!first || !last) return;
    const active = event.currentTarget.ownerDocument.activeElement;
    // Browsers can otherwise tab into their own chrome before wrapping a modal.
    if (!actions.some((action) => action === active) || active === (event.shiftKey ? first : last)) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus({ preventScroll: true });
    }
  }

  return (
    <>
      {/* The shared sheet already draws and animates the scrim. */}
      <style>{'.leave-lesson-dialog::backdrop { background: transparent; }'}</style>
      <dialog ref={ref} className="leave-lesson-dialog" aria-labelledby={titleId} aria-describedby={descriptionId}
        onCancel={(event) => {
          event.preventDefault(); // Keep the dialog modal throughout its exit animation, too.
          onStay();
        }}
        onKeyDown={containTab}
        style={{
          position: 'fixed', inset: 0, width: '100%', height: '100%', maxWidth: 'none', maxHeight: 'none',
          padding: 0, margin: 0, border: 0, background: 'transparent', overflow: 'clip', color: 'inherit',
        }}>
        {children}
      </dialog>
    </>
  );
}

/** Pointer equivalent of Keep going; the labelled button is the keyboard/screen-reader path. */
export function LeaveDialogDismissArea({ onStay }: { onStay: () => void; label: string }) {
  return <div aria-hidden="true" onClick={onStay} style={{ position: 'absolute', inset: 0 }} />;
}
