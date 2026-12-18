import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import basicSsl from '@vitejs/plugin-basic-ssl';

// "@" means the src folder, so imports look like: import { rupee } from '@/lib/format'
// In development, calls to /api go to the Node server, so the browser sees one address and there is no CORS to think about.
// When hosting, put the website and /api behind one domain (or set VITE_API_URL when building).
const API = process.env.VITE_DEV_API ?? 'http://localhost:4000';

export default defineConfig({
  // npm run dev:https turns on a self-signed certificate. A phone only allows the live camera on https (or localhost).
  plugins: [react(), ...(process.env.VITE_HTTPS ? [basicSsl()] : [])],
  resolve: { alias: { '@': '/src' } },
  server: { host: true, port: 5173, proxy: { '/api': API } }, // host: true lets your phone open it on the same Wi-Fi
});
