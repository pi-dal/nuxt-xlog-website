import type { ContentRouteEntry } from '~/composables/useContentRoutes'
import dayjs from 'dayjs'

export type WeekdayTone = 'sun' | 'sat' | 'weekday'

export interface PlannerDate {
  /** Month and day in numerals, e.g. "11.17" */
  day: string
  /** Full date in numerals, e.g. "2026.11.17" */
  full: string
  /** Localized short weekday, e.g. "月" / "周一" / "Mon" */
  weekday: string
  /** Japanese calendar convention: Sunday red, Saturday blue */
  tone: WeekdayTone
}

const WEEKDAYS: Record<string, string[]> = {
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  ja: ['日', '月', '火', '水', '木', '金', '土'],
  zh: ['周日', '周一', '周二', '周三', '周四', '周五', '周六'],
}

export function toPlannerDate(input: string | Date | undefined, locale = 'zh'): PlannerDate | null {
  if (!input)
    return null
  const date = dayjs(input)
  if (!date.isValid())
    return null
  const index = date.day()
  return {
    day: date.format('MM.DD'),
    full: date.format('YYYY.MM.DD'),
    weekday: (WEEKDAYS[locale] ?? WEEKDAYS.zh)[index],
    tone: index === 0 ? 'sun' : index === 6 ? 'sat' : 'weekday',
  }
}

export interface ContentEntryGroup {
  entries: ContentRouteEntry[]
  label: string
}

export function getYearHeadingClassNames() {
  return 'year-heading'
}

export function groupContentEntriesByYear(entries: ContentRouteEntry[]): ContentEntryGroup[] {
  const groups = new Map<string, ContentRouteEntry[]>()

  for (const entry of entries) {
    const label = entry.date
      ? String(new Date(entry.date).getFullYear())
      : 'More'

    const current = groups.get(label) || []
    current.push(entry)
    groups.set(label, current)
  }

  return [...groups.entries()]
    .sort((a, b) => {
      if (a[0] === 'More')
        return 1
      if (b[0] === 'More')
        return -1
      return Number(b[0]) - Number(a[0])
    })
    .map(([label, groupedEntries]) => ({
      label,
      entries: groupedEntries,
    }))
}
