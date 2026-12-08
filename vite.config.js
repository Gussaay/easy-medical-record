import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' so the same build runs from Firebase Hosting, inside the
// Capacitor WebView and from a static preview, as in the Child Health app.
export default defineConfig({
  base: './',
  plugins: [react()],
  test: { environment: 'node' },
});
