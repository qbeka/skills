// Read the real family name out of a font file (woff2, woff, ttf, otf).
// Build tools often serve faces under aliases like "Sans"; the file still knows.
import { brotliDecompressSync, inflateSync } from 'node:zlib'

const KNOWN = ['cmap', 'head', 'hhea', 'hmtx', 'maxp', 'name', 'OS/2', 'post', 'cvt ', 'fpgm', 'glyf', 'loca', 'prep', 'CFF ', 'VORG', 'EBDT', 'EBLC', 'gasp', 'hdmx', 'kern', 'LTSH', 'PCLT', 'VDMX', 'vhea', 'vmtx', 'BASE', 'GDEF', 'GPOS', 'GSUB', 'EBSC', 'JSTF', 'MATH', 'CBDT', 'CBLC', 'COLR', 'CPAL', 'SVG ', 'sbix', 'acnt', 'avar', 'bdat', 'bloc', 'bsln', 'cvar', 'fdsc', 'feat', 'fmtx', 'fvar', 'gvar', 'hsty', 'just', 'lcar', 'mort', 'morx', 'opbd', 'prop', 'trak', 'Zapf', 'Silf', 'Glat', 'Gloc', 'Feat', 'Sill']

function b128(buf, o) {
  let v = 0
  for (let i = 0; i < 5; i++) { const b = buf[o.i++]; v = v * 128 + (b & 127); if (!(b & 128)) return v }
  throw new Error('bad UIntBase128')
}

function nameTable(t) {
  const count = t.readUInt16BE(2), base = t.readUInt16BE(4), found = {}
  for (let i = 0; i < count; i++) {
    const r = 6 + i * 12, plat = t.readUInt16BE(r), id = t.readUInt16BE(r + 6), len = t.readUInt16BE(r + 8), off = base + t.readUInt16BE(r + 10)
    if (id !== 1 && id !== 16) continue
    const s = t.subarray(off, off + len)
    const str = plat === 3 || plat === 0 ? String.fromCharCode(...Array.from({ length: len >> 1 }, (_, k) => s.readUInt16BE(k * 2))) : s.toString('latin1')
    if (familyLike(str) && (!found[id] || plat === 3)) found[id] = str
  }
  return found[16] || found[1] || null
}

/** a family name, not a copyright line, foundry credit or licence note that a subsetter left in the name slot,
 *  nor the scrambled string an obfuscated web font carries ("Stouawxlkxpxuzlkldekjtmjnzc": a long consonant run, few vowels) */
const scrambled = (s) => s.split(/[\s._-]+/).some((w) => w.length >= 10 && /[b-df-hj-np-tv-xz]{5,}/i.test(w) && (w.match(/[aeiouy]/gi) || []).length / w.length < 0.2)
export const familyLike = (s) => !!s && s.trim().length >= 2 && s.length <= 40 && !/copyright|©|\(c\)|foundry|reserved|licen[cs]e|trademark|https?:|www\.|\.com\b/i.test(s) && /^[\p{L}\p{N} ._'&+-]+$/u.test(s.trim()) && !scrambled(s)

export function fontName(buf) {
  const sig = buf.toString('latin1', 0, 4)
  if (sig === 'wOF2') {
    const n = buf.readUInt16BE(12), size = buf.readUInt32BE(20), o = { i: 48 }
    const dir = []
    for (let k = 0; k < n; k++) {
      const f = buf[o.i++], tag = (f & 63) === 63 ? buf.toString('latin1', o.i, (o.i += 4)) : KNOWN[f & 63]
      const len = b128(buf, o), ver = f >> 6
      const transformed = tag === 'glyf' || tag === 'loca' ? ver !== 3 : ver !== 0
      dir.push({ tag, len: transformed ? b128(buf, o) : len })
    }
    const data = brotliDecompressSync(buf.subarray(o.i, o.i + size))
    let at = 0
    for (const d of dir) { if (d.tag === 'name') return nameTable(data.subarray(at, at + d.len)); at += d.len }
    return null
  }
  if (sig === 'wOFF') {
    const n = buf.readUInt16BE(12)
    for (let k = 0; k < n; k++) {
      const r = 44 + k * 20
      if (buf.toString('latin1', r, r + 4) !== 'name') continue
      const off = buf.readUInt32BE(r + 4), comp = buf.readUInt32BE(r + 8), orig = buf.readUInt32BE(r + 12)
      const raw = buf.subarray(off, off + comp)
      return nameTable(comp < orig ? inflateSync(raw) : raw)
    }
    return null
  }
  if (sig === '\0\x01\0\0' || sig === 'OTTO' || sig === 'true') {
    const n = buf.readUInt16BE(4)
    for (let k = 0; k < n; k++) {
      const r = 12 + k * 16
      if (buf.toString('latin1', r, r + 4) === 'name') { const off = buf.readUInt32BE(r + 8), len = buf.readUInt32BE(r + 12); return nameTable(buf.subarray(off, off + len)) }
    }
  }
  return null
}

/** fetch a face and return its family name, or null */
export async function remoteFontName(url) {
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(5000) })
    if (!r.ok) return null
    return fontName(Buffer.from(await r.arrayBuffer()))
  } catch { return null }
}
