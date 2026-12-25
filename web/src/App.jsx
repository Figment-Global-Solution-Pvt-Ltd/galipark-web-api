import { Navigate, Route, Routes, useParams } from 'react-router-dom';
import Layout from '@/components/Layout';
import Explore from '@/pages/Explore';
import Keeper from '@/pages/Keeper';
import LiveCity from '@/pages/LiveCity';
import MapPage from '@/pages/MapPage';
import Book from '@/pages/Book';
import Session from '@/pages/Session';
import Summary from '@/pages/Summary';
import MyParking from '@/pages/MyParking';
import Vehicles from '@/pages/Vehicles';
import Profile from '@/pages/Profile';
import Admin from '@/pages/Admin';
import Host from '@/pages/Host';
import HostAdd from '@/pages/HostAdd';
import HostQr from '@/pages/HostQr';
import Posters from '@/pages/Posters';
import Scan from '@/pages/Scan';
import Stand from '@/pages/Stand';
import Impact from '@/pages/Impact';
import Demo from '@/pages/Demo';
import DemoQr from '@/pages/DemoQr';

// QR stickers hold galipark://slot/CODE. On the web the same code lives at /slot/CODE, so a phone camera can open it.
const SlotLink = () => <Navigate to={`/book/${useParams().code}`} replace />;

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Explore />} />
        <Route path="/keeper" element={<Keeper />} />
        <Route path="/stand" element={<Stand />} />
        <Route path="/live" element={<LiveCity />} />
        <Route path="/map" element={<MapPage />} />
        <Route path="/posters" element={<Posters />} />
        <Route path="/scan" element={<Scan />} />
        <Route path="/book" element={<Book />} />
        <Route path="/book/:slotId" element={<Book />} />
        <Route path="/slot/:code" element={<SlotLink />} />
        <Route path="/session/:id" element={<Session />} />
        <Route path="/summary/:id" element={<Summary />} />
        <Route path="/parking" element={<MyParking />} />
        <Route path="/vehicles" element={<Vehicles />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/host" element={<Host />} />
        <Route path="/host/add" element={<HostAdd />} />
        <Route path="/host/qr/:id" element={<HostQr />} />
        <Route path="/admin" element={<Admin />} />
        <Route path="/impact" element={<Impact />} />
        <Route path="/demo" element={<Demo />} />
        <Route path="/demo/qr" element={<DemoQr />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
