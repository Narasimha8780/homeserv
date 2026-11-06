import { useEffect, useRef, useState } from 'react';

export function DeleteAccountDialog({ open, accountLabel, onCancel, onDelete }: {
  open: boolean;
  accountLabel: string;
  onCancel: () => void;
  onDelete: () => Promise<void>;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (open) ref.current?.showModal();
    else ref.current?.close();
  }, [open]);

  const remove = async () => {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError(null);
    try { await onDelete(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not delete your account. Please try again.'); }
    finally { pending.current = false; setBusy(false); }
  };

  return (
    <dialog ref={ref} aria-labelledby="delete-account-title" aria-describedby="delete-account-description"
      onCancel={(event) => { event.preventDefault(); if (!busy) onCancel(); }}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-3xl border border-line bg-surface-solid p-6 text-ink shadow-pop backdrop:bg-black/60">
      <h2 id="delete-account-title" className="text-xl font-bold">Are you sure you want to delete your account?</h2>
      <p id="delete-account-description" className="mt-3 text-sm text-ink-2">
        Your {accountLabel} account will be permanently deleted and signed out on all devices.
        {accountLabel === 'Captain' ? ' Your professional listing and its reviews will also be removed.' : ' Your linked reviews will be anonymized and their text removed.'}
        {' '}This cannot be undone. Any separate {accountLabel === 'Captain' ? 'customer' : 'Captain'} account stays active.
      </p>
      {error && <p role="alert" className="mt-3 text-sm text-danger-ink">{error}</p>}
      <div className="mt-6 flex flex-wrap justify-end gap-3">
        <button type="button" autoFocus disabled={busy} onClick={onCancel} className="btn btn-secondary">No, keep my account</button>
        <button type="button" disabled={busy} onClick={remove} className="btn bg-danger-soft text-danger-ink disabled:opacity-50">
          {busy ? 'Deleting…' : 'Yes, delete account'}
        </button>
      </div>
    </dialog>
  );
}
