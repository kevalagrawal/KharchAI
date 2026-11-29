import { BrowserRouter } from 'react-router-dom';
import ConfigError from './components/common/ConfigError';
import ToastManager from './components/common/ToastManager';
import { AuthProvider } from './context/AuthContext';
import { DateRangeProvider } from './context/DateRangeContext';
import AppRoutes from './routes/AppRoutes';
import { isSupabaseConfigured } from './services/supabase';

export default function App() {
  if (!isSupabaseConfigured) return <ConfigError />;

  return (
    <BrowserRouter>
      <AuthProvider>
        <DateRangeProvider>
          <AppRoutes />
        </DateRangeProvider>
      </AuthProvider>
      <ToastManager />
    </BrowserRouter>
  );
}
