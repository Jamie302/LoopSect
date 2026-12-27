import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { AuthErrorBoundary } from './components/AuthErrorBoundary.tsx';
import { AuthProvider } from './contexts/AuthContext.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <AuthErrorBoundary>
    <AuthProvider>
      <App />
    </AuthProvider>
  </AuthErrorBoundary>
);
