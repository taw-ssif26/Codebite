/** Event-time formatting. Everything on the site is pinned to Dhaka time, whatever the visitor's zone. */
export const EVENT_TZ = 'Asia/Dhaka';

/**
 * "25 December 2026 · 10:00" in Dhaka time. Formatted with an explicit zone so the countdown,
 * the hero and the share pass never disagree. Fixed locale + zone keeps server and client HTML identical.
 */
export function formatEventDate(ts: number): string {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: EVENT_TZ,
  })
    .format(ts)
    .replace(' at ', ' · ');
}
