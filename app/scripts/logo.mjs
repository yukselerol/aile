/**
 * Aile uygulaması ikon üretimi — kaynak: docs/logo-kaynak.png (kare portre)
 *   node scripts/logo.mjs
 */
import sharp from 'sharp'
import { mkdirSync } from 'node:fs'

mkdirSync('public', { recursive: true })
const SRC = '../docs/logo-kaynak.png'

// Yüzü kadraja almak için hafif üstten kırpma (kaynak 1254x1254 kare)
const square = (size) =>
  sharp(SRC)
    .resize(size, size, { fit: 'cover', position: 'top' })
    .modulate({ saturation: 1.02 })
    .sharpen({ sigma: 0.4 })

async function png(size, file, opts = {}) {
  await square(size)
    .png({ compressionLevel: 9, palette: true, quality: 94, effort: 10, ...opts })
    .toFile(file)
  console.log('✓', file)
}

await png(192, 'public/icon-192.png')
await png(512, 'public/icon-512.png')
await png(180, 'public/apple-touch-icon.png')
await png(32, 'public/favicon-32.png', { palette: true, quality: 100 })

// Maskable: güvenli alan için %80'e küçült, kenarları görselin kendi zemin rengiyle doldur
const MASK = 512
const inner = Math.round(MASK * 0.8)
const base = await sharp(SRC).resize(inner, inner, { fit: 'cover', position: 'top' }).png().toBuffer()
const bg = await sharp(SRC).resize(1, 1).raw().toBuffer({ resolveWithObject: true })
const [r, g, b] = [bg.data[0], bg.data[1], bg.data[2]]
await sharp({ create: { width: MASK, height: MASK, channels: 3, background: { r, g, b } } })
  .composite([{ input: base, gravity: 'centre' }])
  .png({ compressionLevel: 9, palette: true, quality: 94, effort: 10 })
  .toFile('public/icon-maskable-512.png')
console.log('✓ public/icon-maskable-512.png')

// Uygulama içi logo (giriş ekranı, splash)
await sharp(SRC)
  .resize(256, 256, { fit: 'cover', position: 'top' })
  .png({ compressionLevel: 9, palette: true, quality: 94, effort: 10 })
  .toFile('public/logo.png')
console.log('✓ public/logo.png')
