import './Logo.css';

// Lars's monoline mark. Strokes draw in on first paint, the site's signature move.
// Decorative here, the about heading already names him, so it stays aria-hidden.
export default function Logo({ className = 'h-16 w-16' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 208 212"
      className={`logo-draw ${className}`}
      fill="none"
      stroke="currentColor"
      strokeWidth={6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path pathLength={1} d="M 187 165 Q 227 109 174 31" />
      <path pathLength={1} d="M 175 32 Q 105 -29 28 36" />
      <path pathLength={1} d="M 29 35 Q -23 104 30 180" />
      <path pathLength={1} d="M 29 179 Q 127 141 175 32" />
      <path pathLength={1} d="M 175 32 Q 123 61 95 92" />
      <path pathLength={1} d="M 65 125 Q 49 145 29 179" />
      <path pathLength={1} d="M 29 179 Q 103 238 178 178" />
      <path pathLength={1} d="M 175 179 Q 158 137 140 120" />
      <path pathLength={1} d="M 120 95 Q 118 92 113 88" />
      <path pathLength={1} d="M 97 74 Q 71 54 29 35" />
      <path pathLength={1} d="M 29 35 Q 55 90 90 120" />
      <path pathLength={1} d="M 116 144 Q 140 163 176 179" />
    </svg>
  );
}
