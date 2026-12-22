/**
 * Strict safe text/Markdown block parser for KalatPH.
 * Security guarantees (planning/v2.0/05-database-and-security-blueprint.md):
 * - Zero raw HTML execution (prevents stored XSS)
 * - ZERO external <img> embeds (blocks IP-grabber tracking pixels!)
 * - Only https:// links permitted with rel="noopener noreferrer ugc nofollow"
 * - Supports inline ||spoilers||, **bold**, *italic*, `code`, and > blockquotes
 */

export type InlineToken =
  | { type: "text"; value: string }
  | { type: "bold"; value: string }
  | { type: "italic"; value: string }
  | { type: "code"; value: string }
  | { type: "spoiler"; value: string }
  | { type: "link"; label: string; href: string };

export interface ParsedBlock {
  type: "paragraph" | "quote";
  tokens: InlineToken[];
}

/**
 * Strips any attempted external Markdown image embeds (![alt](url)) and unsafe protocols
 * before storing or rendering.
 */
export function sanitizeMarkdownInput(raw: string): string {
  return raw
    .replace(/\r\n/g, "\n")
    .replace(/!\[([^\]]*)\]\(([^)]+)\)/g, "[external image removed for privacy]")
    .trim();
}

const INLINE_REGEX =
  /(\|\|[^|]+\|\||\*\*[^*]+\*\*|\*[^*\n]+\*|`[^`\n]+`|\[[^\]]+\]\(https:\/\/[^\s)]+\))/g;

export function parseInlineTokens(line: string): InlineToken[] {
  const tokens: InlineToken[] = [];
  let lastIndex = 0;

  for (const match of line.matchAll(INLINE_REGEX)) {
    const idx = match.index ?? 0;
    if (idx > lastIndex) {
      tokens.push({ type: "text", value: line.slice(lastIndex, idx) });
    }
    const raw = match[0];

    if (raw.startsWith("||") && raw.endsWith("||")) {
      tokens.push({ type: "spoiler", value: raw.slice(2, -2) });
    } else if (raw.startsWith("**") && raw.endsWith("**")) {
      tokens.push({ type: "bold", value: raw.slice(2, -2) });
    } else if (raw.startsWith("*") && raw.endsWith("*")) {
      tokens.push({ type: "italic", value: raw.slice(1, -1) });
    } else if (raw.startsWith("`") && raw.endsWith("`")) {
      tokens.push({ type: "code", value: raw.slice(1, -1) });
    } else if (raw.startsWith("[")) {
      const linkMatch = raw.match(/^\[([^\]]+)\]\((https:\/\/[^\s)]+)\)$/);
      if (linkMatch) {
        tokens.push({
          type: "link",
          label: linkMatch[1],
          href: linkMatch[2],
        });
      } else {
        tokens.push({ type: "text", value: raw });
      }
    }
    lastIndex = idx + raw.length;
  }

  if (lastIndex < line.length) {
    tokens.push({ type: "text", value: line.slice(lastIndex) });
  }

  return tokens;
}

export function parseSafeMarkdownBlocks(raw: string): ParsedBlock[] {
  const cleaned = sanitizeMarkdownInput(raw);
  if (!cleaned) return [];

  const paragraphs = cleaned.split(/\n{2,}/);
  return paragraphs.map((chunk) => {
    const trimmed = chunk.trim();
    if (trimmed.startsWith("> ")) {
      const quoteBody = trimmed
        .split("\n")
        .map((l) => l.replace(/^>\s?/, ""))
        .join(" ");
      return { type: "quote", tokens: parseInlineTokens(quoteBody) };
    }
    return { type: "paragraph", tokens: parseInlineTokens(trimmed) };
  });
}

export function formatRelativeTime(epochMs: number): string {
  const diffSec = Math.max(1, Math.floor((Date.now() - epochMs) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return `${diffDay}d ago`;
  return new Date(epochMs).toLocaleDateString("en-PH", {
    month: "short",
    day: "numeric",
  });
}
