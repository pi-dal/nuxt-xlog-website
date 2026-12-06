import fs from 'node:fs'
import { resolve } from 'node:path'

export interface ImageDimensions {
  width: number
  height: number
}

export interface PublicImageVariants {
  avifSrcset?: string
  hasResponsive: boolean
  mp4?: string
  poster?: string
  webpSrcset?: string
}

const dimensionCache = new Map<string, ImageDimensions | null>()
const fileExistsCache = new Map<string, boolean>()
const WEBP_UPGRADEABLE_RE = /\.(?:jpe?g|png|gif|heic)$/i
const RASTER_EXT_RE = /\.(?:jpe?g|png|webp|gif|heic)$/i
const GIF_EXT_RE = /\.gif$/i

function existsFile(filePath: string): boolean {
  const cached = fileExistsCache.get(filePath)
  if (cached !== undefined)
    return cached
  const exists = fs.existsSync(filePath) && fs.statSync(filePath).isFile()
  fileExistsCache.set(filePath, exists)
  return exists
}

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

function resolvePublicFile(src: string, publicDir: string) {
  if (!src.startsWith('/') || src.startsWith('//'))
    return null
  const cleanPath = src.split(/[?#]/, 1)[0]
  const suffix = src.slice(cleanPath.length)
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
  return { cleanPath, decodedPath, filePath, suffix }
}

export function readPublicImageDimensions(src: string, publicDir = resolve(process.cwd(), 'public')): ImageDimensions | null {
  const resolved = resolvePublicFile(src, publicDir)
  if (!resolved)
    return null

  const { filePath } = resolved
  if (dimensionCache.has(filePath))
    return dimensionCache.get(filePath)!

  let result: ImageDimensions | null = null
  try {
    if (existsFile(filePath)) {
      const buf = fs.readFileSync(filePath)
      result = parseImageDimensionsBuffer(buf)
    }
    if (!result && WEBP_UPGRADEABLE_RE.test(filePath)) {
      const webpFilePath = filePath.replace(WEBP_UPGRADEABLE_RE, '.webp')
      if (existsFile(webpFilePath))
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
  const resolved = resolvePublicFile(src, publicDir)
  if (!resolved || !WEBP_UPGRADEABLE_RE.test(resolved.cleanPath))
    return null
  const webpCleanPath = resolved.cleanPath.replace(WEBP_UPGRADEABLE_RE, '.webp')
  const webpFilePath = resolved.filePath.replace(WEBP_UPGRADEABLE_RE, '.webp')
  return existsFile(webpFilePath) ? `${webpCleanPath}${resolved.suffix}` : null
}

export function resolvePublicImageVariants(src: string, publicDir = resolve(process.cwd(), 'public')): PublicImageVariants | null {
  const resolved = resolvePublicFile(src, publicDir)
  if (!resolved || !RASTER_EXT_RE.test(resolved.cleanPath))
    return null

  const { cleanPath, filePath, suffix } = resolved
  const baseUrl = cleanPath.replace(RASTER_EXT_RE, '')
  const baseFile = filePath.replace(RASTER_EXT_RE, '')

  if (GIF_EXT_RE.test(cleanPath) && existsFile(`${baseFile}.mp4`)) {
    const poster = existsFile(`${baseFile}.poster.webp`) ? `${baseUrl}.poster.webp${suffix}` : undefined
    return {
      hasResponsive: false,
      mp4: `${baseUrl}.mp4${suffix}`,
      poster,
    }
  }

  const dims = readPublicImageDimensions(src, publicDir)
  const fullWidth = dims?.width || 1440

  const hasAvif720 = existsFile(`${baseFile}-720.avif`)
  const hasAvifFull = existsFile(`${baseFile}.avif`)
  let avifSrcset: string | undefined
  if (hasAvif720 && hasAvifFull)
    avifSrcset = `${baseUrl}-720.avif${suffix} 720w, ${baseUrl}.avif${suffix} ${fullWidth}w`
  else if (hasAvif720)
    avifSrcset = `${baseUrl}-720.avif${suffix}`
  else if (hasAvifFull)
    avifSrcset = `${baseUrl}.avif${suffix}`

  const hasWebp720 = existsFile(`${baseFile}-720.webp`)
  const hasWebpFull = existsFile(`${baseFile}.webp`)
  let webpSrcset: string | undefined
  if (hasWebp720 && hasWebpFull)
    webpSrcset = `${baseUrl}-720.webp${suffix} 720w, ${baseUrl}.webp${suffix} ${fullWidth}w`
  else if (hasWebp720)
    webpSrcset = `${baseUrl}-720.webp${suffix}`
  else if (hasWebpFull && !cleanPath.toLowerCase().endsWith('.webp'))
    webpSrcset = `${baseUrl}.webp${suffix}`

  if (!avifSrcset && !webpSrcset)
    return null

  return {
    avifSrcset,
    hasResponsive: Boolean((hasAvif720 && hasAvifFull) || (hasWebp720 && hasWebpFull)),
    webpSrcset,
  }
}
