import { createPostBody } from './post-card';
import { formatCardDate, hydrateSharingCards, parseSharingCard } from './sharing-cards';
import type { EmbedConsentApi } from './embed-consent';

const allowAll: EmbedConsentApi = { isAllowed: () => true, grant: () => {} };

const PAGE = 'https://slowweb.example.org/2026/12/rss-moment';
const ITEM = 'https://slowweb.example.org/feed.json#rss-moment';

// The patterns of RFC-17.
const share = `<blockquote class="sharing-card h-cite u-repost-of" cite="${PAGE}">
  <img class="u-photo" src="https://tim.example.com/cards/rss-1200.jpg" alt="" width="1200" height="630">
  <p><a class="p-publication" href="https://slowweb.example.org/">The Slow Web Journal</a>
    · <a class="p-author h-card" href="https://mara.example.net/" data-socialspec="@mara.example.net">Mara Lindqvist</a>
    · <time class="dt-published" datetime="2025-12-09T08:00:00Z">Dec 9, 2025</time></p>
  <p><strong><a class="u-url p-name" href="${PAGE}" data-feed-href="${ITEM}">Why RSS readers are having a moment</a></strong></p>
  <p class="p-summary">Algorithmic feeds are losing trust.</p>
</blockquote><p>Good overview.</p>`;

const quote = `<blockquote class="sharing-card h-cite u-quotation-of" cite="${PAGE}">
  <div class="e-content"><p>Nobody missed the <em>algorithm</em>.</p></div>
  <p><img class="u-photo" src="https://tim.example.com/cards/rss-240.jpg" alt="" width="120" height="63">
    — <a class="u-url p-name" href="${PAGE}" data-feed-href="${ITEM}">Why RSS readers are having a moment</a>,
    <span class="p-publication">The Slow Web Journal</span> · <span class="p-author">Mara Lindqvist</span></p>
</blockquote><p>This stuck with me.</p>`;

const link = `<p>The piece everyone sent me:</p><blockquote class="sharing-card h-cite" cite="${PAGE}">
  <p><span class="p-publication">The Slow Web Journal</span></p>
  <p><strong><a class="u-url p-name" href="${PAGE}">Why RSS readers are having a moment</a></strong></p>
</blockquote><p>Next week: more.</p>`;

const body = (html: string) => createPostBody(html, allowAll);

describe('parseSharingCard', () => {
  const parse = (html: string) => {
    const div = document.createElement('div');
    div.innerHTML = html;
    return parseSharingCard(div.firstElementChild!);
  };

  it('reads the fields of a share as plain text', () => {
    expect(parse(share)).toEqual({
      kind: 'share', url: PAGE, feedHref: ITEM, title: 'Why RSS readers are having a moment', summary: 'Algorithmic feeds are losing trust.',
      content: undefined, image: 'https://tim.example.com/cards/rss-1200.jpg', site: 'The Slow Web Journal', author: 'Mara Lindqvist',
      date: '2025-12-09T08:00:00Z',
    });
  });

  it('tells the kinds apart by their classes', () => {
    expect(parse(quote)!.kind).toBe('quote');
    expect(parse(quote)!.content!.textContent).toBe('Nobody missed the algorithm.');
    expect(parse(link)).toBeUndefined(); // the <p> before the card
    expect(parse(link.replace(/^<p>.*?<\/p>/, ''))!.kind).toBe('link');
  });

  it('needs sharing-card, h-cite and a u-url with an http(s) href', () => {
    expect(parse(share.replace('sharing-card ', ''))).toBeUndefined();
    expect(parse(share.replace(' h-cite', ''))).toBeUndefined();
    expect(parse(share.replace(`href="${PAGE}"`, 'href="javascript:alert(1)"'))).toBeUndefined();
    expect(parse(share.replace('u-url ', ''))).toBeUndefined();
    expect(parse(share.replace('<blockquote', '<aside').replace('</blockquote>', '</aside>'))!.kind).toBe('share');
  });

  it('ignores fields inside a nested h-cite', () => {
    const card = parse(`<blockquote class="sharing-card h-cite"><div class="h-cite"><a class="u-url p-name" href="https://inner.example/">Inner</a></div>
      <a class="u-url p-name" href="${PAGE}">Outer</a></blockquote>`)!;
    expect(card.title).toBe('Outer');
    expect(card.url).toBe(PAGE);
  });
});

describe('formatCardDate', () => {
  const now = new Date('2026-12-17T12:00:00Z');
  it('shows the year only for other years', () => {
    expect(formatCardDate('2026-12-09T12:00:00Z', now)).toBe('Dec 9');
    expect(formatCardDate('2025-03-02T12:00:00Z', now)).toBe('Mar 2, 2025');
    expect(formatCardDate('last week', now)).toBe('last week');
  });
});

describe('hydrateSharingCards', () => {
  it('replaces a share with a card that links the post, and keeps the commentary', () => {
    const b = body(share);
    expect(b.querySelector('blockquote')).toBeNull();
    const card = b.querySelector<HTMLAnchorElement>('a.sharingCard.sharingShare')!;
    expect(card.getAttribute('href')).toBe(PAGE);
    expect(card.getAttribute('data-feed-href')).toBe(ITEM);
    expect(card.getAttribute('target')).toBe('_blank');
    expect(card.querySelector('.sharingImage img')!.getAttribute('src')).toBe('https://tim.example.com/cards/rss-1200.jpg');
    expect(card.querySelector('.sharingSource')!.textContent).toBe('The Slow Web Journal · Mara Lindqvist · Dec 9, 2025');
    expect(card.querySelector('.sharingTitle')!.textContent).toBe('Why RSS readers are having a moment');
    expect(card.querySelector('.sharingSummary')!.textContent).toBe('Algorithmic feeds are losing trust.');
    expect(card.querySelector('a')).toBeNull();
    expect(b.lastElementChild!.outerHTML).toBe('<p>Good overview.</p>');
  });

  it('renders a quote as its passage with the source as a linked footer', () => {
    const card = body(quote).querySelector('.sharingCard.sharingQuote')!;
    expect(card.querySelector('.sharingQuoted')!.innerHTML).toBe('<p>Nobody missed the <em>algorithm</em>.</p>');
    const footer = card.querySelector<HTMLAnchorElement>('a.sharingFooter')!;
    expect(footer.getAttribute('href')).toBe(PAGE);
    expect(footer.querySelector('.sharingImage img')).not.toBeNull();
    expect(footer.querySelector('.sharingTitle')!.textContent).toBe('Why RSS readers are having a moment');
    expect(footer.querySelector('.sharingSource')!.textContent).toBe('The Slow Web Journal · Mara Lindqvist');
  });

  it('renders a link card in place, with the domain, and without image', () => {
    const b = body(link);
    expect(Array.from(b.children).map(c => c.className || c.tagName)).toEqual(['P', 'sharingCard sharingLink flowFocussable sharingNoImage', 'P']);
    const card = b.querySelector('.sharingLink')!;
    expect(card.querySelector('.sharingImage')).toBeNull();
    expect(card.querySelector('.sharingDomain')!.textContent).toBe('slowweb.example.org ↗');
    expect(card.hasAttribute('data-feed-href')).toBe(false);
  });

  it('shows the summary where the title would be when there is none', () => {
    const card = body(share.replace(/<p><strong>.*?<\/strong><\/p>/s, `<p><a class="u-url" href="${PAGE}">${PAGE}</a></p>`)).querySelector('.sharingCard')!;
    expect(card.querySelector('.sharingTitle.sharingTitleText')!.textContent).toBe('Algorithmic feeds are losing trust.');
    expect(card.querySelector('.sharingSummary')).toBeNull();
  });

  it('leaves invalid cards and cards inside cards as HTML', () => {
    const b = body(`<blockquote class="sharing-card h-cite"><p>No link</p></blockquote>`);
    expect(b.querySelector('blockquote.sharing-card')).not.toBeNull();
    const nested = quote.replace('<p>Nobody', `${link.replace(/^<p>.*?<\/p>/, '').replace(/<p>Next.*$/, '')}<p>Nobody`);
    const n = body(nested);
    expect(n.querySelectorAll('.sharingCard')).toHaveLength(1);
    expect(n.querySelector('.sharingQuoted blockquote.sharing-card')).not.toBeNull();
  });

  it('leaves other blockquotes alone', () => {
    const div = document.createElement('div');
    div.innerHTML = '<blockquote class="h-cite"><a class="u-url" href="https://x.example/">x</a></blockquote>';
    hydrateSharingCards(div);
    expect(div.innerHTML).toBe('<blockquote class="h-cite"><a class="u-url" href="https://x.example/">x</a></blockquote>');
  });
});
