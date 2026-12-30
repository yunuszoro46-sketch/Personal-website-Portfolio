import { defineConfig } from 'vite';
import { pageHtml } from './src/ui/content';

export default defineConfig({
  base: './',
  build: { target: 'es2022', chunkSizeWarningLimit: 900 },
  plugins: [{
    // The written portfolio ships inside the HTML, so it works without WebGL or JavaScript.
    name: 'portfolio-page',
    transformIndexHtml: { order: 'pre', handler: (html) => html.replace('<!--portfolio-->', () => pageHtml()) },
  }],
});
