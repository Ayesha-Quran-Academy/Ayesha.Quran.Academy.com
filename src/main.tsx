import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

(window as Window & { __AQA_MOUNTED__?: boolean }).__AQA_MOUNTED__ = true;
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  registerSW({ immediate: true });
}
createRoot(document.getElementById('root')!).render(<App />);
