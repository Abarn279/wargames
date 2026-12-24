import { defineConfig, type Plugin } from 'vite';

/**
 * Emits a classic deferred script instead of a module, so the built game also
 * runs from file:// and from sandboxed frames where module CORS checks fail.
 */
function classicScript(): Plugin {
  return {
    name: 'classic-script',
    apply: 'build',
    enforce: 'post',
    transformIndexHtml: (html) =>
      html
        .replace(/<script type="module" crossorigin/g, '<script defer')
        .replace(/ crossorigin/g, ''),
  };
}

export default defineConfig({
  base: './',
  plugins: [classicScript()],
  build: {
    modulePreload: false,
    chunkSizeWarningLimit: 900,
    // One stylesheet, linked from the page, so nothing shows unstyled.
    cssCodeSplit: false,
    rollupOptions: { output: { format: 'iife' } },
  },
});
