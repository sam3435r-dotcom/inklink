import { useEffect, useRef, useState } from 'react';
import { type User } from 'firebase/auth';
import { Check, Cloud, CloudOff, Loader2, LogOut, RefreshCw } from 'lucide-react';

export type CloudSyncState = 'idle' | 'syncing' | 'synced' | 'error';

interface CloudSyncButtonProps {
  user: User | null;
  authReady: boolean;
  syncState: CloudSyncState;
  lastError: string;
  skippedLargeCount: number;
  onSignIn: () => void;
  onSignOut: () => void;
  onSyncNow: () => void;
}

export function CloudSyncButton({
  user,
  authReady,
  syncState,
  lastError,
  skippedLargeCount,
  onSignIn,
  onSignOut,
  onSyncNow,
}: CloudSyncButtonProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', onOutside);
    return () => window.removeEventListener('mousedown', onOutside);
  }, [menuOpen]);

  if (!authReady) {
    return (
      <div className="flex h-9 w-20 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 text-xs text-zinc-400">
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
      </div>
    );
  }

  if (!user) {
    return (
      <button
        type="button"
        onClick={onSignIn}
        title="Sign in with Google to sync projects and uploads across every device"
        className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
      >
        <Cloud className="h-3.5 w-3.5 text-blue-700" />
        Sign in to Sync
      </button>
    );
  }

  const label =
    syncState === 'syncing'
      ? 'Syncing...'
      : syncState === 'error'
        ? 'Sync paused'
        : 'Synced';

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setMenuOpen((o) => !o)}
        className="inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-lg border border-zinc-200 bg-white pl-1.5 pr-3 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
      >
        {user.photoURL ? (
          <img
            src={user.photoURL}
            alt=""
            className="h-6 w-6 rounded-full object-cover"
            referrerPolicy="no-referrer"
          />
        ) : (
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-blue-100 text-[11px] font-semibold text-blue-700">
            {(user.displayName || user.email || 'U')[0].toUpperCase()}
          </span>
        )}
        <span className="hidden sm:inline">{label}</span>
        {syncState === 'syncing' && <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-700" />}
        {syncState === 'synced' && <Check className="h-3.5 w-3.5 text-emerald-600" />}
        {syncState === 'error' && <CloudOff className="h-3.5 w-3.5 text-amber-600" />}
      </button>

      {menuOpen && (
        <div className="absolute right-0 mt-2 w-64 rounded-xl border border-zinc-200 bg-white p-3 shadow-lg z-50">
          <div className="border-b border-zinc-100 pb-2.5">
            <p className="truncate text-sm font-medium text-zinc-900">
              {user.displayName || 'Google Account'}
            </p>
            <p className="truncate text-xs text-zinc-500">{user.email}</p>
          </div>

          {lastError && (
            <p className="mt-2 rounded-md bg-amber-50 px-2.5 py-1.5 text-[11px] leading-snug text-amber-800">
              {lastError}
            </p>
          )}

          {skippedLargeCount > 0 && !lastError && (
            <p className="mt-2 rounded-md bg-zinc-50 px-2.5 py-1.5 text-[11px] leading-snug text-zinc-600">
              {skippedLargeCount} large video/audio file(s) over 2.5 MB stay on this device. Use Backup to move them.
            </p>
          )}

          <div className="mt-2.5 flex flex-col gap-1">
            <button
              type="button"
              disabled={syncState === 'syncing'}
              onClick={() => {
                setMenuOpen(false);
                onSyncNow();
              }}
              className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-zinc-700 hover:bg-zinc-100 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncState === 'syncing' ? 'animate-spin' : ''}`} />
              Sync now
            </button>
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onSignOut();
              }}
              className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-red-600 hover:bg-red-50"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
