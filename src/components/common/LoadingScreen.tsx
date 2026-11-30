import { Logo } from './Logo';

/** Full black loading screen with the logo in the middle. Shown by each section's loading.tsx. */
export function LoadingScreen({ coord }: { coord: string }) {
  return (
    <div className="load-screen" role="status" aria-live="polite" aria-label="Loading">
      <div className="load-logo"><Logo className="h-16 w-auto sm:h-24" /></div>
      <div className="load-bar" aria-hidden><i /></div>
      <p className="micro tnum mt-6">{coord}</p>
      <p className="micro mt-1 !text-silver/60">Loading</p>
    </div>
  );
}
