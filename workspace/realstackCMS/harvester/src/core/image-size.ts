/** Lecture des dimensions d'une image (PNG/JPEG/GIF/WebP) sans d\u00e9pendance native. */
export function imageSize(buf: Buffer): { width: number | null; height: number | null } {
  if (buf.length < 24) return { width: null, height: null }
  // PNG : signature + IHDR (width/height big-endian en 16..24)
  if (buf.subarray(1, 4).toString('ascii') === 'PNG') {
    return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) }
  }
  // GIF : dimensions little-endian en 6..10
  if (buf.subarray(0, 4).toString('ascii') === 'GIF8') {
    return { width: buf.readUInt16LE(6), height: buf.readUInt16LE(8) }
  }
  // WebP : RIFF....WEBP puis chunk VP8/VP8L/VP8X
  if (buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') {
    const chunk = buf.subarray(12, 16).toString('ascii')
    if (chunk === 'VP8X' && buf.length > 30) {
      return { width: 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16)), height: 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16)) }
    }
    if (chunk === 'VP8 ' && buf.length > 30) {
      return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff }
    }
    if (chunk === 'VP8L' && buf.length > 25) {
      const b = buf.readUInt32LE(21)
      return { width: (b & 0x3fff) + 1, height: ((b >> 14) & 0x3fff) + 1 }
    }
    return { width: null, height: null }
  }
  // JPEG : scan des marqueurs SOF (0xC0-0xCF hors C4/C8/CC)
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    let offset = 2
    while (offset + 9 < buf.length) {
      if (buf[offset] !== 0xff) {
        offset += 1
        continue
      }
      const marker = buf[offset + 1]
      const len = buf.readUInt16BE(offset + 2)
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        return { height: buf.readUInt16BE(offset + 5), width: buf.readUInt16BE(offset + 7) }
      }
      offset += 2 + len
    }
  }
  return { width: null, height: null }
}
