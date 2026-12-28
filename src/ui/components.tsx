import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

const TONES: Record<string, string> = {
  Active: 'text-bg-success',
  Recruiting: 'text-bg-primary',
  Fieldwork: 'text-bg-info',
  Draft: 'text-bg-secondary',
  Planned: 'text-bg-light border',
  Completed: 'text-bg-success',
  Paused: 'text-bg-warning',
  Cancelled: 'text-bg-danger',
  Archived: 'text-bg-dark',
  Qualified: 'text-bg-success',
  Disqualified: 'text-bg-danger',
  'Pending review': 'text-bg-warning',
  Invited: 'text-bg-primary',
  Scheduled: 'text-bg-info',
  Declined: 'text-bg-secondary',
  'No-show': 'text-bg-warning',
  Consented: 'text-bg-success',
  Pending: 'text-bg-warning',
  Withdrawn: 'text-bg-danger',
  Issued: 'text-bg-success',
  Distributed: 'text-bg-success',
  Approved: 'text-bg-info',
  Inactive: 'text-bg-secondary',
  'Do not contact': 'text-bg-dark',
};

export function StatusBadge({ value }: { value: string }) {
  if (!value) return <span className="text-secondary">—</span>;
  return <span className={`badge rounded-pill text-nowrap flex-shrink-0 ${TONES[value] ?? 'text-bg-secondary'}`}>{value}</span>;
}

export function PageHeader({
  title,
  description,
  actions,
  compact = false,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
  compact?: boolean;
}) {
  return (
    <div className={`d-flex flex-wrap justify-content-between align-items-start gap-2 ${compact ? 'mb-2' : 'mb-3'}`}>
      <div>
        <h1 className="page-title h4 mb-1">{title}</h1>
        {description ? <p className="text-secondary mb-0">{description}</p> : null}
      </div>
      {actions ? <div className="d-flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}

export function PageState({ loading, error, children }: { loading: boolean; error: string; children: React.ReactNode }) {
  if (loading) {
    return (
      <div className="d-flex align-items-center gap-2 text-secondary py-5" role="status">
        <span className="spinner-border spinner-border-sm" />
        Loading
      </div>
    );
  }
  if (error) return <div className="alert alert-danger">{error}</div>;
  return <>{children}</>;
}

export function EmptyState({ children }: { children: React.ReactNode }) {
  return <div className="border rounded bg-body-tertiary text-secondary p-3">{children}</div>;
}

export function useDocumentTitle(title: string) {
  useEffect(() => {
    document.title = `${title} · Acme Research`;
  }, [title]);
}

export function useAsync<T>(load: () => Promise<T>, deps: React.DependencyList) {
  const loadRef = useRef(load);
  loadRef.current = load;
  const dataRef = useRef<T | null>(null);
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const store = (value: T | null) => {
    dataRef.current = value;
    setData(value);
  };

  const reload = useCallback(async () => {
    // A refresh after a save keeps the current view on screen, so grids keep their search and filters.
    if (dataRef.current === null) setLoading(true);
    setError('');
    try {
      store(await loadRef.current());
    } catch (err) {
      store(null);
      setError(err instanceof Error ? err.message : 'The request failed.');
    } finally {
      setLoading(false);
    }
    // deps control when a fresh load runs; loadRef always points at the latest loader.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => {
    store(null);
    void reload();
  }, [reload]);

  return { data, error, loading, reload, setData: store };
}

const escapeLayers: Array<() => void> = [];
let escapeListening = false;

function popupIsOpen(): boolean {
  return [...document.querySelectorAll<HTMLElement>('.sv-popup, .sv-dropdown-popup')].some(
    (popup) => popup.offsetParent !== null || getComputedStyle(popup).display !== 'none',
  );
}

/** Escape closes only the top dialog, and an open SurveyJS popup handles Escape first. */
function useEscapeToClose(onClose: () => void) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const layer = () => closeRef.current();
    escapeLayers.push(layer);
    if (!escapeListening) {
      escapeListening = true;
      window.addEventListener('keydown', (event) => {
        if (event.key !== 'Escape' || event.defaultPrevented || popupIsOpen()) return;
        escapeLayers[escapeLayers.length - 1]?.();
      });
    }
    return () => {
      const index = escapeLayers.lastIndexOf(layer);
      if (index >= 0) escapeLayers.splice(index, 1);
    };
  }, []);
}

export function SidePanel({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  useEscapeToClose(onClose);
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  return (
    <>
      <div className="side-panel-backdrop" onClick={onClose} />
      <aside className="side-panel" role="dialog" aria-modal="true" aria-label={title}>
        <div className="side-panel-header">
          <h2 className="h5 mb-0">{title}</h2>
          <button ref={closeRef} type="button" className="btn-close" aria-label="Close" onClick={onClose} />
        </div>
        <div className="side-panel-body">{children}</div>
      </aside>
    </>
  );
}

export function Tabs<T extends string>({
  tabs,
  active,
  onChange,
  label,
}: {
  tabs: ReadonlyArray<readonly [T, string]>;
  active: T;
  onChange: (tab: T) => void;
  label: string;
}) {
  return (
    <ul className="nav nav-tabs flex-nowrap overflow-x-auto mb-3" role="tablist" aria-label={label}>
      {tabs.map(([id, text]) => (
        <li className="nav-item" role="presentation" key={id}>
          <button
            type="button"
            role="tab"
            id={`tab-${id}`}
            className={`nav-link text-nowrap ${active === id ? 'active' : ''}`}
            aria-selected={active === id}
            onClick={() => onChange(id)}
          >
            {text}
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Reads the active tab from the `tab` query parameter, so a reload or a shared link opens the same tab. */
export function useTabParam<T extends string>(tabs: ReadonlyArray<readonly [T, string]>): [T, (tab: T) => void] {
  const [params, setParams] = useSearchParams();
  const requested = params.get('tab');
  const active = tabs.find(([id]) => id === requested)?.[0] ?? tabs[0][0];
  const change = (tab: T) => {
    const next = new URLSearchParams(params);
    if (tab === tabs[0][0]) next.delete('tab');
    else next.set('tab', tab);
    setParams(next, { replace: true });
  };
  return [active, change];
}

export function Modal({
  title,
  onClose,
  children,
  size = 'lg',
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  size?: 'sm' | 'lg' | 'xl' | 'fullscreen';
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  useEscapeToClose(onClose);
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  const dialogClass = size === 'fullscreen' ? 'modal-fullscreen' : size === 'sm' ? 'modal-sm modal-dialog-centered' : `modal-${size} modal-dialog-centered survey-modal`;
  return (
    <>
      <div className="modal-backdrop fade show" />
      <div className="modal d-block" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1}>
        <div className={`modal-dialog modal-dialog-scrollable ${dialogClass}`}>
          <div className="modal-content">
            <div className="modal-header">
              <h2 className="modal-title h5">{title}</h2>
              <button ref={closeRef} type="button" className="btn-close" aria-label="Close" onClick={onClose} />
            </div>
            <div className="modal-body">{children}</div>
          </div>
        </div>
      </div>
    </>
  );
}
