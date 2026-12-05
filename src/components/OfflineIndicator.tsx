import { useOnlineStatus } from '../hooks/usePWAInstall';

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 z-40 inline-flex items-center gap-2 px-3 py-1.5 rounded-DEFAULT bg-brand-dark-green border border-gold-on-dark/40 text-gold-on-dark text-[12px] font-label shadow-md"
    >
      <span className="h-2 w-2 rounded-full bg-gold-on-dark animate-pulse" aria-hidden="true" />
      <span>Offline Mode · Cached pages available</span>
    </div>
  );
}
