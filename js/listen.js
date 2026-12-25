// Nút nghe và hướng dẫn khi máy chưa có giọng tiếng Trung.

import { h, icon } from './dom.js';
import { canHear, speak } from './speech.js';

/** Nút nghe, hoặc null nếu máy không có giọng đọc. */
export function listenButton(text, { big = false } = {}) {
  if (!canHear()) return null;
  return h('button', {
    type: 'button', class: big ? 'listen listen-big' : 'listen', 'aria-label': big ? null : `Nghe ${text}`, onclick: () => speak(text),
  }, icon('sound'), big ? 'Nghe' : null);
}

export function voiceHelp() {
  if (canHear()) return null;
  return h('details', { class: 'voice-help' },
    h('summary', {}, 'Máy chưa có giọng tiếng Trung. Câu nghe được bỏ qua, không tính sai. ', h('u', {}, 'Cách cài')),
    h('ul', {},
      h('li', {}, h('b', {}, 'iPhone: '), 'Cài đặt → Trợ năng → Nội dung được đọc → Giọng nói → Tiếng Trung, tải một giọng Trung Quốc đại lục.'),
      h('li', {}, h('b', {}, 'Android: '), 'Cài đặt → tìm “Chuyển văn bản sang lời nói” → cài dữ liệu giọng nói → Tiếng Trung (Trung Quốc).'),
      h('li', {}, h('b', {}, 'Windows: '), 'Cài đặt → Thời gian và ngôn ngữ → Giọng nói → Thêm giọng nói → Chinese (Simplified, China).')),
    h('p', {}, 'Cài xong thì đóng hẳn trang rồi mở lại. Tên mục có thể khác một chút tùy máy.'));
}
