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
    animation: {
      keyframes: {
        'turn-leaf': `{
          from {
            opacity: 0.56;
            transform: translateX(calc(var(--turn) * min(6vw, 2rem))) rotateY(calc(var(--turn) * -18deg)) skewY(calc(var(--turn) * 0.3deg));
          }
        }`,
        'paper-edge': `{
          from { transform: translateX(calc(-50% + var(--turn) * var(--travel))) scaleX(var(--turn)) skewX(-4deg); }
          24% { opacity: 0.48; }
          to { transform: translateX(calc(-50% - var(--turn) * var(--travel))) scaleX(var(--turn)) skewX(2deg); opacity: 0; }
        }`,
      },
      durations: { 'turn-leaf': '320ms', 'paper-edge': '340ms' },
      timingFns: { 'turn-leaf': 'var(--ease-out)', 'paper-edge': 'cubic-bezier(0.3, 0.1, 0.2, 1)' },
    },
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
      // The fixed TOC and the navigation stay outside the animated leaf.
      'journal-turn': [
        'journal-forward data-[turn=back]:journal-reverse',
        '[&_.journal-leaf]:animate-turn-leaf [&_.journal-leaf]:[transform-origin:var(--binding)_top]',
        'after:content-empty after:fixed after:inset-y-0 after:left-1/2 after:z-5 after:pointer-events-none',
        'after:w-[clamp(5rem,19vw,10rem)] after:paper-shade after:op-0 after:animate-paper-edge',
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
    ['journal-forward', {
      '--turn': '1',
      '--binding': 'max(0px, 50% - var(--column) / 2)',
      '--travel': 'min(52vw, 24rem)',
    }],
    ['journal-reverse', {
      '--turn': '-1',
      '--binding': 'min(100%, 50% + var(--column) / 2)',
    }],
    ['paper-shade', {
      'background': 'linear-gradient(90deg, transparent, var(--c-line) 38%, var(--c-bg) 40%, var(--c-surface) 55%, transparent)',
      'mask-image': 'linear-gradient(transparent 7rem, black 11rem, black 88%, transparent)',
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
