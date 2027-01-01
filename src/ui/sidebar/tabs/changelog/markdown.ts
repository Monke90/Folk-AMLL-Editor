/**
 * A small, safe Markdown renderer for release notes: headings, lists, paragraphs, bold,
 * italics, inline code and links. Everything is escaped first, so no HTML from the notes
 * gets through; only http(s) links are kept.
 */
const escape = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

function inline(s: string) {
  return escape(s)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[\s(])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>')
    .replace(
      /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
      '<a href="$2" target="_blank" rel="noopener">$1</a>',
    )
    .replace(/(^|\s)(https?:\/\/[^\s<]+)/g, '$1<a href="$2" target="_blank" rel="noopener">$2</a>')
}

export function renderMarkdown(md: string) {
  const out: string[] = []
  let list: string[] | null = null
  let para: string[] = []
  const flushPara = () => {
    if (para.length) out.push(`<p>${inline(para.join(' '))}</p>`)
    para = []
  }
  const flushList = () => {
    if (list) out.push(`<ul>${list.map((l) => `<li>${inline(l)}</li>`).join('')}</ul>`)
    list = null
  }
  for (const raw of md.replace(/\r/g, '').split('\n')) {
    const line = raw.trimEnd()
    const heading = line.match(/^#{1,6}\s+(.*)$/)
    const item = line.match(/^\s*[-*+]\s+(.*)$/)
    if (heading) {
      flushPara()
      flushList()
      out.push(`<h4>${inline(heading[1]!)}</h4>`)
    } else if (item) {
      flushPara()
      ;(list ??= []).push(item[1]!)
    } else if (!line.trim()) {
      flushPara()
      flushList()
    } else if (list && /^\s{2,}/.test(raw)) {
      list[list.length - 1] += ` ${line.trim()}`
    } else {
      flushList()
      para.push(line.trim())
    }
  }
  flushPara()
  flushList()
  return out.join('')
}
