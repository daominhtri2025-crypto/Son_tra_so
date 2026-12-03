import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import '@fontsource/be-vietnam-pro/400.css';
import '@fontsource/be-vietnam-pro/500.css';
import '@fontsource/be-vietnam-pro/600.css';
import '@fontsource/be-vietnam-pro/700.css';
import './index.css';

createRoot(document.getElementById('root')!).render(<App />);

// Lưu sẵn khung trang để trang khẩn cấp mở được khi mất mạng (chỉ ở bản build, tránh cache khi phát triển).
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => undefined);
  });
}
