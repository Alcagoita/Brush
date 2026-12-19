import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    // Tests run on Node, where the Workers runtime module does not exist.
    alias: { 'cloudflare:workers': fileURLToPath(new URL('./src/__tests__/cloudflareWorkersStub.ts', import.meta.url)) },
  },
});
