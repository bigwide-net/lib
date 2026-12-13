// Emoji reactions (bigwide.net RFC-16, https://github.com/bigwide-net/RFCs/blob/main/RFC-16-Reactions.md): the
// counts that posts and comments carry in `_reactions` (JSON Feed) or `rm:reaction` (RSS), and the reactions a feed
// takes (`_submissions.policies.reactions`). Both are untrusted.

/** The rssmention namespace of RFC-16's RSS mapping. */
export const RM_NS = 'https://rssmention.bigwide.net/';

/** RFC-16 "Few": readers show at most this many. */
export const MAX_REACTIONS = 20;

/** An item's reactions: emoji and count, in the order the feed gives. */
export type ReactionCounts = [emoji: string, count: number][];

const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
const graphemes = (s: string) => Array.from(segmenter.segment(s), g => g.segment);
const isEmoji = (s: string) => !!s.trim() && graphemes(s).length == 1;

/** `_reactions` as shown: only keys that are one grapheme cluster, with counts that are integers of at least 1. */
export function parseReactions(v: unknown): ReactionCounts {
  if (!v || typeof v != 'object' || Array.isArray(v))
    return [];
  return Object.entries(v)
    .filter((e): e is [string, number] => isEmoji(e[0]) && Number.isInteger(e[1]) && e[1] >= 1)
    .slice(0, MAX_REACTIONS);
}

/** The `rm:reaction emoji count` children of an RSS item or channel. */
export function parseRssReactions(parent: Element): ReactionCounts {
  const counts: Record<string, number> = {};
  for (const el of Array.from(parent.children))
    if (el.namespaceURI == RM_NS && el.localName == 'reaction') {
      const emoji = el.getAttribute('emoji')?.trim() ?? '';
      const count = el.getAttribute('count')?.trim() ?? '';
      if (/^\d+$/.test(count) && !(emoji in counts))
        counts[emoji] = parseInt(count, 10);
    }
  return parseReactions(counts);
}

/** The reactions a feed takes (`_submissions.policies.reactions`), in its order: each grapheme cluster one, whitespace
 *  ignored, each only once. Empty without a policy. */
export function reactionPolicy(policy: unknown): string[] {
  if (typeof policy != 'string')
    return [];
  return [...new Set(graphemes(policy).filter(g => g.trim()))].slice(0, MAX_REACTIONS);
}
