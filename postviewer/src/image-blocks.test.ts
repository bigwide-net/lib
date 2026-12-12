import { markImageBlocks } from './image-blocks';

const marked = (html: string) => {
    const div = document.createElement('div');
    div.innerHTML = html;
    markImageBlocks(div);
    return [...div.querySelectorAll('.imageBlock')].map(e => e.tagName + (e == div ? ' (root)' : ''));
};

test('blocks that hold nothing but images', () => {
    expect(marked('<p><img src="a.png"></p>')).toEqual(['P']);
    expect(marked('<p>\n  <a href="x"><img src="a.png"></a>\n</p>')).toEqual(['P']);
    expect(marked('<p><img src="a.png"><br><img src="b.png"></p>')).toEqual(['P']);
    expect(marked('<div><picture><source srcset="a.webp"><img src="a.png"></picture></div>')).toEqual(['DIV']);
});

test('not images in running text', () => {
    expect(marked('<p>An icon <img src="a.png"> in a sentence</p>')).toEqual([]);
    expect(marked('<p><a href="x"><img src="a.png"> caption</a></p>')).toEqual([]);
    expect(marked('<figure><img src="a.png"><figcaption>A</figcaption></figure>')).toEqual([]);
});

test('the root itself, when it is only an image', () => {
    const div = document.createElement('div');
    div.innerHTML = '<img src="a.png">';
    markImageBlocks(div);
    expect(div.classList.contains('imageBlock')).toBe(true);
});

test('a DocumentFragment (rendered Markdown)', () => {
    const t = document.createElement('template');
    t.innerHTML = '<p><img src="a.png"></p><p>text <img src="b.png"></p>';
    markImageBlocks(t.content, 'centered');
    expect([...t.content.querySelectorAll('.centered')].length).toBe(1);
});
