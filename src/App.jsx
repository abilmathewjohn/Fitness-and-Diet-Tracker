import { useEffect } from 'react';
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { AppProvider } from './context/AppContext';
import { Toaster } from 'react-hot-toast';
import { seedDatabase } from './db/seeds';

import BottomNav from './components/BottomNav';
import ProfileScreen from './screens/ProfileScreen';
import DietScreen from './screens/DietScreen';
import GymScreen from './screens/GymScreen';
import AnalyticsScreen from './screens/AnalyticsScreen';
import CoachScreen from './screens/CoachScreen';
import SettingsScreen from './screens/SettingsScreen';

import './index.css';

function AppContent() {
  useEffect(() => {
    // Seed food/exercise dictionaries on first launch
    seedDatabase().catch(console.error);
  }, []);

  return (
    <>
      <Routes>
        <Route path="/" element={<Navigate to="/diet" replace />} />
        <Route path="/profile" element={<ProfileScreen />} />
        <Route path="/diet" element={<DietScreen />} />
        <Route path="/gym" element={<GymScreen />} />
        <Route path="/coach" element={<CoachScreen />} />
        <Route path="/analytics" element={<AnalyticsScreen />} />
        <Route path="/settings" element={<SettingsScreen />} />
      </Routes>
      <BottomNav />
      <Toaster
        position="top-center"
        toastOptions={{
          style: {
            background: 'var(--bg-card)',
            color: 'var(--text-primary)',
            border: '1px solid var(--border)',
            borderRadius: 10,
            fontSize: 14,
            fontFamily: 'Inter, sans-serif',
          },
          success: { iconTheme: { primary: '#22c55e', secondary: '#fff' } },
        }}
      />
    </>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AppProvider>
        <HashRouter>
          <AppContent />
        </HashRouter>
      </AppProvider>
    </ThemeProvider>
  );
}
