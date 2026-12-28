interface CodeMotionLogoProps {
  className?: string;
}

export function CodeMotionLogo({ className = 'w-6 h-6' }: CodeMotionLogoProps) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="32" height="32" rx="6" fill="#0b0d10" />
      <rect x="1" y="1" width="30" height="30" rx="5" fill="none" stroke="#252d3a" strokeWidth="1.5" />
      <circle cx="10" cy="10" r="3.5" fill="#ff4d2e" />
      <path d="M11 22V14.5L23 18.25L11 22Z" fill="#f2efe9" />
    </svg>
  );
}
