import { useEffect, useState } from 'react';

interface InstallEvent extends Event {
  prompt(): Promise<{ outcome: 'accepted' | 'dismissed' } | void>;
  userChoice?: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

// Older Android timestamps mixed explicit dismissals with attempted installs.
const android = /Android/i.test(navigator.userAgent);
const key = android ? 'apex-android-install-dismissed-until' : 'apex-install-hidden-until';
const month = 30 * 24 * 60 * 60 * 1000;

function hiddenUntil() {
  try {
    return Number(localStorage.getItem(key)) || 0;
  } catch {
    return 0;
  }
}

export function useInstallApp() {
  const [prompt, setPrompt] = useState<InstallEvent>();
  const [until, setUntil] = useState(hiddenUntil);
  const [installed, setInstalled] = useState(
    () =>
      window.matchMedia('(display-mode: standalone)').matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true,
  );
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    function offer(event: Event) {
      if (typeof (event as InstallEvent).prompt !== 'function') return;
      event.preventDefault();
      if (android && !window.matchMedia('(display-mode: standalone)').matches) setInstalled(false);
      setPrompt(event as InstallEvent);
    }
    function complete() {
      setInstalled(true);
      setPrompt(undefined);
      // Android can fire appinstalled before the WebAPK is created.
      if (android) return;
      try {
        localStorage.setItem(key, String(Date.now() + month));
      } catch {
        /* Storage is optional. */
      }
    }
    window.addEventListener('beforeinstallprompt', offer);
    window.addEventListener('appinstalled', complete);
    return () => {
      window.removeEventListener('beforeinstallprompt', offer);
      window.removeEventListener('appinstalled', complete);
    };
  }, []);
  function dismiss() {
    const next = Date.now() + month;
    setUntil(next);
    try {
      localStorage.setItem(key, String(next));
    } catch {
      /* Stay hidden in this tab. */
    }
  }
  async function install() {
    if (!prompt || busy) return;
    setBusy(true);
    try {
      const choice = (await prompt.prompt()) ?? (await prompt.userChoice);
      if (android && choice?.outcome === 'accepted') setInstalled(true);
      else if (choice) dismiss();
    } catch {
      /* Show manual instructions if the browser rejects the request. */
    } finally {
      setBusy(false);
      setPrompt((current) => (current === prompt ? undefined : current));
    }
  }
  return { android, installed, hidden: until > Date.now(), prompt, busy, install, dismiss };
}
