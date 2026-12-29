import { useState } from 'react';

interface ConfirmDeleteSheetProps {
  title: string;
  name: string;
  /** O que acontece ao confirmar. */
  consequence: string;
  onConfirm: () => Promise<void>;
  onClose: () => void;
}

/** Confirma a exclusão de uma tarefa ou de uma lista. */
export function ConfirmDeleteSheet({ title, name, consequence, onConfirm, onClose }: ConfirmDeleteSheetProps) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleConfirm = async () => {
    setError(null);
    setPending(true);
    try {
      await onConfirm();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao excluir.');
      setPending(false);
    }
  };

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-grabber" />
        <div className="field-kicker">{title}</div>
        <div style={{ fontFamily: 'var(--font-heading)', fontWeight: 500, fontSize: 17, marginTop: 4, overflowWrap: 'anywhere' }}>{name}</div>

        <div
          style={{
            marginTop: 16, padding: '13px 14px', borderRadius: 'var(--radius-md)',
            border: '1px solid var(--color-danger)', fontSize: 12.5, lineHeight: 1.5, color: 'var(--color-neutral-200)',
          }}
        >
          {consequence}
        </div>

        {error && <div role="alert" style={{ marginTop: 12, fontSize: 12.5, color: 'var(--color-danger-300)' }}>{error}</div>}

        <button
          className="btn btn-block"
          disabled={pending}
          onClick={handleConfirm}
          style={{ marginTop: 20, minHeight: 44, background: 'var(--color-danger)', color: 'var(--color-neutral-100)', border: 0 }}
        >
          {pending ? 'Excluindo…' : 'Excluir'}
        </button>
        <button className="btn btn-ghost btn-block" onClick={onClose} style={{ marginTop: 8, minHeight: 44 }}>
          Cancelar
        </button>
      </div>
    </div>
  );
}
