import React from 'react';
import { ChevronDown, FileText, RefreshCw } from 'lucide-react';

export const SECTION_OPEN_EVENT = 'form-section:open';

interface FormSectionCardProps {
  title: string;
  sectionKey: string;
  defaultOpen?: boolean;
  onReset?: () => void;
  children: React.ReactNode;
}

/**
 * Collapsible card around one top-level form section.
 * Full width on phones, and it stays readable on wide screens.
 */
export const FormSectionCard: React.FC<FormSectionCardProps> = ({
  title,
  sectionKey,
  defaultOpen = false,
  onReset,
  children,
}) => {
  const [open, setOpen] = React.useState(defaultOpen);

  // The progress bar asks a section to open before it scrolls to it.
  React.useEffect(() => {
    const onOpen = (event: Event) => {
      if ((event as CustomEvent<string>).detail === sectionKey) setOpen(true);
    };
    window.addEventListener(SECTION_OPEN_EVENT, onOpen);
    return () => window.removeEventListener(SECTION_OPEN_EVENT, onOpen);
  }, [sectionKey]);

  return (
    <section
      id={`form-section-${sectionKey}`}
      className="w-full scroll-mt-28 overflow-hidden rounded-2xl border border-stance-steel/10 bg-white/80 shadow-sm backdrop-blur-sm"
    >
      <div className="flex items-center gap-2 px-4 py-3 sm:px-5">
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          className="flex min-w-0 flex-1 items-center gap-3 text-left"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-stance-neon/60 text-stance-steel">
            <FileText className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="truncate text-sm font-semibold text-stance-steel sm:text-base">{title}</span>
          <ChevronDown
            className={`ml-auto h-4 w-4 shrink-0 text-stance-steel/50 transition-transform ${open ? 'rotate-180' : ''}`}
            aria-hidden="true"
          />
        </button>
        {onReset && (
          <button
            type="button"
            onClick={onReset}
            title={`Reset ${title}`}
            aria-label={`Reset ${title}`}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-stance-steel/40 hover:bg-stance-steel/8 hover:text-stance-steel/70"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
      </div>
      {open && <div className="space-y-3 border-t border-stance-steel/10 px-4 py-4 sm:px-5">{children}</div>}
    </section>
  );
};

export default FormSectionCard;
