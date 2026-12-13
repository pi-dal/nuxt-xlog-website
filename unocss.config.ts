import {
  defineConfig,
  presetAttributify,
  presetIcons,
  presetWind3,
  transformerDirectives,
} from 'unocss'

function isValidArbitraryProperty(candidate: string) {
  const match = candidate.match(/^\[([^:]+):.+\]$/)
  if (!match)
    return true

  return /^-{0,2}[a-z][a-z0-9-]*$/.test(match[1].trim())
}

export default defineConfig({
  content: {
    pipeline: {
      exclude: [
        /src\/components\/(?:slides|shiki|qrcode|quansync|photos|icons)\//,
        /src\/components\/ArtPlum\.vue$/,
      ],
    },
  },
  safelist: ['motion-safe:journal-turn'],
  blocklist: [
    candidate => candidate.startsWith('[') && candidate.endsWith(']') && !isValidArbitraryProperty(candidate),
  ],
  theme: {
    colors: {
      ink: 'var(--c-fg-deep)',
      muted: 'var(--c-fg-muted)',
      pine: 'var(--c-accent)',
    },
    easing: { journal: 'var(--ease-out)' },
    fontFamily: {
      // One text face for the whole site (self-hosted Source Serif 4 + system CJK serif).
      serif: 'var(--font-text)',
      sans: 'ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, PingFang SC, Hiragino Sans, Noto Sans CJK SC, sans-serif',
      mono: 'var(--font-mono)',
    },
  },
  shortcuts: [
    {
      'bg-base': 'bg-[var(--c-bg)]',
      'color-base': 'text-[var(--c-fg)]',
      'border-base': 'border-[var(--c-line)]',
      // A transparent, named sheet supplies the two faces of the fold during navigation only.
      'journal-turn': [
        'after:content-empty after:fixed after:inset-0 after:pointer-events-none after:[view-transition-name:leaf]',
        '[&::view-transition]:pointer-events-none',
        '[&::view-transition-old(root)]:z-1! [&::view-transition-new(root)]:z-0!',
        '[&[data-turn-back]::view-transition-new(root)]:z-2!',
        '[&::view-transition-group(leaf)]:paper-shadow',
        '[&::view-transition-new(leaf)]:paper-back [&::view-transition-old(leaf)]:paper-roll',
      ].join(' '),
      'nav-link': [
        'relative inline-flex items-center min-h-40px px-2 rounded-4px no-underline',
        'text-muted hover:text-ink [&.router-link-active]:text-ink transition-colors ease-[ease]',
        'after:content-empty after:absolute after:inset-x-2 after:bottom-[0.45rem] after:h-[1.5px] after:bg-pine',
        'after:origin-left after:[transform:scaleX(0)] [&.router-link-active]:after:[transform:scaleX(1)]',
        'motion-safe:after:transition-transform motion-safe:after:duration-180 motion-safe:after:ease-journal',
      ].join(' '),
      'entry-marker': [
        'journal-ink box-decoration-clone motion-safe:[transition-property:background-size] motion-safe:duration-200 motion-safe:ease-journal',
        'group-focus-visible:journal-highlight group-active:journal-highlight [@media(hover:hover)]:group-hover:journal-highlight',
      ].join(' '),
    },
    [/^btn-(\w+)$/, ([_, color]) => `op50 px2.5 py1 transition-all duration-200 ease-out no-underline! hover:(op100 text-${color} bg-${color}/10) border border-base! rounded`],
  ],
  rules: [
    ['paper-shadow', {
      'animation': 'none',
      'filter': 'drop-shadow(5px 7px 12px rgb(0 16 10 / 36%)) drop-shadow(1px 2px 2px rgb(0 12 8 / 26%))',
      'z-index': '2',
    }],
    ['paper-back', {
      'animation': 'none',
      'transform-origin': '0 0',
      'background': 'repeating-linear-gradient(to bottom, transparent 0 calc(1.8rem - 1px), var(--c-line) 0 1.8rem), color-mix(in oklab, var(--c-surface) 94%, var(--c-fg))',
      'box-shadow': 'inset 0 0 0 1px var(--c-line), inset 2px -2px 0 var(--c-bg)',
    }],
    ['paper-roll', {
      'animation': 'none',
      'z-index': '1',
      'transform-origin': '100% 85%',
      'width': 'clamp(80px, 15vmin, 160px)',
      'height': '170vmax',
      'background': 'linear-gradient(to left, rgb(0 16 10 / 38%), rgb(0 16 10 / 14%) 18%, rgb(255 255 255 / 25%) 52%, transparent)',
    }],
    ['journal-ink', {
      'background': 'linear-gradient(103deg, transparent, var(--hl-ink) 0.35em, var(--hl) 1em, var(--hl) calc(100% - 0.3em), transparent) no-repeat 0 88% / 0 0.48em',
      '-webkit-box-decoration-break': 'clone',
    }],
    ['journal-highlight', { 'background-size': '100% 0.48em' }],
  ],
  presets: [
    presetIcons({
      extraProperties: {
        'display': 'inline-block',
        'height': '1.2em',
        'width': '1.2em',
        'vertical-align': 'text-bottom',
      },
    }),
    presetAttributify(),
    presetWind3(),
  ],
  transformers: [
    transformerDirectives(),
  ],
})
