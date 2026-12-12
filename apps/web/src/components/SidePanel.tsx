import { useEffect, useRef, type ReactNode } from 'react';
import { Icon } from './Icon';

interface SidePanelProps {
  label: string;
  closeLabel: string;
  isOpen: boolean;
  onClose: () => void;
  children: ReactNode;
}

/** A panel that slides in from the right. Escape closes it, and the keyboard goes back. */
export function SidePanel({ label, closeLabel, isOpen, onClose, children }: SidePanelProps) {
  const closeButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!isOpen) return;
    const before = document.activeElement;
    closeButton.current?.focus({ preventScroll: true });
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeButton.current?.click();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      if (before instanceof HTMLElement) before.focus({ preventScroll: true });
    };
  }, [isOpen]);

  return (
    <aside
      aria-label={label}
      inert={!isOpen}
      className={`fixed inset-y-0 right-0 z-20 w-[min(440px,100vw)] bg-white shadow-[-24px_0_60px_-30px_#19192255] duration-350 ease-out ${
        isOpen
          ? 'transition-[translate]'
          : 'invisible translate-x-full transition-[translate,visibility]'
      }`}
    >
      <button
        ref={closeButton}
        type="button"
        onClick={onClose}
        aria-label={closeLabel}
        className="absolute top-4 right-4 z-10 grid size-[42px] cursor-pointer place-items-center rounded-full bg-white shadow-[0_1px_6px_#1919222e]"
      >
        <Icon name="close" />
      </button>
      {children}
    </aside>
  );
}
