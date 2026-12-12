// Images on a line of their own: Markdown's ![…](…) alone in a paragraph, <p><a><img></a></p>, a row
// of images. CSS can't tell them from images in running text (it doesn't see text nodes), so
// markImageBlocks marks the blocks that hold nothing but images, for a stylesheet to center them
// (text-align: center centers the inline images). Opt-in: postviewer's own CSS doesn't use it.

/** Inline elements that may wrap an image in an image-only block. */
const WRAPPERS = new Set(['A', 'SPAN', 'PICTURE', 'B', 'STRONG', 'I', 'EM']);

/** Whether `el` holds images and nothing else: no text but whitespace, no other elements than
 *  images, line breaks and inline wrappers of images. */
function onlyImages(el: Element): boolean {
    return [...el.childNodes].every(n =>
        n.nodeType == Node.TEXT_NODE ? !n.textContent!.trim()
        : n.nodeType != Node.ELEMENT_NODE || ['IMG', 'BR', 'SOURCE'].includes((n as Element).tagName)
            || WRAPPERS.has((n as Element).tagName) && onlyImages(n as Element));
}

/** Gives `className` to the blocks in `root` that hold nothing but images (see above). */
export function markImageBlocks(root: ParentNode, className = 'imageBlock'): void {
    for (const img of root.querySelectorAll('img')) {
        let block = img.parentElement;
        while (block && WRAPPERS.has(block.tagName))
            block = block.parentElement;
        if (block && (root.contains(block) || block == root) && onlyImages(block))
            block.classList.add(className);
    }
}
