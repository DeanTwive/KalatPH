"use client";

import React, { useState } from "react";
import { parseSafeMarkdownBlocks, type InlineToken } from "@/domain/sanitize";

function SpoilerChip({ text }: { text: string }) {
  const [revealed, setRevealed] = useState(false);

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        setRevealed((r) => !r);
      }}
      aria-expanded={revealed}
      aria-label={revealed ? "Hide spoiler" : "Spoiler — tap to reveal"}
      className={`inline-flex items-center rounded-md border px-2 py-1 text-left align-baseline text-[13px] transition-colors duration-150 ${
        revealed
          ? "border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--text-primary)]"
          : "border-[var(--border-strong)] bg-[var(--surface-elevated)] font-medium text-[var(--text-secondary)] hover:border-[var(--accent-text)] hover:text-[var(--text-primary)]"
      }`}
    >
      {revealed ? (
        <span>{text}</span>
      ) : (
        <span className="select-none">Spoiler &middot; Tap to reveal</span>
      )}
    </button>
  );
}

function renderToken(token: InlineToken, key: number) {
  switch (token.type) {
    case "bold":
      return (
        <strong key={key} className="font-semibold text-[var(--text-primary)]">
          {token.value}
        </strong>
      );
    case "italic":
      return (
        <em key={key} className="italic">
          {token.value}
        </em>
      );
    case "code":
      return (
        <code
          key={key}
          className="font-mono-code rounded bg-[var(--surface-elevated)] px-1.5 py-0.5 text-[13px] text-[var(--semantic-verified)]"
        >
          {token.value}
        </code>
      );
    case "spoiler":
      return <SpoilerChip key={key} text={token.value} />;
    case "link":
      return (
        <a
          key={key}
          href={token.href}
          target="_blank"
          rel="noopener noreferrer ugc nofollow"
          onClick={(e) => e.stopPropagation()}
          className="text-[var(--semantic-verified)] underline underline-offset-2 hover:opacity-85"
        >
          {token.label}
        </a>
      );
    default:
      return <React.Fragment key={key}>{token.value}</React.Fragment>;
  }
}

export function SafeMarkdown({
  content,
  compact = false,
}: {
  content: string;
  compact?: boolean;
}) {
  const blocks = parseSafeMarkdownBlocks(content);
  if (blocks.length === 0) return null;

  return (
    <div className={compact ? "space-y-2 text-[15px] leading-[23px]" : "space-y-3 text-[15px] leading-[24px]"}>
      {blocks.map((block, i) =>
        block.type === "quote" ? (
          <blockquote
            key={i}
            className="rounded-r-lg border-l-2 border-[var(--accent-primary)] bg-[var(--surface-elevated)] px-4 py-2 text-[var(--text-secondary)]"
          >
            {block.tokens.map((t, j) => renderToken(t, j))}
          </blockquote>
        ) : (
          <p key={i} className="break-words text-[var(--text-primary)]">
            {block.tokens.map((t, j) => renderToken(t, j))}
          </p>
        )
      )}
    </div>
  );
}
