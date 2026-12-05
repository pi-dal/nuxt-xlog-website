import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { getLocaleFromPath } from '~/logics/locale-routing'

const messages = {
  zh: {
    toc: '目录',
    toggleToc: '展开或收起目录',
    closeToc: '关闭目录',
    top: '返回顶部',
    theme: '切换配色',
    back: '返回上级',
    discuss: '分享你对这篇文章的看法',
    home: '返回首页',
    notFound: '页面不存在。',
    draft: '这是一篇草稿，内容可能尚未完成。',
    at: '地点：',
    empty: '暂时没有内容。',
    untranslated: '译文尚未完成，可先阅读中文原文。',
    original: '阅读中文原文',
    support: '支持我',
    supportDescription: '通过 PayPal 支持，感谢你的支持！',
  },
  en: {
    toc: 'Table of Contents',
    toggleToc: 'Toggle table of contents',
    closeToc: 'Close table of contents',
    top: 'Scroll to top',
    theme: 'Toggle color scheme',
    back: 'Go to parent page',
    discuss: 'Share your views on the article',
    home: 'Back to home',
    notFound: 'This page could not be found.',
    draft: 'This is a draft post; the content may be incomplete.',
    at: 'at ',
    empty: 'Nothing here yet.',
    untranslated: 'Translations are not ready yet. You can read the Chinese originals.',
    original: 'Read in Chinese',
    support: 'Support me',
    supportDescription: 'Pay with PayPal (Thank you for your support)',
  },
  ja: {
    toc: '目次',
    toggleToc: '目次を開閉',
    closeToc: '目次を閉じる',
    top: 'ページの先頭へ',
    theme: '配色を切り替え',
    back: '上の階層へ戻る',
    discuss: 'この記事への感想をシェアする',
    home: 'ホームに戻る',
    notFound: 'ページが見つかりません。',
    draft: 'この記事は下書きです。内容は未完成の場合があります。',
    at: '場所：',
    empty: 'まだ記事はありません。',
    untranslated: '翻訳はまだ完成していません。中国語の原文をご覧ください。',
    original: '中国語の原文を読む',
    support: '応援する',
    supportDescription: 'PayPalで支援する（ご支援ありがとうございます）',
  },
}

export function useLocale() {
  const route = useRoute()
  const locale = computed(() => getLocaleFromPath(route.path) || 'zh')
  const labels = computed(() => messages[locale.value])
  return { locale, labels }
}
