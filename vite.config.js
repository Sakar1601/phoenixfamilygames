import { defineConfig } from 'vite';
import { relay } from './server/relay.js';
export default defineConfig({ plugins: [relay()], build: { target: 'es2020', chunkSizeWarningLimit: 900 } });
