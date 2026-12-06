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
    },
    [/^btn-(\w+)$/, ([_, color]) => `op50 px2.5 py1 transition-all duration-200 ease-out no-underline! hover:(op100 text-${color} bg-${color}/10) border border-base! rounded`],
  ],
  rules: [
    [/^slide-enter-(\d+)$/, ([_, n]) => ({
      '--enter-stage': n,
    })],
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
