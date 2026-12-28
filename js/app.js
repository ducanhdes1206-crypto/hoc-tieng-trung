// Khởi động trang: đọc dữ liệu, chuyển mục, lưu cài đặt.

import { h, icon } from './dom.js';
import { assessmentView, wrongWordsView } from './assessment.js';
import { loadCourses } from './data.js';
import { createExam, examSpec, gradeExam } from './exam.js';
import { examResultView } from './exam-result.js';
import { examView } from './exam-view.js';
import { resultsView } from './results-view.js';
import { addLearned, dueToday, gradeCard, markWrong } from './review.js';
import { cardsView, reviewView } from './review-view.js';
import {
  STATUS, buildPlan, calendarOf, catchUp, isExam, localISO, needsReview, reschedule, respread, scheduleReview, withStatus,
} from './schedule.js';
import { createReview, createSession, resume, summarize } from './session.js';
import { canHear, chooseVoice, stopSpeaking, voiceReady } from './speech.js';
import { isInstalled, setupOffline } from './offline.js';
import { looksPrivate, readMirror, writeMirror } from './mirror.js';
import { KEY, createSaver, emptyState, loadState, newest } from './store.js';
import { scenery } from './scenery.js';
import { sessionView } from './session-view.js';
import * as views from './views.js';

const SECTIONS = [
  { path: 'hom-nay', label: 'Hôm nay', icon: 'today', view: views.todayView },
  { path: 'lo-trinh', label: 'Lộ trình', icon: 'path', view: views.roadmapView },
  { path: 'on-tap', label: 'Ôn tập', icon: 'review', view: reviewView },
  { path: 'kiem-tra', label: 'Kiểm tra', icon: 'test', view: views.testsView },
  { path: 'ket-qua', label: 'Kết quả', icon: 'results', view: resultsView },
  { path: 'cai-dat', label: 'Cài đặt', icon: 'settings', view: views.settingsView },
];

// Các trang mở từ bên trong một mục. `parent` là mục được tô sáng trên thanh điều hướng.
const PAGES = {
  bai: { parent: 'lo-trinh', view: views.lessonView },
  hoc: { parent: 'hom-nay', view: (ctx) => sessionView({ ...ctx, lessonSession: openSession() }) },
  'danh-gia': { parent: 'ket-qua', view: assessmentView },
  'on-sai': { parent: 'ket-qua', view: wrongWordsView },
  'on-the': { parent: 'on-tap', view: cardsView },
  'lam-bai': { parent: 'kiem-tra', view: (ctx, key) => examView({ ...ctx, run: openExam(key) }) },
  'ket-qua-kiem-tra': { parent: 'kiem-tra', view: examResultView },
};

const nav = document.getElementById('dieu-huong');
const page = document.getElementById('trang');
const notice = document.getElementById('thong-bao');

// Một số trình duyệt chặn localStorage ngay khi đọc tới nó.
const storage = {
  getItem: (key) => window.localStorage.getItem(key),
  setItem: (key, value) => window.localStorage.setItem(key, value),
};

const copy = await readMirror();
const saver = createSaver(storage);
const { state, problem } = newest(loadState(storage), copy);
let courses = [];
const offlineReady = setupOffline();

function showNotice(text) {
  notice.replaceChildren(h('p', { class: 'warning' }, text));
}

const CANNOT_SAVE = 'Trình duyệt không cho lưu tiến độ. Bạn vẫn xem được bài, nhưng đóng trang là mất. Hãy tắt chế độ ẩn danh hoặc dùng trình duyệt khác.';

function save() {
  const outcome = saver.save(state);
  if (outcome === 'stale') location.reload();
  else writeMirror(state);
  if (outcome === 'blocked') showNotice(CANNOT_SAVE);
}

function applySettings() {
  document.documentElement.dataset.fontSize = state.settings.fontSize;
  document.documentElement.dataset.pinyin = state.settings.showPinyin ? 'show' : 'hide';
  chooseVoice(state.settings.voice);
}

function updateSettings(change) {
  Object.assign(state.settings, change);
  save();
  applySettings();
}

const activeCourse = () => courses.find((c) => c.file === state.settings.course) ?? courses[0];

function currentPlan({ file, course }) {
  return withStatus(buildPlan(course, state.dates[file]), state.progress[file] ?? {});
}

const calendarFor = ({ course }) => calendarOf(course, state.settings.studyDays);

/** Thêm thẻ ôn cho từ của các bài đã học, rồi đánh dấu các từ vừa sai. */
function updateCards({ file, course }, wrongWords = []) {
  const today = localISO(new Date());
  const cards = addLearned(state.cards[file] ?? {}, course, state.progress[file] ?? {}, today);
  state.cards[file] = markWrong(cards, wrongWords, today);
}

/** Xếp lại lịch của mọi khóa theo 3 ngày học đang chọn. */
function respreadAll() {
  const today = localISO(new Date());
  for (const active of courses) {
    const { file, course } = active;
    const busyToday = [...(state.history[file] ?? []), ...(state.exams[file] ?? [])].some((r) => r.date === today)
      || Object.values(state.progress[file] ?? {}).some((p) => p.review?.done === today);
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const open = firstOpen(active);
    const { changes, reviewDate } = respread(currentPlan(active), buildPlan(course), busyToday ? localISO(tomorrow) : today, calendarFor(active));
    state.dates[file] = { ...state.dates[file], ...changes };
    if (reviewDate) state.progress[file][open.key].review.date = reviewDate;
  }
}

function setStudyDays(studyDays) {
  state.settings.studyDays = studyDays;
  respreadAll();
  save();
  return currentPlan(activeCourse());
}

/** Thay toàn bộ dữ liệu đang dùng, rồi về mục Hôm nay. */
function replaceState(next) {
  Object.assign(state, next, { rev: Math.max(state.rev, next.rev) });
  courses.forEach((active) => updateCards(active));
  save();
  applySettings();
  location.hash = '#/hom-nay';
}

function clearProgress() {
  Object.assign(state, emptyState(), { settings: state.settings, rev: state.rev });
  if (state.settings.studyDays) respreadAll();
  replaceState(state);
}

/** Dời lịch từ mục `key` trở đi nếu cần. */
function moveDates(active, key) {
  const changes = reschedule(currentPlan(active), key, localISO(new Date()), calendarFor(active));
  state.dates[active.file] = { ...state.dates[active.file], ...changes };
}

const firstOpen = (active) => currentPlan(active).find((i) => i.status !== STATUS.PASSED);

/** Sau khi đạt một mục: dời lịch nếu cần rồi trả về buổi tiếp theo { key, date }, hoặc null nếu hết khóa. */
function nextAppointment(active) {
  const following = firstOpen(active);
  if (!following) return null;
  moveDates(active, following.key);
  const { key, date } = firstOpen(active);
  return { key, date };
}

/** Buổi học mới cho mục đang mở: bài học, hoặc buổi ôn sau bài kiểm tra chưa đạt. */
function newSession(active) {
  const { file, course } = active;
  const item = firstOpen(active);
  if (item && needsReview(item)) {
    const record = (state.exams[file] ?? []).findLast((r) => r.key === item.key);
    return record ? createReview({ course, record, rng: Math.random }) : null;
  }
  if (item?.data.type !== 'lesson') return null;
  return createSession({
    course, plan: currentPlan(active), key: item.key, progress: state.progress[file] ?? {}, rng: Math.random,
  });
}

/** Buổi đang học dở, hoặc buổi mới. Trả về null nếu việc tiếp theo là làm bài kiểm tra. */
function openSession() {
  const active = activeCourse();
  const { file, course } = active;
  if (!state.sessions[file]) {
    const created = newSession(active);
    if (!created) return null;
    state.sessions[file] = created;
    save();
  }
  const session = state.sessions[file];
  return {
    session,
    save,
    get plan() { return currentPlan(active); },
    resume() {
      const planned = session.key;
      const movedBack = resume(session, { course, plan: currentPlan(active), rng: Math.random, canHear: canHear() });
      if (movedBack) moveDates(active, planned);
      save();
    },
    finish() {
      if (session.review) {
        state.progress[file][session.key].review.done = localISO(new Date());
        moveDates(active, session.key);
        delete state.sessions[file];
        save();
        location.replace(`#/lam-bai/${session.key}`);
        return;
      }
      const record = { ...summarize(session), date: localISO(new Date()), at: Date.now() };
      state.progress[file] = { ...state.progress[file], [record.key]: { result: record.result } };
      record.next = nextAppointment(active);
      updateCards(active, record.wrongWords);
      const history = [...(state.history[file] ?? []), record];
      state.history[file] = history;
      delete state.sessions[file];
      save();
      location.replace(`#/danh-gia/${history.length}`);
    },
  };
}

/** Ghi kết quả bài kiểm tra, dời lịch, và tạo buổi ôn nếu chưa đạt. */
function finishExam(active, spec) {
  const { file } = active;
  const today = localISO(new Date());
  const record = { ...gradeExam(state.exam[file], spec), date: today, at: Date.now() };
  const { key } = record;
  const progress = state.progress[file] ?? {};
  // Làm lại một bài đã đạt thì chỉ ghi điểm, không khóa lại lộ trình.
  record.extra = progress[key]?.result === STATUS.PASSED;
  if (!record.extra) {
    const wrongWords = record.wrongWords.map((w) => w.zh);
    if (record.passed) {
      state.progress[file] = { ...progress, [key]: { result: STATUS.PASSED, wrongWords } };
      record.next = nextAppointment(active);
    } else {
      const { reviewDate, changes } = scheduleReview(currentPlan(active), key, today, calendarFor(active));
      state.progress[file] = { ...progress, [key]: { result: STATUS.RETRY, wrongWords, review: { date: reviewDate, done: null } } };
      state.dates[file] = { ...state.dates[file], ...changes };
      record.next = { key, date: reviewDate, review: true };
    }
  }
  updateCards(active, record.wrongWords);
  const exams = [...(state.exams[file] ?? []), record];
  state.exams[file] = exams;
  delete state.exam[file];
  save();
  location.replace(`#/ket-qua-kiem-tra/${exams.length}`);
}

/** Bài kiểm tra `key`: bài đang làm dở nếu có, và các việc làm được với nó. */
function openExam(key) {
  const active = activeCourse();
  const { file, course } = active;
  const plan = currentPlan(active);
  const item = plan.find((i) => i.key === key && isExam(i));
  if (!item) return null;
  const spec = examSpec(course, item);
  const unfinished = state.exam[file] ?? null;
  const isThis = unfinished?.key === key;
  return {
    item,
    spec,
    exam: isThis ? unfinished : null,
    other: unfinished && !isThis ? plan.find((i) => i.key === unfinished.key) : null,
    save,
    start() {
      const previous = (state.exams[file] ?? []).findLast((r) => r.key === key);
      state.exam[file] = createExam({ course, spec, key, previous, now: Date.now(), rng: Math.random });
      save();
      render({ moveFocus: true });
    },
    finish: () => finishExam(active, spec),
  };
}

/** Thẻ ôn của khóa đang học. */
function reviewOf({ file }) {
  const today = localISO(new Date());
  const cards = state.cards[file] ?? {};
  return {
    cards,
    due: dueToday(cards, today),
    answer(zh, right) {
      state.cards[file][zh] = gradeCard(state.cards[file][zh], right, today);
      save();
      return state.cards[file][zh];
    },
  };
}

function context() {
  const active = activeCourse();
  const today = localISO(new Date());
  return {
    course: active.course,
    courseFile: active.file,
    courses,
    ...catchUp(currentPlan(active), today, calendarFor(active)), // plan, daysLate
    review: reviewOf(active),
    session: state.sessions[active.file] ?? null,
    history: state.history[active.file] ?? [],
    exam: state.exam[active.file] ?? null,
    exams: state.exams[active.file] ?? [],
    save,
    today,
    state,
    settings: state.settings,
    studyDays: calendarFor(active).studyDays,
    setStudyDays,
    replaceState,
    clearProgress,
    updateSettings,
    installed: isInstalled(),
    offlineReady,
  };
}

function renderNav(activePath) {
  const level = courses.length ? context().course.level : '';
  const brand = h('p', { class: 'brand' }, h('img', { src: 'css/icon.svg', alt: '' }),
    h('span', { class: 'brand-name' }, 'Tiếng Trung', h('span', {}, level)));
  nav.replaceChildren(brand, ...SECTIONS.map((s) => h('a', {
    href: `#/${s.path}`, 'aria-current': s.path === activePath ? 'page' : null,
  }, icon(s.icon), h('span', {}, s.label))), scenery(0));
}

function render({ moveFocus }) {
  const [path, id] = location.hash.replace(/^#\/?/, '').split('/');
  const inner = Object.hasOwn(PAGES, path) ? PAGES[path] : null;
  const section = SECTIONS.find((s) => s.path === (inner ? inner.parent : path)) ?? SECTIONS[0];
  stopSpeaking();
  renderNav(section.path);
  if (!courses.length) return;
  page.replaceChildren(...(inner ? inner.view(context(), id) : section.view(context())).filter(Boolean));
  const heading = page.querySelector('h1');
  document.title = `${heading.textContent} · Học tiếng Trung`;
  if (moveFocus) {
    window.scrollTo(0, 0);
    heading.focus({ preventScroll: true });
  }
}

document.querySelector('.skip').addEventListener('click', (event) => {
  event.preventDefault();
  document.getElementById('noi-dung').focus();
});

window.addEventListener('hashchange', () => render({ moveFocus: true }));

// Mở trang ở hai thẻ: thẻ kia vừa lưu thì tải lại thẻ này, để bản cũ không ghi đè tiến độ mới.
window.addEventListener('storage', (event) => {
  if (event.key === KEY && event.newValue !== null) location.reload();
});

// Để trang mở qua đêm thì khi quay lại vẫn hiện đúng ngày.
let shownDay = localISO(new Date());
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && saver.isStale()) {
    location.reload();
    return;
  }
  const day = localISO(new Date());
  if (!document.hidden && day !== shownDay) {
    shownDay = day;
    render({ moveFocus: false });
  }
});

// Quay lại bằng nút Lùi thì trình duyệt có thể hiện nguyên trang cũ.
window.addEventListener('pageshow', (event) => {
  if (event.persisted && saver.isStale()) location.reload();
});

// Xin trình duyệt đừng tự dọn tiến độ khi máy đầy.
navigator.storage?.persist?.().catch(() => {});

applySettings();
render({ moveFocus: false });
if (problem === 'unreadable') {
  showNotice('Không đọc được tiến độ đã lưu nên trang bắt đầu lại từ đầu. Bản cũ vẫn được giữ trong trình duyệt.');
} else {
  save(); // thử lưu ngay để báo sớm nếu trình duyệt chặn
}

looksPrivate().then((yes) => {
  if (yes) showNotice('Có vẻ bạn đang mở thẻ Riêng tư. Đóng thẻ là mất tiến độ. Hãy mở trang này ở thẻ Safari thường, hoặc từ biểu tượng trên màn hình chính.');
});

try {
  courses = await loadCourses();
  courses.forEach((active) => updateCards(active));
  if (/^#\/(hoc|lam-bai|on-the)/.test(location.hash)) await voiceReady;
  render({ moveFocus: false });
} catch (error) {
  page.replaceChildren(
    h('h1', {}, 'Chưa tải được bài học'),
    h('p', { class: 'lead' }, `${error.message}. Hãy kiểm tra thư mục data rồi tải lại trang.`),
  );
}
