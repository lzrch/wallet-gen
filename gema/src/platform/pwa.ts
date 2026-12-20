/**
 * PWA: daftarkan service worker (main offline) dan tangkap prompt install.
 * Semua dibungkus try/catch: di lingkungan tanpa service worker (iframe
 * tersandbox, file://) game tetap jalan normal.
 */
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let tundaanInstall: BeforeInstallPromptEvent | null = null;
const pendengar = new Set<(bisa: boolean) => void>();

export function bisaInstall(): boolean {
  return !!tundaanInstall;
}

export function dengarInstall(fn: (bisa: boolean) => void): () => void {
  pendengar.add(fn);
  return () => pendengar.delete(fn);
}

export async function mintaInstall(): Promise<boolean> {
  if (!tundaanInstall) return false;
  await tundaanInstall.prompt();
  const { outcome } = await tundaanInstall.userChoice;
  tundaanInstall = null;
  pendengar.forEach((fn) => fn(false));
  return outcome === 'accepted';
}

export async function aktifkanPwa(): Promise<void> {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    tundaanInstall = e as BeforeInstallPromptEvent;
    pendengar.forEach((fn) => fn(true));
  });
  if (import.meta.env.DEV) return;
  try {
    if (!('serviceWorker' in navigator) || !window.isSecureContext) return;
    if (window.self !== window.top) return; // jangan daftar SW di dalam iframe pratinjau
    const { registerSW } = await import('virtual:pwa-register');
    registerSW({ immediate: true });
  } catch {
    // Tanpa service worker: game tetap bisa dimainkan online.
  }
}
