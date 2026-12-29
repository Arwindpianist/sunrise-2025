/** Optional real content for the chat-style previews. */
export type LiveChatPreview = {
  title: string
  /** Must already be escaped; only simple formatting tags are expected. */
  bodyHtml: string
  meta?: string
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")

const swap = (html: string, pattern: RegExp, replacement: string) => html.replace(pattern, () => replacement)

export function withLiveChat(html: string, kind: "wa" | "tg", live?: LiveChatPreview): string {
  if (!live) return html
  const body = `<div style="white-space:pre-wrap;overflow-wrap:anywhere">${live.bodyHtml}</div>`
  const title = esc(live.title)
  const styled = swap(
    html,
    /<\/style>/,
    `.wa-chat, .tg-body { overflow-y: auto; justify-content: flex-start; }
    .wa-bubble { max-width: 92%; font-size: 14px; } .tg-msg { font-size: 14px; }
    </style>`,
  )
  if (kind === "wa") {
    let out = swap(styled, /<div class="wa-title">.*?<\/div>/, `<div class="wa-title">${title}</div>`)
    out = swap(
      out,
      /<div class="wa-bubble">[\s\S]*?<\/div>\s*<\/div>(?=\s*<\/div>\s*<\/div>\s*<div class="wa-foot">)/,
      `<div class="wa-bubble">${body}${live.meta ? `<div class="wa-meta">${esc(live.meta)}</div>` : ""}</div>`,
    )
    return out
  }
  return swap(
    swap(styled.replace(/(<div class="tg-chat-sub">[^<]*?) · [^<]*/, "$1"), /<div class="tg-chat-title">.*?<\/div>/, `<div class="tg-chat-title">${title}</div>`),
    /<div class="tg-msg">[\s\S]*?<div class="tg-time">.*?<\/div>/,
    `<div class="tg-msg">${body}${live.meta ? `<div class="tg-time">${esc(live.meta)}</div>` : ""}`,
  )
}

/** Lets long real emails scroll inside the preview. */
export function withLiveEmail(html: string, opts?: { subject?: string; guest?: string; keepTemplateColors?: boolean }): string {
  if (!opts) return html
  // Real templates carry their own backgrounds, so drop the demo text colours.
  if (opts.keepTemplateColors) {
    html = html
      .replace(/(\.email-preview > div [^{]*\{[^}]*?)color:[^;]*;/, "$1")
      .replace(/(\.email-preview > div p \{[^}]*?)color:[^;]*;/, "$1")
      .replace(/\.email-preview > div p strong \{[^}]*\}/, ".email-preview > div p strong { font-weight: 600; } .email-preview { background: #fff; color: #222; }")
  }
  let out = swap(
    html,
    /<\/style>/,
    `.email-preview { overflow-y: auto !important; display: block; }
    .email-preview > div { overflow: visible !important; font-size: 13px; }
    .email-preview > div p { font-size: 13px !important; }
    </style>`,
  )
  if (opts.subject !== undefined) out = swap(out, /<div class="g-subject">.*?<\/div>/, `<div class="g-subject">${esc(opts.subject)}</div>`)
  if (opts.guest) out = out.replace(/(<div class="g-meta">.* · to ).*?(<\/div>)/, (_, a, b) => `${a}${esc(opts.guest!)}${b}`)
  return out
}
