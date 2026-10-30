import { useState } from 'react';

export function useAdminAction() {
  const [pending, setPending] = useState(false);
  const [actionError, setActionError] = useState('');
  const runAction = async (action: () => Promise<void>) => {
    if (pending) return;
    setPending(true);
    setActionError('');
    try { await action(); }
    catch (error) { setActionError(error instanceof Error ? error.message : 'Could not save this change. Try again.'); }
    finally { setPending(false); }
  };
  return { pending, actionError, runAction };
}
