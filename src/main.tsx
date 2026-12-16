import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
import { registerServiceWorker, subscribeToWebPushNotifications } from './services/notificationService';

// Registrazione del Service Worker per Web Push e funzionalità offline PWA
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    registerServiceWorker().then((reg) => {
      if (reg && 'Notification' in window && Notification.permission === 'granted') {
        subscribeToWebPushNotifications().catch(() => {});
      }
    });
  });
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
