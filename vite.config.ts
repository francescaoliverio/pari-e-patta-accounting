import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

/** The policy of the real site, so that `npm run preview` shows what it would block. */
const securityPolicy = /Content-Security-Policy: (.+)/.exec(readFileSync('public/_headers', 'utf8'))?.[1]
if (!securityPolicy) throw new Error('Missing security policy in public/_headers')

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  preview: { headers: { 'Content-Security-Policy': securityPolicy } },
  build: {
    // The browsers with `Temporal` know all the CSS of the app. For older ones `light-dark()` would be rewritten in a way that ignores the chosen theme
    cssTarget: ['chrome144', 'safari27.3', 'firefox139'],
    /** Keeps the fonts out of the CSS, where the security policy blocks them. The other small files follow the default. */
    assetsInlineLimit: (path) => (path.endsWith('.woff2') ? false : undefined),
  },
  test: {
    include: ['{src,scripts,tests}/**/*.test.ts'],
  },
})
