/* eslint-disable no-console -- this module's interface is the browser console */
/**
 * A tiny shell in the browser console.
 *
 * Open DevTools and the site greets you with a pixel avatar and a short intro.
 * Then:   cd`posts`   cd`..`   cd`~`   list   ls   pwd   help
 *
 * JavaScript cannot parse a bare `cd ..`, so `cd` is a template tag:
 * cd`..` reads almost like the shell, and cd('..') works too.
 */
import type { Router } from 'vue-router'
import type { SupportedLocale } from './locale-routing'
import { isPublishedContent } from '~/content/publication'
import { siteConfig } from '~/site/config'
import { toPlannerDate } from './content-list'
import { getLocaleFromPath, getParentPath, hasConcreteRoute, localizeBareEntryPath } from './locale-routing'

export interface ShellChild {
  name: string
  path: string
  title: string
  date?: string
}

function clean(path: string) {
  return path.replace(/[?#].*$/, '').replace(/\/+$/, '') || '/'
}

/** Resolve a `cd` argument against the current path, like a shell would. */
export function resolveShellPath(currentPath: string, arg: string, fallbackLocale: SupportedLocale = 'zh'): string {
  const current = clean(currentPath)
  const locale = getLocaleFromPath(current) ?? fallbackLocale
  const home = `/${locale}`
  const input = arg.trim()

  if (!input || input === '~' || input === '/')
    return home
  if (input === '..')
    return getParentPath(current) ?? home

  let segments: string[]
  if (input.startsWith('~/'))
    segments = [locale, ...input.slice(2).split('/')]
  else if (input.startsWith('/'))
    segments = input.split('/')
  else
    segments = [...current.split('/'), ...input.split('/')]

  const out: string[] = []
  for (const segment of segments) {
    if (!segment || segment === '.')
      continue
    if (segment === '..') {
      // Never climb above the locale root
      if (out.length > 1)
        out.pop()
      continue
    }
    out.push(segment)
  }

  const resolved = `/${out.join('/')}`
  if (getLocaleFromPath(resolved))
    return resolved
  return localizeBareEntryPath(resolved, locale) ?? resolved
}

/** Direct children of a path: the "files" in this "directory". */
export function listShellChildren(
  path: string,
  routePaths: string[],
  meta: Map<string, { title: string, date?: string }>,
): ShellChild[] {
  const base = clean(path)
  const depth = base === '/' ? 0 : base.split('/').length - 1
  const seen = new Map<string, ShellChild>()

  for (const routePath of routePaths) {
    const candidate = clean(routePath)
    if (candidate === base || !candidate.startsWith(base === '/' ? '/' : `${base}/`))
      continue
    const parts = candidate.split('/').filter(Boolean)
    if (parts.length !== depth + 1 || candidate.includes(':'))
      continue
    const name = parts[depth]
    const info = meta.get(candidate)
    seen.set(candidate, { name, path: candidate, title: info?.title ?? '', date: info?.date })
  }

  return [...seen.values()].sort((a, b) => {
    if (a.date && b.date)
      return new Date(b.date).getTime() - new Date(a.date).getTime()
    if (a.date)
      return -1
    if (b.date)
      return 1
    return a.name.localeCompare(b.name)
  })
}

const copy = {
  zh: {
    hello: '你好，我是 pi-dal。',
    intro: '一个来自广东的学生，在代码、数学、物理和日常生活之间来回穿行。这里是我的公开园地，不求完整，只求诚实。',
    tryIt: '既然你打开了控制台，不妨用命令逛逛：',
    cd: '进入页面，如 cd`posts`、cd`..`、cd`~`',
    list: '查看当前页面的信息与内容',
    pwd: '当前位置',
    help: '再看一遍这些命令',
    notFound: '没有这个页面',
    here: '当前页面',
    children: '可以 cd 进去的页面',
    outline: '本页目录',
    nothing: '这里没有子页面。',
  },
  en: {
    hello: 'Hi, I\'m pi-dal.',
    intro: 'A student from Guangdong, wandering between code, mathematics, physics, and everyday life. This site is my public notebook: not complete, just honest.',
    tryIt: 'Since you opened the console, why not look around with a few commands:',
    cd: 'go somewhere, e.g. cd`posts`, cd`..`, cd`~`',
    list: 'show what is on this page',
    pwd: 'where you are',
    help: 'show these commands again',
    notFound: 'no such page',
    here: 'This page',
    children: 'Pages you can cd into',
    outline: 'Outline',
    nothing: 'Nothing below this page.',
  },
  ja: {
    hello: 'こんにちは、pi-dal です。',
    intro: '広東の学生で、コード、数学、物理、そして日々の暮らしのあいだを行き来しています。ここは完全さよりも正直さを大切にする、私の公開ノートです。',
    tryIt: 'せっかくコンソールを開いたので、コマンドで歩いてみませんか：',
    cd: 'ページへ移動。例：cd`posts`、cd`..`、cd`~`',
    list: 'このページの情報と中身を表示',
    pwd: '現在地',
    help: 'コマンドをもう一度表示',
    notFound: 'そのページはありません',
    here: 'このページ',
    children: 'cd で入れるページ',
    outline: '目次',
    nothing: 'この下にページはありません。',
  },
} as const

const style = {
  title: 'font: 600 16px/1.6 Georgia, serif; color: #337250;',
  body: 'font: 13px/1.7 Georgia, serif;',
  muted: 'font: 12px/1.7 ui-monospace, monospace; color: #888;',
  cmd: 'font: 600 12px/1.7 ui-monospace, monospace; color: #337250;',
}

/** Draw the avatar as chunky pixel art and return a data URL (circle-masked, posterized). */
async function pixelAvatar(src: string, grid = 28, scale = 7): Promise<string | null> {
  try {
    const img = new Image()
    img.decoding = 'async'
    img.src = src
    await img.decode()

    const small = document.createElement('canvas')
    small.width = small.height = grid
    const sctx = small.getContext('2d', { willReadFrequently: true })
    if (!sctx)
      return null
    const side = Math.min(img.naturalWidth, img.naturalHeight)
    sctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, grid, grid)

    const data = sctx.getImageData(0, 0, grid, grid)
    const r = grid / 2
    for (let y = 0; y < grid; y++) {
      for (let x = 0; x < grid; x++) {
        const i = (y * grid + x) * 4
        const inside = (x + 0.5 - r) ** 2 + (y + 0.5 - r) ** 2 <= r * r
        if (!inside) {
          data.data[i + 3] = 0
          continue
        }
        for (let c = 0; c < 3; c++)
          data.data[i + c] = Math.round(data.data[i + c] / 42.5) * 42.5
      }
    }
    sctx.putImageData(data, 0, 0)

    const big = document.createElement('canvas')
    big.width = big.height = grid * scale
    const bctx = big.getContext('2d')
    if (!bctx)
      return null
    bctx.imageSmoothingEnabled = false
    bctx.drawImage(small, 0, 0, big.width, big.height)
    return big.toDataURL('image/png')
  }
  catch {
    return null
  }
}

function localeOf(router: Router): keyof typeof copy {
  return getLocaleFromPath(router.currentRoute.value.path) ?? 'zh'
}

function printHelp(router: Router) {
  const t = copy[localeOf(router)]
  console.log(
    `%c${t.tryIt}\n%c  cd\`…\`  %c${t.cd}\n%c  list   %c${t.list}\n%c  pwd    %c${t.pwd}\n%c  help   %c${t.help}`,
    style.body,
    style.cmd,
    style.muted,
    style.cmd,
    style.muted,
    style.cmd,
    style.muted,
    style.cmd,
    style.muted,
  )
}

async function routeMeta() {
  const { contentEntries } = await import('~/content/content-entries')
  const meta = new Map<string, { title: string, date?: string }>()
  const unpublished = new Set<string>()
  for (const entry of contentEntries) {
    if (isPublishedContent(entry))
      meta.set(clean(entry.path), { title: entry.title, date: entry.date })
    else
      unpublished.add(clean(entry.path))
  }
  return { meta, unpublished }
}

async function printList(router: Router) {
  const locale = localeOf(router)
  const t = copy[locale]
  const path = clean(router.currentRoute.value.path)
  const { meta, unpublished } = await routeMeta()
  const info = meta.get(path)
  const title = info?.title || document.title.replace(/\s+[-–|·]\s+pi-dal$/, '')
  const description = document.querySelector<HTMLMetaElement>('meta[name="description"]')?.content
  const date = toPlannerDate(info?.date, locale)

  console.group(`%c${t.here}: ${title}`, style.title)
  console.log(`%cpath  %c${path}`, style.muted, style.body)
  if (date)
    console.log(`%cdate  %c${date.full} ${date.weekday}`, style.muted, style.body)
  console.log(`%clang  %c${locale}`, style.muted, style.body)
  if (description)
    console.log(`%cdesc  %c${description}`, style.muted, style.body)

  const routes = router.getRoutes()
    .map(record => record.path)
    .filter(p => !unpublished.has(clean(p)) && hasConcreteRoute(router.resolve(p)))
  const children = listShellChildren(path, routes, meta)

  if (children.length) {
    console.log(`%c${t.children}`, style.muted)
    console.table(children.map(child => ({
      cd: child.name,
      title: child.title,
      date: toPlannerDate(child.date, locale)?.full ?? '',
    })))
  }
  else {
    const headings = Array.from(document.querySelectorAll<HTMLElement>('article h2, article h3'))
    if (headings.length) {
      console.log(`%c${t.outline}`, style.muted)
      for (const h of headings) {
        const indent = h.tagName === 'H3' ? '    ' : '  '
        console.log(`%c${indent}${h.textContent?.replace(/#$/, '').trim()}`, style.body)
      }
    }
    else {
      console.log(`%c${t.nothing}`, style.muted)
    }
  }
  console.groupEnd()
}

async function printBanner(router: Router) {
  const t = copy[localeOf(router)]
  const avatar = await pixelAvatar(siteConfig.avatar)
  if (avatar) {
    const size = 196
    console.log(
      '%c ',
      `font-size: 1px; padding: ${size / 2}px; line-height: ${size}px; background: url(${avatar}) no-repeat center / ${size}px ${size}px;`,
    )
  }
  console.log(`%c${t.hello}\n%c${t.intro}`, style.title, style.body)
  printHelp(router)
}

type ShellWindow = Window & { __piDalShell?: boolean }

export function installConsoleShell(router: Router) {
  const w = window as ShellWindow
  if (w.__piDalShell)
    return
  w.__piDalShell = true

  function cd(strings: TemplateStringsArray | string = '', ...values: unknown[]) {
    const arg = typeof strings === 'string' ? strings : String.raw(strings, ...values)
    const current = router.currentRoute.value.path
    const target = resolveShellPath(current, arg)
    if (!hasConcreteRoute(router.resolve(target))) {
      console.warn(`cd: ${copy[localeOf(router)].notFound}: ${arg}`)
      return
    }
    router.push(target).then(() => console.log(`%c→ ${target}`, style.muted))
  }

  const define = (name: string, get: () => void) => Object.defineProperty(window, name, {
    configurable: true,
    get() {
      get()
    },
  })

  Object.defineProperty(window, 'cd', { configurable: true, value: cd })
  define('list', () => void printList(router))
  define('ls', () => void printList(router))
  define('pwd', () => console.log(`%c${clean(router.currentRoute.value.path)}`, style.body))
  define('help', () => printHelp(router))

  const run = () => void printBanner(router)
  if ('requestIdleCallback' in window)
    window.requestIdleCallback(run, { timeout: 3000 })
  else
    setTimeout(run, 1500)
}
