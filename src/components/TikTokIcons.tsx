export type TikTokIconKind =
  | 'rose'
  | 'icecream'
  | 'disco'
  | 'cap'
  | 'crown'
  | 'heart'
  | 'panda'
  | 'rocket'
  | 'slipper'
  | 'surprise'
  | 'warrior'
  | 'like'
  | 'follow';

interface TikTokGiftIconProps {
  kind: TikTokIconKind;
  className?: string;
}

export function TikTokGiftIcon({ kind, className = 'w-4 h-4 shrink-0' }: TikTokGiftIconProps) {
  switch (kind) {
    case 'rose':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <path d="M16 17v12" stroke="#22c55e" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M16 24c-4 0-6-2.5-6-5 3 0 5.2 1.8 6 5Z" fill="#16a34a" />
          <path d="M16 22c4 0 6-2.5 6-5-3 0-5.2 1.8-6 5Z" fill="#4ade80" />
          <circle cx="16" cy="11.5" r="7.2" fill="#e11d48" />
          <path d="M10.5 9.5c1.2-3.5 9.8-3.5 11 0-1.5 2-9.5 2-11 0Z" fill="#fb7185" />
          <path d="M13 10.5c1.5-2.2 4.5-2.2 6 0-1.2 1.8-4.8 1.8-6 0Z" fill="#9f1239" />
          <circle cx="16" cy="10" r="2" fill="#fda4af" />
        </svg>
      );

    case 'icecream':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <path d="M10 15h12l-6 14-6-14Z" fill="#f59e0b" stroke="#b45309" strokeWidth="1.2" strokeLinejoin="round" />
          <path d="M12.5 17.5l5 5M19.5 17.5l-5 5" stroke="#fde68a" strokeWidth="1.1" strokeLinecap="round" />
          <circle cx="12.5" cy="12.5" r="4.5" fill="#f472b6" />
          <circle cx="19.5" cy="12.5" r="4.5" fill="#fbcfe8" />
          <circle cx="16" cy="8.5" r="4.8" fill="#fef08a" />
          <circle cx="16" cy="4.2" r="2" fill="#ef4444" />
        </svg>
      );

    case 'disco':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <line x1="16" y1="2" x2="16" y2="6" stroke="#cbd5e1" strokeWidth="2" strokeLinecap="round" />
          <circle cx="16" cy="17" r="10.5" fill="#6366f1" />
          <path d="M6.5 17a9.5 9.5 0 0 1 19 0" fill="#25f4ee" opacity="0.45" />
          <path d="M16 6.5a9.5 9.5 0 0 1 0 21" fill="#fe2c55" opacity="0.45" />
          <ellipse cx="16" cy="17" rx="10.5" ry="3.8" fill="none" stroke="#e2e8f0" strokeWidth="1.1" />
          <ellipse cx="16" cy="17" rx="4.2" ry="10.5" fill="none" stroke="#e2e8f0" strokeWidth="1.1" />
          <circle cx="12" cy="13" r="1.4" fill="#ffffff" />
          <path d="M26 7l1.2 2.4L29.6 10l-2.4.6L26 13l-.6-2.4L23 10l2.4-.6Z" fill="#fde047" />
        </svg>
      );

    case 'cap':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <path d="M6 19c0-6.5 4.2-11 10-11s10 4.5 10 11H6Z" fill="#3b82f6" />
          <path d="M11 19c0-6.5 2.2-11 5-11s5 4.5 5 11H11Z" fill="#facc15" />
          <path d="M6 19h22c1.5 0 2 1.8 0 2.6-4.5 1.4-16.5 1.4-22 0V19Z" fill="#ef4444" />
          <circle cx="16" cy="7.5" r="2" fill="#f43f5e" />
        </svg>
      );

    case 'crown':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <path
            d="M4.5 23L3 9.5l7 5.5L16 6l6 9 7-5.5L27.5 23H4.5Z"
            fill="#facc15"
            stroke="#b45309"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <rect x="4.5" y="23.5" width="23" height="3.5" rx="1.5" fill="#f59e0b" />
          <circle cx="16" cy="17.5" r="2" fill="#ef4444" />
          <circle cx="9.5" cy="18.5" r="1.5" fill="#38bdf8" />
          <circle cx="22.5" cy="18.5" r="1.5" fill="#38bdf8" />
          <circle cx="16" cy="5.2" r="1.8" fill="#fef08a" />
        </svg>
      );

    case 'heart':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <path
            d="M16 27.5S5 20.6 5 12.2A6.2 6.2 0 0 1 16 8.3a6.2 6.2 0 0 1 11 3.9c0 8.4-11 15.3-11 15.3Z"
            fill="#fe2c55"
          />
          <path
            d="M9.5 10.5c.8-1.5 2.4-2.2 3.8-1.8"
            stroke="#fda4af"
            strokeWidth="2"
            strokeLinecap="round"
            fill="none"
          />
        </svg>
      );

    case 'panda':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <circle cx="8" cy="8.5" r="4" fill="#1e293b" />
          <circle cx="24" cy="8.5" r="4" fill="#1e293b" />
          <circle cx="16" cy="17" r="10.5" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1" />
          <ellipse cx="11.8" cy="15.5" rx="3" ry="3.8" transform="rotate(-18 11.8 15.5)" fill="#0f172a" />
          <ellipse cx="20.2" cy="15.5" rx="3" ry="3.8" transform="rotate(18 20.2 15.5)" fill="#0f172a" />
          <circle cx="12" cy="15" r="1.1" fill="#ffffff" />
          <circle cx="20" cy="15" r="1.1" fill="#ffffff" />
          <ellipse cx="16" cy="19.5" rx="2.1" ry="1.4" fill="#0f172a" />
          <path d="M13.5 22c1 1.3 4 1.3 5 0" stroke="#0f172a" strokeWidth="1.4" strokeLinecap="round" fill="none" />
          <circle cx="9" cy="20" r="1.7" fill="#fda4af" opacity="0.85" />
          <circle cx="23" cy="20" r="1.7" fill="#fda4af" opacity="0.85" />
        </svg>
      );

    case 'rocket':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <path d="M12 23l-3 5.5 4.5-1.5L16 29l2.5-2 4.5 1.5L20 23Z" fill="#f97316" />
          <path d="M14 23l2 4.5 2-4.5Z" fill="#fde047" />
          <path d="M10 18l-4 3 1.5-5.5L10 14Z" fill="#fe2c55" />
          <path d="M22 18l4 3-1.5-5.5L22 14Z" fill="#25f4ee" />
          <path d="M16 3c5 4 6.5 10.5 5.5 19.5h-11C9.5 13.5 11 7 16 3Z" fill="#f8fafc" />
          <path d="M16 3c2.5 2 4 4.8 4.8 8h-9.6c.8-3.2 2.3-6 4.8-8Z" fill="#fe2c55" />
          <circle cx="16" cy="15" r="3" fill="#38bdf8" stroke="#0f172a" strokeWidth="1.3" />
        </svg>
      );

    case 'like':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <rect x="4" y="14" width="5.5" height="12.5" rx="1.8" fill="#38bdf8" />
          <path
            d="M11 26.5h10.2c1.6 0 2.9-1 3.3-2.5l1.9-7.2c.4-1.6-.8-3.3-2.5-3.3h-5.8l1-4.8c.3-1.4-.6-2.8-2-3.1-.9-.2-1.9.2-2.4 1L11 13.5v13Z"
            fill="#e0f2fe"
            stroke="#25f4ee"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <circle cx="26.5" cy="7.5" r="1.7" fill="#fde047" />
        </svg>
      );

    case 'follow':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <circle cx="13" cy="10.5" r="4.5" fill="#25f4ee" />
          <path d="M5.5 25c0-4.2 3.4-7.2 7.5-7.2s7.5 3 7.5 7.2Z" fill="#f8fafc" />
          <circle cx="23.5" cy="21" r="6" fill="#fe2c55" />
          <path d="M23.5 18v6M20.5 21h6" stroke="#ffffff" strokeWidth="2.1" strokeLinecap="round" />
        </svg>
      );

    case 'slipper':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <ellipse cx="16" cy="16" rx="7.5" ry="12" transform="rotate(-24 16 16)" fill="#ec4899" stroke="#9d174d" strokeWidth="1.5" />
          <path d="M10 13c2.5-3 7.5-4.5 10.5-2.5l1.5 3.8c-3.5-1.5-8-.2-10.5 2Z" fill="#fbcfe8" />
          <circle cx="24.5" cy="7.5" r="2.2" fill="#fde047" />
        </svg>
      );

    case 'surprise':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <rect x="5" y="13" width="22" height="15" rx="2.5" fill="#8b5cf6" stroke="#c4b5fd" strokeWidth="1.2" />
          <rect x="4" y="9" width="24" height="5" rx="1.5" fill="#ec4899" />
          <rect x="14" y="9" width="4" height="19" fill="#facc15" />
          <path d="M16 9c-2-3.5-6.5-3.5-6-1s3.5 1.8 6 1Z" fill="#fde047" />
          <path d="M16 9c2-3.5 6.5-3.5 6-1s-3.5 1.8-6 1Z" fill="#fde047" />
          <circle cx="25.5" cy="6.5" r="1.7" fill="#38bdf8" />
        </svg>
      );

    case 'warrior':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <path d="M8 22c0-7 3.5-12 8-12s8 5 8 12v4H8v-4Z" fill="#475569" stroke="#cbd5e1" strokeWidth="1.3" />
          <path d="M8 13L4 6l5.5 3.5Z" fill="#f59e0b" />
          <path d="M24 13l4-7-5.5 3.5Z" fill="#f59e0b" />
          <rect x="10.5" y="16" width="4" height="2.6" rx="1" fill="#fb923c" />
          <rect x="17.5" y="16" width="4" height="2.6" rx="1" fill="#fb923c" />
          <path d="M12 22h8" stroke="#f43f5e" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
  }
}
