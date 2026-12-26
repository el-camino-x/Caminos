import { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';
import { usePreferences } from '../lib/preferences';

export function OfflineIndicator() {
  const { tr } = usePreferences();
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-5 left-5 z-50 pop-card-sm px-3.5 py-2 bg-[#FFE05E] text-[#18122B] text-xs font-extrabold inline-flex items-center gap-2"
    >
      <WifiOff className="w-4 h-4 shrink-0" />
      <span>{tr('Mode Offline — memakai cache lokal', 'Offline Mode — using local cache')}</span>
    </div>
  );
}
