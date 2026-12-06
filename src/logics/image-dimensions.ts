import fs from 'node:fs'
import { resolve } from 'node:path'

export interface ImageDimensions {
  width: number
  height: number
}

const dimensionCache = new Map<string, ImageDimensions | null>()
const webpVariantCache = new Map<string, string | null>()
const WEBP_UPGRADEABLE_RE = /\.(?:jpe?g|png|gif|heic)$/i

function parsePng(buf: Buffer): ImageDimensions | null {
  if (buf.length < 24 || buf[0] !== 0x89 || buf[1] !== 0x50 || buf[2] !== 0x4E || buf[3] !== 0x47)
    return null
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
  }
}

function parseGif(buf: Buffer): ImageDimensions | null {
  if (buf.length < 10 || buf.toString('ascii', 0, 3) !== 'GIF')
    return null
  return {
    width: buf.readUInt16LE(6),
    height: buf.readUInt16LE(8),
  }
}

function parseWebp(buf: Buffer): ImageDimensions | null {
  if (buf.length < 30 || buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WEBP')
    return null
  const chunk = buf.toString('ascii', 12, 16)
  if (chunk === 'VP8X') {
    const width = 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16))
    const height = 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16))
    return { width, height }
  }
  if (chunk === 'VP8 ' && buf.length >= 30) {
    return {
      width: buf.readUInt16LE(26) & 0x3FFF,
      height: buf.readUInt16LE(28) & 0x3FFF,
    }
  }
  if (chunk === 'VP8L' && buf.length >= 25) {
    const bits = buf.readUInt32LE(21)
    return {
      width: (bits & 0x3FFF) + 1,
      height: ((bits >> 14) & 0x3FFF) + 1,
    }
  }
  return null
}

function parseJpeg(buf: Buffer): ImageDimensions | null {
  if (buf.length < 4 || buf[0] !== 0xFF || buf[1] !== 0xD8)
    return null
  let offset = 2
  while (offset + 4 < buf.length) {
    if (buf[offset] !== 0xFF)
      return null
    while (offset < buf.length && buf[offset] === 0xFF)
      offset++
    if (offset >= buf.length)
      return null
    const marker = buf[offset++]
    // Standalone markers without length
    if (marker === 0xD8 || marker === 0xD9 || marker === 0x01 || (marker >= 0xD0 && marker <= 0xD7))
      continue
    if (offset + 2 > buf.length)
      return null
    const size = buf.readUInt16BE(offset)
    if (size < 2)
      return null
    // SOF0..SOF3, SOF5..SOF7, SOF9..SOF11, SOF13..SOF15
    const isSof = (marker >= 0xC0 && marker <= 0xC3)
      || (marker >= 0xC5 && marker <= 0xC7)
      || (marker >= 0xC9 && marker <= 0xCB)
      || (marker >= 0xCD && marker <= 0xCF)
    if (isSof && offset + 7 <= buf.length) {
      return {
        height: buf.readUInt16BE(offset + 3),
        width: buf.readUInt16BE(offset + 5),
      }
    }
    offset += size
  }
  return null
}

export function parseImageDimensionsBuffer(buf: Buffer): ImageDimensions | null {
  return parsePng(buf) ?? parseGif(buf) ?? parseWebp(buf) ?? parseJpeg(buf)
}

export function readPublicImageDimensions(src: string, publicDir = resolve(process.cwd(), 'public')): ImageDimensions | null {
  if (!src.startsWith('/') || src.startsWith('//'))
    return null

  const cleanPath = src.split(/[?#]/, 1)[0]
  let decodedPath: string
  try {
    decodedPath = decodeURIComponent(cleanPath)
  }
  catch {
    decodedPath = cleanPath
  }

  const filePath = resolve(publicDir, decodedPath.replace(/^\/+/, ''))
  if (!filePath.startsWith(publicDir))
    return null

  if (dimensionCache.has(filePath))
    return dimensionCache.get(filePath)!

  let result: ImageDimensions | null = null
  try {
    if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
      const buf = fs.readFileSync(filePath)
      result = parseImageDimensionsBuffer(buf)
    }
    if (!result && WEBP_UPGRADEABLE_RE.test(filePath)) {
      const webpFilePath = filePath.replace(WEBP_UPGRADEABLE_RE, '.webp')
      if (fs.existsSync(webpFilePath) && fs.statSync(webpFilePath).isFile())
        result = parseImageDimensionsBuffer(fs.readFileSync(webpFilePath))
    }
  }
  catch {
    result = null
  }

  dimensionCache.set(filePath, result)
  return result
}

export function resolvePublicWebpVariant(src: string, publicDir = resolve(process.cwd(), 'public')): string | null {
  if (!src.startsWith('/') || src.startsWith('//'))
    return null

  const cleanPath = src.split(/[?#]/, 1)[0]
  if (!WEBP_UPGRADEABLE_RE.test(cleanPath))
    return null

  const suffix = src.slice(cleanPath.length)
  const webpCleanPath = cleanPath.replace(WEBP_UPGRADEABLE_RE, '.webp')

  let decodedPath: string
  try {
    decodedPath = decodeURIComponent(webpCleanPath)
  }
  catch {
    decodedPath = webpCleanPath
  }

  const filePath = resolve(publicDir, decodedPath.replace(/^\/+/, ''))
  if (!filePath.startsWith(publicDir))
    return null

  if (webpVariantCache.has(filePath))
    return webpVariantCache.get(filePath) ? `${webpCleanPath}${suffix}` : null

  const exists = fs.existsSync(filePath) && fs.statSync(filePath).isFile()
  webpVariantCache.set(filePath, exists ? webpCleanPath : null)
  return exists ? `${webpCleanPath}${suffix}` : null
}
