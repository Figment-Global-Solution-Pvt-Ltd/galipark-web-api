export default function Logo({ onDark }) {
  return (
    <span className={`logo ${onDark ? 'logo-dark' : ''}`}>
      <span className="logo-mark">P</span>
      <span className="logo-word">Gali<b>Park</b></span>
    </span>
  );
}
