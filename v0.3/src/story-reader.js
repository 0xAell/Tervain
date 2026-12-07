import './story-reader.css';
import { writings } from './story-writings.js';

export function createStoryReader(parent, { onClose } = {}) {
  const doc = parent.ownerDocument;
  const dialog = doc.createElement('dialog');
  dialog.id = 'story-reader';
  dialog.setAttribute('aria-labelledby', 'story-reader-heading');

  const heading = doc.createElement('h2');
  heading.id = 'story-reader-heading';
  heading.tabIndex = -1;

  const body = doc.createElement('div');
  body.className = 'story-reader-body';
  body.setAttribute('role', 'region');
  body.setAttribute('aria-labelledby', heading.id);
  body.tabIndex = 0;

  const dismiss = doc.createElement('button');
  dismiss.type = 'button';
  dismiss.textContent = 'Close';
  dismiss.dataset.actionTone = 'neutral';
  dialog.append(heading, body, dismiss);
  parent.append(dialog);

  function close() {
    if (!dialog.open) return;
    dialog.close();
    onClose?.();
  }

  dismiss.addEventListener('click', close);
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    close();
  });

  return {
    open(id, ending) {
      if (!Object.hasOwn(writings, id)) return false;
      const { title, paragraphs, endings } = writings[id];
      heading.textContent = title;
      const edition = endings && Object.hasOwn(endings, ending) ? endings[ending] : [];
      body.replaceChildren(...[...edition, ...paragraphs].map((text) => {
        const paragraph = doc.createElement('p');
        paragraph.textContent = text;
        return paragraph;
      }));
      if (!dialog.open) dialog.showModal();
      body.scrollTop = 0;
      heading.focus({ preventScroll: true });
      return true;
    },
    close,
    get active() { return dialog.open; },
  };
}
