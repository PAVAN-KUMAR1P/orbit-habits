import { type ReactNode, useEffect, useId, useRef } from 'react';
import { Icon } from './icons';

interface SheetProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
}

/** A panel from the bottom edge. The native dialog handles focus, Escape and the page behind it. */
export function Sheet({ title, onClose, children }: SheetProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current!;
    if (!dialog.open) dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === ref.current) onClose();
      }}
      className="animate-rise fixed inset-x-0 top-auto bottom-0 mx-auto max-h-[92dvh] w-full max-w-[430px] hull overflow-y-auto text-ink backdrop:bg-void/75"
    >
      <div className="px-5 pt-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 id={titleId} className="display text-[2.4rem]">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="press grid size-11 shrink-0 place-items-center rounded-full bg-raised"
          >
            <Icon name="close" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
