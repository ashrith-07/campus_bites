'use client';

import { createContext, useCallback, useContext, useRef, useState } from 'react';
import { Dialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

const ConfirmContext = createContext(null);

// const confirm = useConfirm();
// if (await confirm({ title, description, confirmLabel, tone: 'destructive' })) { ... }
export function ConfirmProvider({ children }) {
  const [state, setState] = useState(null);
  const resolver = useRef(null);

  const confirm = useCallback(
    (options) =>
      new Promise((resolve) => {
        resolver.current = resolve;
        setState(options);
      }),
    [],
  );

  const close = (result) => {
    resolver.current?.(result);
    resolver.current = null;
    setState(null);
  };

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <Dialog
        open={Boolean(state)}
        onClose={() => close(false)}
        title={state?.title}
        description={state?.description}
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => close(false)} data-autofocus={state?.tone === 'destructive' || undefined}>
              {state?.cancelLabel ?? 'Cancel'}
            </Button>
            <Button
              variant={state?.tone === 'destructive' ? 'destructive' : 'primary'}
              onClick={() => close(true)}
              data-autofocus={state?.tone !== 'destructive' || undefined}
            >
              {state?.confirmLabel ?? 'Confirm'}
            </Button>
          </>
        }
      >
        {state?.body ?? null}
      </Dialog>
    </ConfirmContext.Provider>
  );
}

export const useConfirm = () => {
  const context = useContext(ConfirmContext);
  if (!context) throw new Error('useConfirm must be used within ConfirmProvider');
  return context;
};
