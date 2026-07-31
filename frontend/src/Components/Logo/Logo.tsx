import './Logo.css';

// Lars's monoline mark, aria-hidden because the about heading already names him.
// One unbroken line, so the draw-in is a single sweep with no pen lifts to pace.

const MARK =
  'M 368.63 349.74 A 100.00 100.00 0 0 0 343.71 249.79 A 100.00 100.00 0 0 0 202.29 249.79 A 100.00 100.00 0 0 0 202.29 391.21 A 238.27 238.27 0 0 0 343.71 249.79 A 238.27 238.27 0 0 0 202.29 391.21 A 100.00 100.00 0 0 0 343.71 391.21 A 238.27 238.27 0 0 0 202.29 249.79 A 238.27 238.27 0 0 0 343.71 391.21';

export default function Logo({
  className = 'h-16 w-16',
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="167 214.5 212 212"
      className={`logo-draw ${className}`}
      fill="none"
      stroke="currentColor"
      strokeWidth={10}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path pathLength={1} d={MARK} />
    </svg>
  );
}
