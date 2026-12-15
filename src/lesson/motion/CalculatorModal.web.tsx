import { useLayoutEffect, useRef, type KeyboardEvent } from 'react';
import type { CalculatorModalProps } from './CalculatorModal';

const ACTIONS = 'button:not([disabled]), [tabindex="0"]:not([aria-disabled="true"])';
const shortcuts: Record<string, string> = {
  ',': '.', '+': '+', '-': '−', '*': '×', '/': '÷', '.': '.', '(': '(', ')': ')',
  Backspace: '⌫', Delete: 'AC', '=': '=',
};

export function CalculatorModal({ titleId, onClose, onKey, children }: CalculatorModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const typing = useRef(false);
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    dialog.showModal();
    dialog.querySelector<HTMLElement>('[aria-label="Close calculator"]')?.focus({ preventScroll: true });
    return () => { dialog.close(); };
  }, []);

  function keyboard(event: KeyboardEvent<HTMLDialogElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.nativeEvent.isComposing) return;
    const dialog = event.currentTarget;
    const active = dialog.ownerDocument.activeElement;
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      onClose();
      return;
    }
    if (event.key === 'Tab') {
      typing.current = false;
      const actions = Array.from(dialog.querySelectorAll<HTMLElement>(ACTIONS));
      const target = event.shiftKey ? actions.at(-1) : actions[0];
      if (target && (!actions.includes(active as HTMLElement) || active === (event.shiftKey ? actions[0] : actions.at(-1)))) {
        event.preventDefault();
        target.focus({ preventScroll: true });
      }
      return;
    }
    // Let Enter activate a focused control after Tab; when typing arithmetic
    // on a physical keyboard, Enter is the conventional equals shortcut.
    const key = /^[0-9]$/.test(event.key) ? event.key : event.key === 'Enter'
      ? typing.current ? '=' : undefined : shortcuts[event.key];
    if (key === undefined) return;
    typing.current = true;
    event.preventDefault();
    event.stopPropagation();
    onKey(key);
  }

  return <>
    <style>{'.lesson-calculator-dialog::backdrop { background: transparent; }'}</style>
    <dialog ref={ref} className="lesson-calculator-dialog" role="dialog" aria-modal="true" aria-labelledby={titleId} onKeyDownCapture={keyboard}
      onPointerDown={() => { typing.current = false; }}
      onCancel={event => {
        event.preventDefault();
        onClose();
      }} style={{
        position: 'fixed', inset: 0, width: '100%', height: '100%', maxWidth: 'none', maxHeight: 'none',
        padding: 0, margin: 0, border: 0, outline: 'none', background: 'transparent', overflow: 'clip', color: 'inherit',
      }}>
      {children}
    </dialog>
  </>;
}
