import * as React from "react";
import Link from "next/link";
import { parseMarkdown, type InlineToken } from "@/lib/cms/markdown";

function renderInline(tokens: InlineToken[], keyPrefix: string) {
  return tokens.map((token, idx) => {
    const key = `${keyPrefix}-${idx}`;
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
            className="font-tech px-1.5 py-0.5 text-[0.9em]"
            style={{
              backgroundColor: "var(--bg-surface)",
              border: "1px solid var(--border-rule)",
              color: "var(--text-primary)",
            }}
          >
            {token.value}
          </code>
        );
      case "link":
        if (token.href.startsWith("/")) {
          return (
            <Link
              key={key}
              href={token.href}
              className="underline underline-offset-4 hover:opacity-80"
              style={{ color: "var(--brand-ieee-blue)" }}
            >
              {token.label}
            </Link>
          );
        }
        return (
          <a
            key={key}
            href={token.href}
            target={token.href.startsWith("http") ? "_blank" : undefined}
            rel={token.href.startsWith("http") ? "noopener noreferrer" : undefined}
            className="underline underline-offset-4 hover:opacity-80"
            style={{ color: "var(--brand-ieee-blue)" }}
          >
            {token.label}
          </a>
        );
      default:
        return <React.Fragment key={key}>{token.value}</React.Fragment>;
    }
  });
}

export function MarkdownContent({
  source,
  className = "",
}: {
  source: string;
  className?: string;
}) {
  const blocks = parseMarkdown(source);

  return (
    <div
      className={`space-y-4 text-sm sm:text-base leading-relaxed text-[var(--text-secondary)] ${className}`}
    >
      {blocks.map((block, index) => {
        const key = `md-${index}`;
        switch (block.type) {
          case "heading": {
            const Tag = `h${Math.min(4, Math.max(2, block.level))}` as
              | "h2"
              | "h3"
              | "h4";
            const sizeClass =
              block.level <= 2
                ? "font-editorial text-xl sm:text-2xl font-normal pt-2"
                : "font-ui text-base sm:text-lg font-bold uppercase tracking-wide pt-2";
            return (
              <Tag
                key={key}
                className={sizeClass}
                style={{ color: "var(--text-primary)" }}
              >
                {renderInline(block.tokens, key)}
              </Tag>
            );
          }
          case "paragraph":
            return (
              <p key={key} className="max-w-[75ch]">
                {renderInline(block.tokens, key)}
              </p>
            );
          case "ul":
            return (
              <ul key={key} className="max-w-[75ch] space-y-2 pl-5 list-disc">
                {block.items.map((item, idx) => (
                  <li key={`${key}-li-${idx}`}>
                    {renderInline(item, `${key}-li-${idx}`)}
                  </li>
                ))}
              </ul>
            );
          case "ol":
            return (
              <ol key={key} className="max-w-[75ch] space-y-2 pl-5 list-decimal">
                {block.items.map((item, idx) => (
                  <li key={`${key}-li-${idx}`}>
                    {renderInline(item, `${key}-li-${idx}`)}
                  </li>
                ))}
              </ol>
            );
          case "blockquote":
            return (
              <blockquote
                key={key}
                className="max-w-[72ch] border-l-4 pl-4 py-1 italic"
                style={{
                  borderColor: "var(--brand-ieee-blue)",
                  backgroundColor: "var(--bg-surface)",
                }}
              >
                {renderInline(block.tokens, key)}
              </blockquote>
            );
          case "hr":
            return (
              <hr
                key={key}
                className="border-0 border-t my-6"
                style={{ borderColor: "var(--border-rule)" }}
              />
            );
        }
      })}
    </div>
  );
}
