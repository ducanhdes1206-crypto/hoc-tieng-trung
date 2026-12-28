// Phần Cài đặt để chọn giọng đọc tiếng Trung.

import { h } from './dom.js';
import { availableVoices, currentVoice, speak, voiceReady } from './speech.js';

export function voiceSection(settings, updateSettings, sample) {
  const box = h('div', { class: 'voice-section' });
  const fill = () => {
    const voices = availableVoices();
    if (!voices.length) return;
    box.replaceChildren(h('fieldset', {}, h('legend', {}, 'Giọng đọc tiếng Trung'),
      h('div', { class: 'choices' }, voices.map((v) => h('label', {},
        h('input', {
          type: 'radio', name: 'voice', value: v.voiceURI, checked: v.voiceURI === currentVoice()?.voiceURI,
          onchange: () => { updateSettings({ voice: v.voiceURI }); speak(sample); },
        }), h('span', {}, v.name)))),
      h('p', { class: 'small' }, 'Bấm vào một giọng để nghe thử. Giọng thường tự nhiên hơn được xếp trước.'),
      h('div', { class: 'button-row' },
        h('button', { type: 'button', class: 'button button-plain', onclick: () => speak(sample) }, 'Nghe lại giọng đang chọn'))));
  };
  fill();
  voiceReady.then(fill);
  return box;
}
