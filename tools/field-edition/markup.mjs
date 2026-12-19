import assert from 'node:assert/strict';
import { marked } from 'marked';
import { defaultTreeAdapter as tree, html, parseFragment, serialize } from 'parse5';

// The field book uses only the static markup present in the project records.
// Parse the actual article first so that code samples stay text and comments
// never contribute to heading names or destination paths.
const plain = 'h1 h2 h3 h4 pre strong ul ol li table thead tbody tr em blockquote br details summary'.split(
  ' '
);
const allowed = new Map(plain.map((tag) => [tag, []]));
for (const tag of ['p', 'td', 'th']) allowed.set(tag, ['align']);
allowed.set('a', ['href', 'title']);
allowed.set('img', ['src', 'alt', 'title', 'width', 'height']);
allowed.set('code', ['class']);

function content(node) {
  return node.nodeName === '#text' ? node.value : node.childNodes.map(content).join('');
}
function slug(heading) {
  return content(heading)
    .toLowerCase()
    .trim()
    .replace(/[^\p{Letter}\p{Number}_ -]/gu, '')
    .replaceAll(' ', '-');
}

export function renderArticle(file, body, translate) {
  const root = parseFragment(marked.parse(body, { gfm: true, async: false }));
  function visit(parent) {
    for (const node of [...parent.childNodes]) {
      if (tree.isTextNode(node)) continue;
      if (tree.isCommentNode(node)) {
        tree.detachNode(node);
        continue;
      }
      const tag = node.tagName;
      assert.ok(
        node.namespaceURI === html.NS.HTML && allowed.has(tag),
        file + ' has an unsupported tag ' + tag
      );
      const attributes = allowed.get(tag);
      for (const a of node.attrs) {
        assert.ok(
          !a.namespace && attributes.includes(a.name),
          file + ' has an unsupported ' + tag + ' attribute ' + a.name
        );
        if (a.name === 'src' || a.name === 'href') {
          const value = translate(file, a.value, a.name);
          const url = new URL(value, 'https://book.invalid/book/chapter.html');
          assert.ok(['https:', 'http:', 'mailto:'].includes(url.protocol), file + ' has an unsupported link');
          if (a.name === 'src')
            assert.ok(
              value.startsWith('../media/') && url.origin === 'https://book.invalid',
              file + ' needs a local image'
            );
          a.value = value;
        }
      }
      visit(node);
      if (/^h[1-4]$/.test(tag)) node.attrs.push({ name: 'id', value: slug(node) });
      if (tag === 'img') node.attrs.push({ name: 'loading', value: 'lazy' });
      if (tag === 'table') {
        const holder = tree.createElement('div', html.NS.HTML, [{ name: 'class', value: 'scroll' }]);
        tree.insertBefore(parent, holder, node);
        tree.detachNode(node);
        tree.appendChild(holder, node);
      }
    }
  }
  visit(root);
  return serialize(root);
}
