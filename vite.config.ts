import { defineConfig } from 'vite';
import { execSync } from 'node:child_process';

function gitHash(): string {
  try { return execSync('git rev-parse --short HEAD').toString().trim(); } catch { return 'dev'; }
}

export default defineConfig({
  base: '/reindeer/',
  define: { __GIT_HASH__: JSON.stringify(gitHash()) }
});
