import './campaign.css';
import { voiceByClip } from './voice-lines.js';

function element(tag, options = {}) {
  const node = document.createElement(tag);
  Object.assign(node, options);
  return node;
}

export function createCampaignPanel(host, { choose, speak, onClose }) {
  const dialog = element('dialog', { id: 'campaign-dialog' });
  const heading = element('h2', { id: 'campaign-heading' });
  const speaker = element('p', { className: 'campaign-speaker' });
  const line = element('p', { className: 'campaign-line' });
  const evidence = element('p', { className: 'campaign-evidence', hidden: true });
  const choices = element('div', { className: 'campaign-choices' });
  const leave = element('button', { type: 'button', textContent: 'Leave' });
  dialog.setAttribute('aria-labelledby', heading.id);
  dialog.append(heading, speaker, line, evidence, choices, leave);
  host.append(dialog);
  let activeSite = null;

  function close() {
    if (!dialog.open) return;
    dialog.close();
    activeSite = null;
    onClose();
  }

  leave.addEventListener('click', close);
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    close();
  });

  return {
    get active() { return dialog.open; },
    open(scene) {
      if (!scene) return;
      activeSite = scene.site;
      heading.textContent = scene.title;
      const voice = voiceByClip(scene.voice);
      speaker.textContent = voice?.speaker ?? '';
      line.textContent = voice?.text ?? '';
      evidence.textContent = scene.evidence ?? '';
      evidence.hidden = !evidence.textContent;
      choices.replaceChildren(...scene.choices.map((choice) => {
        const wrapper = element('div');
        const button = element('button', { type: 'button', textContent: choice.label, disabled: !!choice.requirement });
        button.dataset.campaignChoice = choice.id;
        button.dataset.actionTone = choice.requirement ? 'neutral' : 'conversation';
        button.addEventListener('click', () => {
          if (activeSite !== scene.site || !choose(scene.site, choice.id, choice.voice)) return;
          close();
        });
        wrapper.append(button);
        if (choice.consequence) wrapper.append(element('small', { textContent: choice.consequence }));
        if (choice.requirement) wrapper.append(element('small', { className: 'campaign-requirement', textContent: choice.requirement }));
        return wrapper;
      }));
      if (!dialog.open) dialog.show();
      // Focus a neutral control so keyboard confirmation always requires a deliberate choice.
      leave.focus({ preventScroll: true });
      speak(voice);
    },
    close,
  };
}
