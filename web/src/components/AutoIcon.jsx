/** An auto-rickshaw: tall rounded hood, sloping front, one front wheel. Deliberately unlike the car icon. */
export default function AutoIcon({ size = 22, ...rest }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...rest}>
      <path d="M3 17V7a3 3 0 0 1 3-3h7c2.5 0 4 1.5 5 4l1.2 3.2c1.1.4 1.8 1.2 1.8 2.3V17h-1" />
      <path d="M3 11h16" />
      <path d="M11 4v13" />
      <path d="M9 17h7" />
      <circle cx="6" cy="18" r="2.5" />
      <circle cx="18.5" cy="18" r="2.5" />
    </svg>
  );
}
