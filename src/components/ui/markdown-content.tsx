import * as React from "react";
import Link from "next/link";
import { parseMarkdown, type InlineToken } from "@/lib/cms/markdown";
import { cn } from "@/lib/utils";

function renderInline(tokens: InlineToken[], keyPrefix: string) {
  return tokens.map((token, idx) => {
    const key = `${keyPrefix}-${idx}`;
    switch (token.type) {
      case "bold":
        return (
          <strong
            key={key}
            className="font-semibold text-[var(--text-primary)]"
          >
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
            className="font-tech border border-[var(--border-rule)] bg-[var(--bg-surface)] px-1.5 py-0.5 text-[0.9em] text-[var(--text-primary)]"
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
              className="text-[var(--brand-ieee-blue)] underline underline-offset-4 hover:opacity-80"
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
            className="text-[var(--brand-ieee-blue)] underline underline-offset-4 hover:opacity-80"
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
      className={cn(
        "space-y-4 text-sm sm:text-base leading-relaxed text-[var(--text-secondary)]",
        className
      )}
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
                ? "font-editorial text-xl sm:text-2xl font-normal pt-2 text-[var(--text-primary)]"
                : "font-ui text-base sm:text-lg font-bold uppercase tracking-wide pt-2 text-[var(--text-primary)]";
            return (
              <Tag key={key} className={sizeClass}>
                {renderInline(block.tokens, key)}
              </Tag>
            );
          }
          case "paragraph":
            return <p key={key}>{renderInline(block.tokens, key)}</p>;
          case "ul":
            return (
              <ul key={key} className="space-y-2 pl-5 list-disc">
                {block.items.map((item, idx) => (
                  <li key={`${key}-li-${idx}`}>
                    {renderInline(item, `${key}-li-${idx}`)}
                  </li>
                ))}
              </ul>
            );
          case "ol":
            return (
              <ol key={key} className="space-y-2 pl-5 list-decimal">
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
                className="border-l-4 border-[var(--brand-ieee-blue)] bg-[var(--bg-surface)] pl-4 py-1 italic"
              >
                {renderInline(block.tokens, key)}
              </blockquote>
            );
          case "hr":
            return (
              <hr
                key={key}
                className="my-6 border-0 border-t border-[var(--border-rule)]"
              />
            );
        }
      })}
    </div>
  );
}
