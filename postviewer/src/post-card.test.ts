import { createPostParts, createPostBody } from './post-card';
import { INREPLYTO_EXTENSION, removeFallbackHtml } from './fallback';
import { createSessionConsent, type EmbedConsentApi } from './embed-consent';
import type { Post } from './types';

const allowAll: EmbedConsentApi = { isAllowed: () => true, grant: () => {} };

const post = (p: Partial<Post>): Post => ({ title: 'Hello', link: 'https://example.com/p/1', description: '<p>Body</p>', pubDate: '2026-01-02T10:00:00Z', ...p } as Post);

const classes = (parts: HTMLElement[]) => parts.map(p => p.className);

describe('createPostParts', () => {
  it('renders header, linked title and body in order', () => {
    const parts = createPostParts(post({}), { feedName: 'Feed', consent: allowAll });
    expect(classes(parts)).toEqual(['postHeader', 'postTitle', 'postBody']);
    expect(parts[1].querySelector('a')!.getAttribute('href')).toBe('https://example.com/p/1');
    expect(parts[1].querySelector('a')!.getAttribute('target')).toBe('_blank');
    expect(parts[2].innerHTML).toBe('<p>Body</p>');
  });

  it('shows the socialspec handle after the feed name, kept together as one unit', () => {
    const meta = createPostParts(post({}), { feedName: 'RSS Chat', feedHandle: 'rss.chat', consent: allowAll })[0].querySelector('.postMeta')!;
    const source = meta.querySelector(':scope > .postSource')!;
    expect(Array.from(source.children).map(c => c.className)).toEqual(['postFeed', 'postDivider', 'postHandle']);
    expect(source.querySelector('.postHandle')!.textContent).toBe('@rss.chat');
    expect(Array.from(meta.children).map(c => c.className)).toEqual(['postSource', 'postDivider', 'postTime']);
  });

  it('links the handle to the profile page when the app has one', () => {
    const meta = createPostParts(post({}), { feedName: 'F', feedHandle: 'rss.chat', feedHandleHref: '/a/profile/rss.chat', consent: allowAll })[0];
    const a = meta.querySelector<HTMLAnchorElement>('a.postHandle')!;
    expect(a.getAttribute('href')).toBe('/a/profile/rss.chat');
    expect(a.textContent).toBe('@rss.chat');
    expect(a.getAttribute('target')).toBeNull();
    // An absolute URL (another site's profile page) opens in a new tab.
    const ext = createPostParts(post({}), { feedName: 'F', feedHandle: 'rss.chat', feedHandleHref: 'https://sodir.org/profile.html?d=rss.chat', consent: allowAll })[0]
      .querySelector<HTMLAnchorElement>('a.postHandle')!;
    expect(ext.getAttribute('target')).toBe('_blank');
    expect(ext.getAttribute('rel')).toBe('noopener noreferrer');
    // Only paths and http(s) URLs.
    const bad = createPostParts(post({}), { feedName: 'F', feedHandle: 'x.org', feedHandleHref: 'javascript:alert(1)', consent: allowAll })[0];
    expect(bad.querySelector('a.postHandle')).toBeNull();
  });

  it('has no handle part without one', () => {
    const meta = createPostParts(post({}), { feedName: 'F', feedHandle: null, consent: allowAll })[0].querySelector('.postMeta')!;
    expect(Array.from(meta.children).map(c => c.className)).toEqual(['postFeed', 'postDivider', 'postTime']);
  });

  it('omits the title of a titleless post and shows an unlinked title without a link', () => {
    expect(classes(createPostParts(post({ title: undefined }), { feedName: 'F', consent: allowAll }))).toEqual(['postHeader', 'postBody']);
    const title = createPostParts(post({ link: undefined }), { feedName: 'F', consent: allowAll })[1];
    expect(title.querySelector('a')).toBeNull();
    expect(title.textContent).toBe('Hello');
  });

  it('links the feed name by href kind', () => {
    const feedEl = (feedHref?: string) => createPostParts(post({}), { feedName: 'F', feedHref, consent: allowAll })[0].querySelector('.postFeed')!;
    expect(feedEl('https://site.example/').getAttribute('target')).toBe('_blank');
    expect(feedEl('/feed/abc').tagName).toBe('A');
    expect(feedEl('/feed/abc').getAttribute('target')).toBeNull();
    expect(feedEl('mailto:news@example.com').tagName).toBe('SPAN');
    expect(feedEl(undefined).tagName).toBe('SPAN');
  });

  it('places header actions beside the meta line', () => {
    const actions = document.createElement('div');
    actions.className = 'postActions';
    const header = createPostParts(post({}), { feedName: 'F', consent: allowAll, headerActions: actions })[0];
    expect(Array.from(header.children).map(c => c.className)).toEqual(['postMeta', 'postActions']);
  });

  it('renders the byline with a toggleable email and the reply target', () => {
    const parts = createPostParts(post({ author: 'Jane <jane@example.com>', inReplyTo: { value: 'https://www.other.example/post/', isPermalink: true } as Post['inReplyTo'] }),
      { feedName: 'F', consent: allowAll });
    const byline = parts.find(p => p.className == 'postByline')!;
    const author = byline.querySelector('.postAuthor')!;
    expect(author.textContent).toBe('Jane');
    (author as HTMLElement).click();
    expect(author.textContent).toBe('Jane <jane@example.com>');
    expect(byline.querySelector('.postInReplyTo a')!.textContent).toBe('other.example/post');
  });

  it('labels the reply target with its feed title but still links to the post', () => {
    const inReplyTo = { value: 'https://demo.rss.chat/?id=798', isPermalink: true, feedUrl: 'https://demo.rss.chat/users/dave/rss.xml', feedTitle: 'Dave Winer' };
    const byline = createPostParts(post({ inReplyTo }), { feedName: 'F', consent: allowAll }).find(p => p.className == 'postByline')!;
    const link = byline.querySelector('.postInReplyTo a')!;
    expect(link.textContent).toBe('Dave Winer');
    expect(link.getAttribute('href')).toBe('https://demo.rss.chat/?id=798');
    expect(link.getAttribute('title')).toBe('https://demo.rss.chat/?id=798');
  });

  it('removes the "In reply to …" fallback from the body (RFC-8), as the byline shows the reply target', () => {
    const fallback = '<p class="without-extension-source-inreplyto">In reply to <a href="https://demo.rss.chat/?id=798">Dave Winer</a></p>';
    const inReplyTo = { value: 'https://demo.rss.chat/?id=798', isPermalink: true, feedTitle: 'Dave Winer' };
    const parts = createPostParts(post({ inReplyTo, description: `${fallback}<p>I disagree.</p>` }), { feedName: 'F', consent: allowAll });
    expect(parts.find(p => p.className == 'postByline')!.textContent).toBe('In reply to Dave Winer');
    expect(parts.at(-1)!.innerHTML).toBe('<p>I disagree.</p>');
    // Also without inReplyTo: support decides, not the data.
    expect(createPostParts(post({ description: `${fallback}<p>x</p>` }), { feedName: 'F', consent: allowAll }).at(-1)!.innerHTML).toBe('<p>x</p>');
  });

  it('counts a body image as leading even after an "In reply to …" fallback', () => {
    const imageUrl = 'https://cdn.example/images/lead-photo.jpg';
    const description = '<p class="without-extension-source-inreplyto">In reply to <a href="https://a.example/p/1">A blog with a really rather long title, so long that it fills most of a line</a></p>'
      + '<img src="https://cdn.example/images/lead-photo-1200.jpg">';
    expect(classes(createPostParts(post({ imageUrl, description }), { feedName: 'F', consent: allowAll }))).not.toContain('postImage');
  });

  it('shows the lead image unless the body already contains it', () => {
    const imageUrl = 'https://cdn.example/images/lead-photo.jpg';
    expect(classes(createPostParts(post({ imageUrl }), { feedName: 'F', consent: allowAll }))).toContain('postImage');
    expect(classes(createPostParts(post({ imageUrl, description: `<img src="${imageUrl}">` }), { feedName: 'F', consent: allowAll }))).not.toContain('postImage');
  });

  it('gates the YouTube player without consent and drops the gate with it', () => {
    const youtube = { videoId: 'dQw4w9WgXcQ', views: 1 } as Post['youtube'];
    const gated = createPostParts(post({ youtube }), { feedName: 'F', consent: createSessionConsent() });
    expect(gated.some(p => p.classList.contains('embedGate') && p.querySelector('.youtubePlayer'))).toBe(true);
    const open = createPostParts(post({ youtube }), { feedName: 'F', consent: allowAll });
    expect(open.some(p => p.classList.contains('youtubePlayer'))).toBe(true);
    expect(open.find(p => p.classList.contains('youtubeStats'))!.textContent).toBe('1 view');
  });
});

describe('createPostBody', () => {
  it('sanitizes, makes links focussable and gates unconsented iframes', () => {
    const body = createPostBody('<p><a href="https://x.example">x</a></p><script>bad()</script>'
      + '<iframe src="https://www.youtube.com/embed/abc"></iframe>', createSessionConsent());
    expect(body.querySelector('script')).toBeNull();
    expect(body.querySelector('a')!.classList.contains('flowFocussable')).toBe(true);
    const iframe = body.querySelector('iframe')!;
    expect(iframe.getAttribute('src')).toBeNull();
    expect(iframe.getAttribute('data-embed-src')).toBe('https://www.youtube.com/embed/abc');
    expect(iframe.closest('.embedGate')).not.toBeNull();
  });

  it('leaves consented iframes alone', () => {
    const body = createPostBody('<iframe src="https://www.youtube.com/embed/abc"></iframe>', allowAll);
    expect(body.querySelector('iframe')!.getAttribute('src')).toBe('https://www.youtube.com/embed/abc');
    expect(body.querySelector('.embedGate')).toBeNull();
  });

  it('runs the hydrators (e.g. TikTok video ids)', () => {
    const body = createPostBody('<blockquote class="tiktok-embed" cite="https://www.tiktok.com/@a/video/123"><p>t</p></blockquote>', allowAll);
    expect(body.querySelector('blockquote')!.getAttribute('data-video-id')).toBe('123');
  });
});

describe('fallback HTML', () => {
  it('createPostBody removes the fallbacks of the extensions it is given, before sanitizing', () => {
    const html = '<header class="without-extension-source-inreplyto">In reply to A</header><p>Yes.</p>';
    expect(createPostBody(html, allowAll).textContent).toBe('In reply to AYes.');
    expect(createPostBody(html, allowAll, false, [INREPLYTO_EXTENSION]).innerHTML).toBe('<p>Yes.</p>');
  });

  it('removeFallbackHtml matches whole class tokens only and leaves HTML without fallbacks alone', () => {
    const ext = [INREPLYTO_EXTENSION];
    expect(removeFallbackHtml('<p class="a\twithout-extension-source-inreplyto b">x <img src="y.png"></p><p>Yes.</p>', ext)).toBe('<p>Yes.</p>');
    expect(removeFallbackHtml('<p class="without-extension-source-inreplyto-x">x</p>', ext)).toBe('<p class="without-extension-source-inreplyto-x">x</p>');
    expect(removeFallbackHtml('<p class="no-source-inreplyto">x</p>', ext)).toBe('<p class="no-source-inreplyto">x</p>');
    expect(removeFallbackHtml('<p class="without-extension-actions">x</p>', ext)).toBe('<p class="without-extension-actions">x</p>');
    const untouched = '<p>a &amp; b<br/>';
    expect(removeFallbackHtml(untouched, ext)).toBe(untouched);
    expect(removeFallbackHtml(undefined, ext)).toBeUndefined();
  });
});
