import { plateFormat, plateMask } from '@/lib/format';

/** An Indian number plate: white plate, dark border and a small blue "IND" strip. */
export default function Plate({ number, masked, size = 'md' }) {
  const text = number ? (masked ? plateMask(number) : plateFormat(number)) : 'MH 31 AB 1234';
  return (
    <span className={`plate plate-${size} ${number ? '' : 'plate-empty'}`}>
      <span className="plate-strip">IND</span>
      <span className="plate-text">{text}</span>
    </span>
  );
}
