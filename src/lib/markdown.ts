import { renderMarkdownEdgeFallback, sanitizeRenderedHtml } from "@openrin/markdown/edge";

export async function renderSafeShowcaseMarkdown(markdown: string): Promise<string> {
  const trimmed = markdown.trim();
  if (!trimmed) return "";
  const compiled = await renderMarkdownEdgeFallback(trimmed);
  return sanitizeRenderedHtml(compiled.renderedHtml);
}
