/**
 * The Depot mark: a floor plan of four rooms, each in its own colour.
 */
export function LogoMark({ className }) {
  return (
    <svg className={className} viewBox="0 0 28 28" aria-hidden="true" focusable="false">
      <rect className="logo-room" x="0" y="0" width="13" height="13" rx="3.5" fill="var(--seating, #2f4fd8)" />
      <rect className="logo-room" x="15" y="0" width="13" height="13" rx="3.5" fill="var(--lighting, #f4c430)" />
      <rect className="logo-room" x="0" y="15" width="13" height="13" rx="3.5" fill="var(--tables, #1f5c45)" />
      <rect className="logo-room" x="15" y="15" width="13" height="13" rx="3.5" fill="var(--tableware, #e9a6a0)" />
    </svg>
  );
}

export default function Logo() {
  return (
    <span className="logo">
      <LogoMark className="logo-mark" />
      <span className="logo-word">depot</span>
    </span>
  );
}
