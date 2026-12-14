import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Port 5173 is one of the origins the backend's CORS configuration allows, so keep it fixed.
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, strictPort: true },
});
