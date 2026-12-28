import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // The Worker imports a few files from the app's src/, whose nearest tsconfig
  // extends an app package CI does not install here.
  oxc: { tsconfig: false } as object,
  resolve: {
    // Tests run on Node, where the Workers runtime module does not exist.
    alias: { 'cloudflare:workers': fileURLToPath(new URL('./src/__tests__/cloudflareWorkersStub.ts', import.meta.url)) },
  },
});
