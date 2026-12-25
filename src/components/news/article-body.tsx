import { useMemo } from "react";
import { cn } from "@/lib/utils";

const BLOCKED_TAGS = ["script", "style", "iframe", "object", "embed", "link", "meta", "form", "base"];

/** Strips scripts, event handlers and javascript: URLs from admin-authored HTML before rendering. */
export function sanitizeArticleHtml(html: string): string {
  if (typeof DOMParser === "undefined") return "";
  const doc = new DOMParser().parseFromString(html, "text/html");
  doc.querySelectorAll(BLOCKED_TAGS.join(",")).forEach((el) => el.remove());
  doc.body.querySelectorAll("*").forEach((el) => {
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name.toLowerCase();
      // Browsers ignore tabs, newlines and other control characters inside a URL scheme, so strip them before checking.
      const value = attr.value.replace(/[\u0000-\u0020\u007f-\u009f]+/g, "").toLowerCase();
      if (name.startsWith("on") || name === "style" || name === "srcdoc") {
        el.removeAttribute(attr.name);
      } else if ((name === "href" || name === "src" || name === "xlink:href") && /^(javascript|vbscript|data:text)/.test(value)) {
        el.removeAttribute(attr.name);
      }
    }
    if (el.tagName === "A") el.setAttribute("rel", "noopener noreferrer");
    if (el.tagName === "IMG") el.setAttribute("loading", "lazy");
  });
  return doc.body.innerHTML;
}

const TYPOGRAPHY = cn(
  "max-w-[68ch] text-base leading-[1.7] text-foreground break-words",
  "[&_p]:mb-4 [&_h1]:mb-3 [&_h1]:mt-6 [&_h1]:text-2xl [&_h1]:font-bold",
  "[&_h2]:mb-3 [&_h2]:mt-6 [&_h2]:text-xl [&_h2]:font-bold [&_h3]:mb-2 [&_h3]:mt-5 [&_h3]:text-lg [&_h3]:font-semibold",
  "[&_ul]:mb-4 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:mb-4 [&_ol]:list-decimal [&_ol]:pl-6 [&_li]:mb-1",
  "[&_a]:font-medium [&_a]:text-primary [&_a]:underline [&_a]:underline-offset-2",
  "[&_img]:my-4 [&_img]:h-auto [&_img]:max-w-full [&_img]:rounded-xl",
  "[&_blockquote]:my-4 [&_blockquote]:border-l-4 [&_blockquote]:border-secondary [&_blockquote]:pl-4 [&_blockquote]:text-muted-foreground",
  "[&_table]:block [&_table]:max-w-full [&_table]:overflow-x-auto",
);

export function ArticleBody({ content }: { content: string }) {
  const isHtml = content.includes("<") && content.includes(">");
  const html = useMemo(() => (isHtml ? sanitizeArticleHtml(content) : ""), [content, isHtml]);
  if (isHtml) {
    return <article className={TYPOGRAPHY} dangerouslySetInnerHTML={{ __html: html }} />;
  }
  return <article className={cn(TYPOGRAPHY, "whitespace-pre-wrap")}>{content}</article>;
}
