// Phần Cài đặt về lịch học và dữ liệu: ngày học, sao lưu, khôi phục, xóa tiến độ.

import { h, icon } from './dom.js';
import { STATUS, formatDate } from './schedule.js';
import { makeBackup, readBackup } from './store.js';

const WEEKDAYS = [[1, 'Thứ Hai'], [2, 'Thứ Ba'], [3, 'Thứ Tư'], [4, 'Thứ Năm'], [5, 'Thứ Sáu'], [6, 'Thứ Bảy'], [0, 'Chủ nhật']];
const NEEDED = 3;

/** Ngày của buổi sắp tới, kể cả buổi ôn trước khi làm lại bài kiểm tra. */
function nextDate(plan) {
  const open = plan.find((i) => i.status !== STATUS.PASSED);
  return open && (open.review && !open.review.done ? open.review.date : open.date);
}

export function studyDaysSection({ studyDays, setStudyDays }) {
  const chosen = new Set(studyDays);
  const status = h('p', { class: 'small', role: 'status' }, 'Chọn đúng 3 ngày. Lịch các buổi chưa học được xếp lại theo ngày bạn chọn.');
  const change = (day) => (event) => {
    if (event.target.checked) chosen.add(day);
    else chosen.delete(day);
    if (chosen.size !== NEEDED) {
      status.textContent = `Đang chọn ${chosen.size} ngày, ${chosen.size < NEEDED ? `chọn thêm ${NEEDED - chosen.size}` : `bỏ bớt ${chosen.size - NEEDED}`} ngày. Lịch cũ vẫn giữ nguyên.`;
      return;
    }
    const date = nextDate(setStudyDays([...chosen]));
    status.textContent = `✓ Đã xếp lại lịch.${date ? ` Buổi tới: ${formatDate(date)}.` : ''}`;
  };
  return h('fieldset', {}, h('legend', {}, 'Ngày học trong tuần'),
    h('div', { class: 'choices' }, WEEKDAYS.map(([day, label]) => h('label', {},
      h('input', { type: 'checkbox', value: String(day), checked: chosen.has(day), onchange: change(day) }), h('span', {}, label)))),
    status);
}

/** Lưu file về máy. Trên điện thoại thì mở bảng Chia sẻ để chọn nơi lưu. */
async function saveFile(name, text) {
  const file = new File([text], name, { type: 'application/json' });
  if (window.matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return true;
    } catch (error) {
      if (error.name === 'AbortError') return false; // người dùng tự đóng bảng Chia sẻ
    }
  }
  const url = URL.createObjectURL(file);
  h('a', { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  return true;
}

const lessonsDone = (state) => Object.values(state.history).reduce((n, list) => n + list.length, 0);

export function dataSection({ state, today, replaceState, clearProgress }) {
  const message = h('p', { class: 'data-message', role: 'status' });
  const confirmArea = h('div');
  const say = (text) => { message.textContent = text; };

  /** Hỏi lại trước khi làm việc không quay lại được. */
  function confirmFirst({ question, detail, yes, onYes, returnTo }) {
    say('');
    const close = () => { confirmArea.replaceChildren(); returnTo.focus(); };
    const no = h('button', { type: 'button', class: 'button button-plain', onclick: close }, 'Không, giữ nguyên');
    confirmArea.replaceChildren(h('div', { class: 'confirm', role: 'alertdialog', 'aria-label': question },
      h('p', {}, h('b', {}, question)), h('p', {}, detail),
      h('div', { class: 'button-row' }, no,
        h('button', { type: 'button', class: 'button button-danger', onclick: () => { close(); onYes(); } }, yes))));
    no.focus();
  }

  const backup = h('button', {
    type: 'button',
    class: 'button',
    onclick: async () => {
      confirmArea.replaceChildren();
      const saved = await saveFile(`tieng-trung-${today}.json`, makeBackup(state, today));
      say(saved ? '✓ Đã tạo file sao lưu. Hãy cất file ở nơi dễ tìm.' : 'Chưa lưu file.');
    },
  }, 'Sao lưu ra file');

  const input = h('input', {
    type: 'file',
    accept: '.json,application/json',
    class: 'visually-hidden',
    tabindex: '-1',
    'aria-hidden': 'true',
    onchange: async () => {
      const [file] = input.files;
      input.value = '';
      if (!file) return;
      let saved;
      try {
        saved = readBackup(await file.text());
      } catch (error) {
        confirmArea.replaceChildren();
        say(error.message);
        return;
      }
      confirmFirst({
        question: 'Thay tiến độ hiện tại bằng bản sao lưu này?',
        detail: `Bản sao lưu ngày ${formatDate(saved.savedAt)}, đã học ${lessonsDone(saved.state)} buổi. Máy này đang có ${lessonsDone(state)} buổi.`,
        yes: 'Khôi phục',
        returnTo: restore,
        onYes: () => replaceState(saved.state),
      });
    },
  });
  const restore = h('button', { type: 'button', class: 'button button-plain', onclick: () => input.click() }, 'Khôi phục từ file');
  const remove = h('button', {
    type: 'button',
    class: 'text-button',
    onclick: () => confirmFirst({
      question: 'Xóa toàn bộ tiến độ?',
      detail: 'Điểm, lịch đã dời, thẻ ôn và ghi chú sẽ mất hẳn. Bạn nên sao lưu ra file trước. Cỡ chữ, pinyin và ngày học được giữ lại.',
      yes: 'Xóa hết',
      returnTo: remove,
      onYes: () => { clearProgress(); },
    }),
  }, icon('cross'), 'Xóa tiến độ');

  return h('section', { class: 'data-section' }, h('h2', {}, 'Dữ liệu học của bạn'),
    h('p', { class: 'lead' }, `Trang tự lưu sau mỗi câu bạn làm, không cần sao lưu sau từng buổi. Đang lưu ${lessonsDone(state)} buổi trong máy này. Chỉ cần sao lưu ra file khi muốn chuyển sang máy khác.`),
    h('div', { class: 'button-row' }, backup, restore, input), confirmArea, message, remove);
}
