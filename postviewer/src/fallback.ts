// Fallback HTML (bigwide.net RFC-8). Publishers add HTML for readers that don't support an
// extension, in elements with the class `without-extension-<name>`. A view that shows the extension
// itself removes that HTML, with everything inside, before it sanitizes the body or derives
// anything from it. The sanitizer keeps the classes (sanitize-schema.ts), so fallbacks of other
// extensions are shown as ordinary HTML.

/** The extension whose fallback is the "In reply to …" line of a reply (RFC-1 `inReplyTo`). */
export const INREPLYTO_EXTENSION = 'source-inreplyto';

/** The class of an extension's fallback HTML (RFC-8). */
export const fallbackClass = (extension: string) => `without-extension-${extension}`;

/** Removes the fallback HTML of `extensions` from a parsed body: every element that has one of
 *  their classes (an exact token of its class list), with its content. */
export function removeFallbackElements(root: ParentNode, extensions: readonly string[]) {
  for (const extension of extensions)
    root.querySelectorAll(`[class~="${fallbackClass(extension)}"]`).forEach(e => e.remove());
}

/** HTML without the fallback HTML of `extensions`. Unchanged, and not parsed, when it has none.
 *  The HTML is parsed into an inert template, so nothing in it loads or runs. */
export function removeFallbackHtml(html: string, extensions: readonly string[]): string;
export function removeFallbackHtml(html: string | undefined, extensions: readonly string[]): string | undefined;
export function removeFallbackHtml(html: string | undefined, extensions: readonly string[]): string | undefined {
  if (!html || !extensions.some(e => html.includes(fallbackClass(e)))) return html;
  const template = document.createElement('template');
  template.innerHTML = html;
  removeFallbackElements(template.content, extensions);
  return template.innerHTML;
}
