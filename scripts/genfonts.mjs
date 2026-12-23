// Generates src/lib/fontFaces.ts from the Fontsource CSS files.
import { readFileSync, writeFileSync } from 'node:fs'
const root = process.argv[2]
const sources = [
  ['Instrument Serif', '@fontsource/instrument-serif/400.css'],
  ['Instrument Serif', '@fontsource/instrument-serif/400-italic.css'],
  ['Inter', '@fontsource-variable/inter/wght.css'],
  ['JetBrains Mono', '@fontsource-variable/jetbrains-mono/wght.css'],
]
const faces = []
for (const [family, file] of sources) {
  const css = readFileSync(`${root}/node_modules/${file}`, 'utf8')
  for (const block of css.match(/@font-face\s*{[^}]*}/g)) {
    const get = (p) => block.match(new RegExp(`${p}:\\s*([^;]+);`))?.[1].trim()
    const src = block.match(/url\(\.\/files\/([^)]+\.woff2)\)/)[1]
    const pkg = file.split('/').slice(0, 2).join('/')
    faces.push({ family, style: get('font-style'), weight: get('font-weight'), range: get('unicode-range'), path: `${pkg}/files/${src}` })
  }
}
const ident = (p) => p.split('/').pop().replace('.woff2', '').replace(/[^a-zA-Z0-9]+(.)/g, (_, c) => c.toUpperCase())
let out = `// Generated from the Fontsource CSS by scripts/genfonts.mjs. Do not edit by hand.
// The same Google Fonts families as before, bundled with the app so they load offline and so the PNG
// export can embed them without any network request.
import type { FontFaceSpec } from './fonts'
${faces.map((f) => `import ${ident(f.path)} from '${f.path}'`).join('\n')}

export const FONT_FACES: FontFaceSpec[] = [
${faces
  .map(
    (f) => `  {
    family: '${f.family}',
    style: '${f.style}',
    weight: '${f.weight}',
    unicodeRange: '${f.range}',
    url: ${ident(f.path)},
    inline: () => import('${f.path}?inline').then((m) => m.default),
  },`,
  )
  .join('\n')}
]
`
writeFileSync(`${root}/src/lib/fontFaces.ts`, out)
console.log(faces.length, 'faces')
