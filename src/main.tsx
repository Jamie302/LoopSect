import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { AuthErrorBoundary } from './components/AuthErrorBoundary.tsx';
import { AuthProvider } from './contexts/AuthContext.tsx';
import './index.css';

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Ignore registration errors in restricted preview frames
    });
  });
}

createRoot(document.getElementById('root')!).render(
  <AuthErrorBoundary>
    <AuthProvider>
      <App />
    </AuthProvider>
  </AuthErrorBoundary>
);
