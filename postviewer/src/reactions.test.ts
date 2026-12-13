import { createComment, createCommentList, parseCommentsFeed } from './comments';
import { parseReactions, reactionPolicy } from './reactions';

describe('reactions (RFC-16)', () => {
  it('keeps one-grapheme keys with integer counts of at least 1, in the given order', () => {
    expect(parseReactions({ '😂': 2, '👍🏽': 1, '👨‍👩‍👧': 3, 'ab': 4, '❤️': 0, '😮': 1.5, '🎉': '2', ' ': 1 }))
      .toEqual([['😂', 2], ['👍🏽', 1], ['👨‍👩‍👧', 3]]);
    expect([parseReactions(undefined), parseReactions(['👍']), parseReactions('👍')]).toEqual([[], [], []]);
    expect(parseReactions(Object.fromEntries(Array.from({ length: 30 }, (_, i) => [String.fromCodePoint(0x1F600 + i), 1])))).toHaveLength(20);
  });

  it('reads a feed\'s policy as its grapheme clusters', () => {
    expect(reactionPolicy(' 👍❤️ 😂👍 ')).toEqual(['👍', '❤️', '😂']);
    expect([reactionPolicy(undefined), reactionPolicy(3)]).toEqual([[], []]);
  });

  it('come with the comments of JSON and RSS comment feeds, and are rendered as the reader likes', () => {
    const json = JSON.stringify({ version: 'https://jsonfeed.org/version/1.1', items: [
      { id: 'a', content_text: 'Hi', _reactions: { '👍': 2, '😂': 1 } }, { id: 'b', content_text: 'Ho' }] });
    const [a, b] = parseCommentsFeed(json, 'https://example.com/c.json');
    expect([a.reactions, b.reactions]).toEqual([[['👍', 2], ['😂', 1]], undefined]);
    const rss = `<rss version="2.0" xmlns:rm="https://rssmention.bigwide.net/"><channel><item><description>Hi</description>
      <rm:reaction emoji="❤️" count="3"/><rm:reaction emoji="👍" count="x"/></item></channel></rss>`;
    expect(parseCommentsFeed(rss, 'https://example.com/c.xml')[0].reactions).toEqual([['❤️', 3]]);

    expect(createComment(a, 'https://example.com/').textContent).toBe('AnonymousHi'); // nothing without a renderer
    const list = createCommentList([a, b], 'https://example.com/', {
      reactions: r => Object.assign(document.createElement('p'), { className: 'r', textContent: r.map(([e, n]) => e + n).join(' ') }),
    });
    expect(Array.from(list.querySelectorAll('.comment'), c => c.querySelector('.r')?.textContent)).toEqual(['👍2 😂1', undefined]);
  });
});
