import assert from 'node:assert/strict';
import test from 'node:test';
import { renderArticle } from './markup.mjs';

test('headings keep their book anchors, emphasis, punctuation and printed examples', () => {
  const calls = [];
  const html = renderArticle(
    'doc.md',
    '## A **road** & a pier\n\n<!-- exhibit -->\n\n[Map](map.md)\n\n' + '![Rillford](bridge.jpg)\n\n`<br>`',
    (file, value, attribute) => {
      calls.push([file, value, attribute]);
      return attribute === 'href' ? 'Map.html' : '../media/bridge.jpg';
    }
  );
  assert.ok(html.includes('<h2 id="a-road--a-pier">A <strong>road</strong> &amp; a pier</h2>'));
  assert.ok(html.includes('<code>&lt;br&gt;</code>'));
  assert.ok(!html.includes('exhibit'));
  assert.ok(html.includes('<a href="Map.html">Map</a>'));
  assert.ok(html.includes('loading="lazy"'));
  assert.deepEqual(calls, [
    ['doc.md', 'map.md', 'href'],
    ['doc.md', 'bridge.jpg', 'src'],
  ]);
});

test('tables retain their cells and alignment inside a single scrolling container', () => {
  const html = renderArticle(
    'notes.md',
    '| Left | Right |\n| --- | ---: |\n| Millrest | 8 |',
    (file, url) => url
  );
  assert.ok(html.includes('<div class="scroll"><table>'));
  assert.ok(html.includes('<td align="right">8</td>'));
  assert.ok(html.includes('</table></div>'));
});

test('book assets must be available offline and unsupported page furniture stops packaging', () => {
  const same = (file, url) => url;
  assert.throws(() => renderArticle('notes.md', '![A portrait](portrait.jpg)', same), /local image/);
  assert.throws(() => renderArticle('notes.md', '<section>Article</section>', same), /unsupported tag/);
  assert.throws(
    () => renderArticle('notes.md', '<p style="color:blue">Article</p>', same),
    /unsupported p attribute/
  );
});
