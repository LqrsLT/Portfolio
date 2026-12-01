import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // node by default, the few tests that render react opt into jsdom with a
    // "@vitest-environment jsdom" docblock
    environment: 'node',
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
    // node 25 ships its own localStorage, an empty one without a backing file,
    // and it wins over jsdom's
    execArgv: ['--no-experimental-webstorage'],
  },
});
