'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { syncEngine } from '@/lib/sync/engine';

function subscribeToNetwork(onChange: () => void): () => void {
  window.addEventListener('online', onChange);
  window.addEventListener('offline', onChange);

  return () => {
    window.removeEventListener('online', onChange);
    window.removeEventListener('offline', onChange);
  };
}

function onlineSnapshot(): boolean {
  return navigator.onLine;
}

function serverSnapshot(): boolean {
  return true;
}

export function useOnlineStatus(): boolean {
  return useSyncExternalStore(subscribeToNetwork, onlineSnapshot, serverSnapshot);
}

export function OfflineBanner() {
  const online = useOnlineStatus();

  useEffect(() => {
    const handleOnline = () => {
      void syncEngine.syncNow().catch(() => undefined);
    };

    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, []);

  if (online) return null;

  return (
    <div
      role="status"
      className="rounded-card border border-warning bg-warning/10 px-4 py-3 text-sm text-warning"
    >
      <p className="font-semibold">Você está sem conexão.</p>
      <p>
        As coletas ficam salvas no aparelho e serão sincronizadas quando a
        internet voltar.
      </p>
    </div>
  );
}
