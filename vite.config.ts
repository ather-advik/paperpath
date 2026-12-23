import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { defineConfig, type Plugin } from 'vite'

const headers = {
  'Content-Security-Policy': [
    "default-src 'none'",
    "script-src 'self' 'wasm-unsafe-eval'",
    "worker-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data:",
    "font-src 'self' blob:",
    "connect-src 'self'",
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'none'",
    "object-src 'none'",
  ].join('; '),
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
}

function runtimePaths(directory: string): string[] {
  return readdirSync(join('public', directory), { withFileTypes: true }).flatMap(entry => {
    const path = directory + '/' + entry.name
    return entry.isDirectory() ? runtimePaths(path) : [path]
  })
}

function staticRuntime(): Plugin {
  return {
    name: 'paperpath-static-runtime',
    apply: 'build',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const paths = [...Object.keys(bundle).filter(path => path.startsWith('assets/')),
        ...runtimePaths('runtime/ocr'), ...runtimePaths('runtime/pdf')].sort()
      const worker = readFileSync('scripts/runtime-cache.js', 'utf8')
      const version = createHash('sha256').update(worker).update(JSON.stringify(paths))
        .update(readFileSync('package-lock.json')).digest('hex').slice(0, 16)
      this.emitFile({
        type: 'asset',
        fileName: 'runtime-cache.js',
        source: `const BUILD_VERSION = ${JSON.stringify(version)};\nconst BUILD_ASSETS = ${JSON.stringify(paths)};\n${worker}`,
      })
      this.emitFile({
        type: 'asset',
        fileName: '_headers',
        source: '/*\n' + Object.entries(headers).map(([key, value]) => `  ${key}: ${value}\n`).join(''),
      })
    },
  }
}

export default defineConfig({
  plugins: [staticRuntime()],
  css: { postcss: { plugins: [] } },
  server: { headers },
  preview: { headers },
})
