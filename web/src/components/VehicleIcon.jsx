import { Bike, CarFront } from 'lucide-react';

export default function VehicleIcon({ type, size = 22 }) {
  return type === 'car' ? <CarFront size={size} aria-hidden /> : <Bike size={size} aria-hidden />;
}
