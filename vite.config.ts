import { defineConfig } from 'vite';
import { execSync } from 'node:child_process';

function gitHash(): string {
  try { return execSync('git rev-parse --short HEAD').toString().trim(); } catch { return 'dev'; }
}

const HASH = gitHash();

export default defineConfig({
  base: '/reindeer/',
  plugins: [{
    name: 'emit-version-json',
    // version.json is fetched with no-store by src/updateCheck.ts to spot a newer deploy.
    generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ hash: HASH }) }); }
  }],
  define: { __GIT_HASH__: JSON.stringify(HASH) }
});
