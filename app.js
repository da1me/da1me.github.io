// Development server. It rebuilds the browser code on every page load and
// answers only this computer.
import * as esbuild from 'esbuild'

const site = await esbuild.context({
  entryPoints: ['src/index.js'],
  bundle: true,
  splitting: true,
  format: 'esm',
  outdir: 'scripts/dist',
  target: 'es2019',
  sourcemap: true
})
await site.serve({ servedir: '.', host: '127.0.0.1', port: 8092 })
console.log('http://localhost:8092/')
