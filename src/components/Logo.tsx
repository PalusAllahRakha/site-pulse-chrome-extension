import { cn } from '@/utils/cn';

/** Canonical SitePulse mark — keep in sync with public/icons PNGs. */
export function Logo({ className, size = 28 }: { className?: string; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn('shrink-0', className)}
      aria-hidden
    >
      <rect width="64" height="64" rx="16" fill="#148272" />
      <path
        d="M16 40c7.5-16 12.5-22 16-22s8.5 6 16 22"
        stroke="#E8FAF6"
        strokeWidth="4.5"
        strokeLinecap="round"
      />
      <circle cx="32" cy="27" r="5.5" fill="#AEE9DB" />
      <path d="M20 46h24" stroke="#79D6C3" strokeWidth="3.5" strokeLinecap="round" />
    </svg>
  );
}

export const LOGO_SVG_MARK = `
<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 64 64" fill="none">
  <rect width="64" height="64" rx="16" fill="#148272"/>
  <path d="M16 40c7.5-16 12.5-22 16-22s8.5 6 16 22" stroke="#E8FAF6" stroke-width="4.5" stroke-linecap="round"/>
  <circle cx="32" cy="27" r="5.5" fill="#AEE9DB"/>
  <path d="M20 46h24" stroke="#79D6C3" stroke-width="3.5" stroke-linecap="round"/>
</svg>
`.trim();
