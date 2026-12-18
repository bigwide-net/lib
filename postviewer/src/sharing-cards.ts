// Sharing cards (RFC-17, extension `sharing`): shares, quotes and link previews of other posts,
// written into the post body as a `blockquote.sharing-card.h-cite` with microformats2 fields.
// hydrateSharingCards reads the fields of each card and replaces its HTML with a card of our own.
// Readers without support show the blockquote as it is, which is why the HTML looks the way it does.

import { newHtml } from './dom';

export type SharingCardKind = 'share' | 'quote' | 'link';

/** The fields of a card. Texts are plain text; `content` is the (already sanitized) quoted passage. */
export interface SharingCard {
  kind: SharingCardKind;
  /** The web page of the shared post (an http(s) URL). */
  url: string;
  /** Its item address (feed URL + `#` + id), if it is in a feed. */
  feedHref?: string;
  title?: string;
  summary?: string;
  content?: Element;
  image?: string;
  site?: string;
  author?: string;
  /** The `datetime` of `dt-published`, else its text. */
  date?: string;
}

const CARD_SELECTOR = ['blockquote', 'div', 'aside'].map(e => `${e}.sharing-card.h-cite`).join(', ');
const EXT_LINK = { target: '_blank', rel: 'noopener noreferrer' } as const;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const text = (el?: Element) => el?.textContent?.replace(/\s+/g, ' ').trim() || undefined;
const httpUrl = (url?: string | null) => url && /^https?:\/\//i.test(url.trim()) ? url.trim() : undefined;

/** The fields of `card`, or undefined if it is no card: it needs `sharing-card`, `h-cite` and an
 *  `a.u-url` with an http(s) `href`. A field is the first descendant with its class that is not
 *  inside a nested `h-cite`. */
export function parseSharingCard(card: Element): SharingCard | undefined {
  if (!card.matches(CARD_SELECTOR)) return;
  const field = (selector: string) => Array.from(card.querySelectorAll(selector)).find(el => el.parentElement!.closest('.h-cite') == card);
  const link = field('a.u-url');
  const url = httpUrl(link?.getAttribute('href'));
  if (!url) return;
  const time = field('time.dt-published');
  return {
    kind: card.classList.contains('u-repost-of') ? 'share' : card.classList.contains('u-quotation-of') ? 'quote' : 'link',
    url,
    feedHref: httpUrl(link!.getAttribute('data-feed-href')),
    title: text(field('.p-name')),
    summary: text(field('.p-summary')),
    content: field('.e-content'),
    image: httpUrl(field('img.u-photo')?.getAttribute('src')),
    site: text(field('.p-publication')),
    author: text(field('.p-author')),
    date: time?.getAttribute('datetime')?.trim() || text(time),
  };
}

/** "Dec 9" in the current year, else "Dec 9, 2025". Text that is no date stays as it is. */
export function formatCardDate(value: string, now = new Date()): string {
  const date = new Date(value);
  if (isNaN(date.getTime())) return value;
  const day = `${MONTHS[date.getMonth()]} ${date.getDate()}`;
  return date.getFullYear() == now.getFullYear() ? day : `${day}, ${date.getFullYear()}`;
}

/** The host of a URL without `www.`, which tells where a click leads. */
const domain = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return undefined;
  }
};

/** "Site · Author · Date", leaving out what is missing. */
function sourceLine(card: SharingCard): HTMLElement | undefined {
  const parts = [card.site, card.author, card.date && formatCardDate(card.date)].filter(Boolean) as string[];
  if (!parts.length) return;
  const children: (string | HTMLElement)[] = [];
  parts.forEach((p, i) => children.push(...(i ? [' · '] : []), i == 0 && card.site ? newHtml('span', { class: 'sharingSite' }, p) : p));
  return newHtml('div', { class: 'sharingSource' }, children);
}

/** The image in a box that crops it; if it fails to load (also without referrer), the box goes. */
function imageBox(src: string, card: HTMLElement): HTMLElement {
  const img = newHtml('img', { src, alt: '', loading: 'lazy' }) as HTMLImageElement;
  const box = newHtml('div', { class: 'sharingImage' }, img);
  img.onerror = () => {
    if (img.referrerPolicy != 'no-referrer') {
      img.referrerPolicy = 'no-referrer';
      img.src = '';
      img.src = src;
    } else {
      box.remove();
      card.classList.add('sharingNoImage');
    }
  };
  return box;
}

/** The link that opens the shared post: its web page, with the item address for apps that open it themselves. */
const cardLink = (card: SharingCard, cls: string, children: HTMLElement[]) =>
  newHtml('a', { class: `${cls} flowFocussable`, href: card.url, 'data-feed-href': card.feedHref, ...EXT_LINK }, children);

/** Our rendering of a card (see "How readers show cards" in RFC-17). Without a title, the summary
 *  takes its place. */
export function renderSharingCard(card: SharingCard): HTMLElement {
  const title = card.title ?? (card.kind == 'quote' ? undefined : card.summary);
  const summary = card.title ? card.summary : undefined;
  const titleEl = title && newHtml('div', { class: card.title ? 'sharingTitle' : 'sharingTitle sharingTitleText' }, title);

  if (card.kind == 'quote') {
    const el = newHtml('div', { class: 'sharingCard sharingQuote' });
    if (card.content) {
      const quoted = newHtml('div', { class: 'sharingQuoted' });
      quoted.append(...Array.from(card.content.childNodes));
      if (!quoted.firstElementChild)
        quoted.replaceChildren(newHtml('p', {}, Array.from(quoted.childNodes)));
      el.append(quoted);
    }
    const info = newHtml('div', { class: 'sharingText' }, [newHtml('div', { class: 'sharingTitle' }, card.title ?? card.site ?? domain(card.url) ?? card.url)]);
    const meta = sourceLine({ ...card, site: card.title ? card.site : undefined });
    if (meta) info.append(meta);
    const footer = cardLink(card, 'sharingFooter', [info, newHtml('span', { class: 'sharingArrow', 'aria-hidden': 'true' }, '↗')]);
    if (card.image) footer.prepend(imageBox(card.image, el));
    el.append(footer);
    return el;
  }

  const body = newHtml('div', { class: 'sharingText' });
  const source = sourceLine(card);
  if (source) body.append(source);
  if (titleEl) body.append(titleEl);
  if (summary) body.append(newHtml('div', { class: 'sharingSummary' }, summary));
  if (card.kind == 'link') {
    const host = domain(card.url);
    if (host) body.append(newHtml('div', { class: 'sharingDomain' }, `${host} ↗`));
  }
  const el = cardLink(card, `sharingCard ${card.kind == 'share' ? 'sharingShare' : 'sharingLink'}`, [body]);
  if (card.image) el.prepend(imageBox(card.image, el));
  else el.classList.add('sharingNoImage');
  return el;
}

/** Replaces every card in `body` that is not inside another card with our rendering of it.
 *  Elements that aren't valid cards keep their HTML. */
export function hydrateSharingCards(body: HTMLElement) {
  // Collected first: a quote's passage moves into the new card, and cards in it must stay HTML.
  Array.from(body.querySelectorAll(CARD_SELECTOR)).filter(el => !el.parentElement?.closest(CARD_SELECTOR)).forEach(el => {
    const card = parseSharingCard(el);
    if (card) el.replaceWith(renderSharingCard(card));
  });
}
