import { defineConfig } from 'tsup';

export default defineConfig([
  {
    entry: ['src/index.tsx'],
    format: ['esm', 'cjs'],
    dts: true,
    clean: true,
    external: ['react', 'react-dom', 'react/jsx-runtime'],
    sourcemap: true,
    minify: true,
  },
  {
    // Node scanner: `chatly-widget/scan` + the `chatly` CLI bin. Kept out of the
    // browser bundle so the widget stays small.
    entry: { scan: 'src/scan.ts', cli: 'src/cli.ts' },
    format: ['esm'],
    dts: { entry: { scan: 'src/scan.ts' } },
    clean: false,
    sourcemap: false,
    minify: false,
    platform: 'node',
    banner: { js: '' },
  },
  {
    entry: { chatly: 'src/vanilla.tsx' },
    format: ['iife'],
    globalName: 'Chatly',
    clean: false,
    sourcemap: false,
    minify: true,
    noExternal: [/.*/],
    define: { 'process.env.NODE_ENV': '"production"' },
  },
]);
