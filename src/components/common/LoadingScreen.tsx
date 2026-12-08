import { LOCKUP_SRC } from '@/lib/logo';

/** Full black loading screen with the logo in the middle. Shown by each section's loading.tsx. */
export function LoadingScreen({ coord }: { coord: string }) {
  return (
    <div className="load-screen" role="status" aria-live="polite" aria-label="Loading">
      <div className="load-logo">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={LOCKUP_SRC} alt="Codezy" className="h-24 w-auto sm:h-32" />
      </div>
      <div className="load-bar" aria-hidden><i /></div>
      <p className="micro tnum mt-6">{coord}</p>
      <p className="micro mt-1 !text-silver/60">Loading</p>
    </div>
  );
}
