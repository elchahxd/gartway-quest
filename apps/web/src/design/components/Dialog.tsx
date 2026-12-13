import { useEffect, useId, useRef, type ReactNode } from 'react';
import { AnnounceRegions } from '../announce.tsx';
import { Icon } from '../Icon.tsx';

/**
 * Zuletzt gedrücktes Bedienelement. Safari setzt beim Klick auf eine Schaltfläche
 * keinen Fokus, dann stünde beim Öffnen `body` im Fokus, und nach dem Schließen
 * fände der Fokus nicht zum Auslöser zurück.
 */
let pressed: HTMLElement | null = null;
if (typeof document !== 'undefined') {
  document.addEventListener(
    'pointerdown',
    (event) => {
      const target = event.target instanceof Element ? event.target : null;
      pressed =
        target?.closest<HTMLElement>(
          'button, a[href], summary, input, select, textarea, [tabindex]',
        ) ?? null;
    },
    true,
  );
}

interface Props {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** „center“ für Dialoge, „side“ für die Seitenleiste */
  placement?: 'center' | 'side';
  closeLabel?: string;
}

/**
 * Modaler Dialog auf Basis von <dialog>. Der Browser hält den Fokus im Dialog,
 * Escape schließt ihn, danach kehrt der Fokus zum auslösenden Element zurück.
 */
export function Dialog({
  open,
  title,
  onClose,
  children,
  placement = 'center',
  closeLabel = 'Schließen',
}: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      const active = document.activeElement as HTMLElement | null;
      opener.current = active && active !== document.body ? active : pressed;
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const handleClose = () => {
      onClose();
      // Hat die Aktion des Dialogs den Fokus schon an ihr Ziel gesetzt, bleibt er dort
      const active = document.activeElement;
      if (!active || active === document.body || dialog.contains(active)) {
        opener.current?.focus?.();
      }
    };
    dialog.addEventListener('close', handleClose);
    return () => dialog.removeEventListener('close', handleClose);
  }, [onClose]);

  return (
    <dialog
      ref={ref}
      className={`dialog dialog--${placement}`}
      aria-labelledby={titleId}
      onClick={(event) => {
        if (event.target === ref.current) ref.current?.close();
      }}
    >
      {/* Solange der Dialog offen ist, liest ein Screenreader nur, was in ihm steht */}
      <AnnounceRegions />
      {open && (
        <div className="dialog__content paper-texture">
          <div className="dialog__header">
            <h2 id={titleId} className="dialog__title">
              {title}
            </h2>
            <button type="button" className="dialog__close" onClick={() => ref.current?.close()}>
              <Icon name="close" />
              <span className="visually-hidden">{closeLabel}</span>
            </button>
          </div>
          <div className="dialog__body">{children}</div>
        </div>
      )}
    </dialog>
  );
}

export function SidePanel(props: Omit<Props, 'placement'>) {
  return <Dialog {...props} placement="side" />;
}
