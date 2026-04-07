import { Routes, Route, Navigate } from 'react-router-dom';
import { useAppStore } from './store/useAppStore';
import Onboarding from './pages/Onboarding';
import Home from './pages/Home';
import AddFood from './pages/AddFood';
import Dashboard from './pages/Dashboard';
import Articles from './pages/Articles';
import BottomNav from './components/BottomNav';

export default function App() {
  const gender = useAppStore((s) => s.gender);

  return (
    <div className="phone">
      {!gender ? (
        <Routes>
          <Route path="*" element={<Onboarding />} />
        </Routes>
      ) : (
        <>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/add/:slot" element={<AddFood />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/articles" element={<Articles />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          <BottomNav />
        </>
      )}
    </div>
  );
}
