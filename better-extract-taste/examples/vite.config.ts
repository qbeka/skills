import { defineConfig } from 'vite'
import { cpSync, existsSync, readdirSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'

// Each example folder is a finished, static taste (index.html canvas, canvas.js, proof.html, taste.md).
// Vite serves them as is in dev; the build copies them next to the gallery untouched.
const root = resolve(import.meta.dirname)
const examples = readdirSync(root).filter((d) => statSync(join(root, d)).isDirectory() && existsSync(join(root, d, 'taste.md')))

export default defineConfig({
  server: { port: 5174, strictPort: true },
  preview: { port: 5174, strictPort: true },
  build: { outDir: 'dist', emptyOutDir: true },
  plugins: [{
    name: 'copy-examples',
    apply: 'build',
    closeBundle() {
      for (const d of [...examples, 'before-after', 'site']) {
        if (existsSync(join(root, d))) cpSync(join(root, d), join(root, 'dist', d), { recursive: true, filter: (p) => !/[/\\](check|capture)([/\\]|$)/.test(p) || /(great-wave|tidepool)[/\\]capture/.test(p) })
      }
    },
  }],
})
