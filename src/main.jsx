import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import App from './App';

import { ThemeProvider } from './context/ThemeContext';
import { SettingsProvider } from './context/SettingsContext';
import { AuthProvider } from './context/AuthContext';

import './styles/global.css';
import './styles/auth.css';
import './styles/chat.css';
import './styles/modals.css';
import './styles/settings.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <ThemeProvider>
        <SettingsProvider>
          <AuthProvider>
            <App />
            <Toaster
              position="top-center"
              toastOptions={{
                duration: 3200,
                style: {
                  borderRadius: '14px',
                  background: 'var(--surface-elevated)',
                  color: 'var(--text-primary)',
                  boxShadow: 'var(--shadow-lg)',
                  fontSize: '14px',
                  fontWeight: 500,
                  maxWidth: '92vw',
                },
              }}
            />
          </AuthProvider>
        </SettingsProvider>
      </ThemeProvider>
    </BrowserRouter>
  </React.StrictMode>
);
