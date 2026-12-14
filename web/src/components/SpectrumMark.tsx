// The site mark: an infinity sign in spectrum colors. Many autistic people prefer it to the puzzle piece,
// and it stands for autism as a spectrum. Keep it small; the charts stay in their own neutral colors.
export const SpectrumMark = ({ size = 28 }: { size?: number }) => (
  <svg className="spectrum-mark" width={size} height={size / 2} viewBox="0 0 48 24" aria-hidden="true">
    <defs>
      <linearGradient id="spectrum-gradient" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#e5484d" />
        <stop offset="0.25" stopColor="#f2a33a" />
        <stop offset="0.5" stopColor="#3fb36b" />
        <stop offset="0.75" stopColor="#3b82e0" />
        <stop offset="1" stopColor="#8a5cd6" />
      </linearGradient>
    </defs>
    <path
      d="M24 12c-4-5.5-7-8-11-8a8 8 0 0 0 0 16c4 0 7-2.5 11-8s7-8 11-8a8 8 0 0 1 0 16c-4 0-7-2.5-11-8z"
      fill="none"
      stroke="url(#spectrum-gradient)"
      strokeWidth="4"
      strokeLinecap="round"
    />
  </svg>
);
