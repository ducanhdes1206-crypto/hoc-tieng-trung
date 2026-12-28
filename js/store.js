// Lưu tiến độ và cài đặt. `storage` được truyền vào để kiểm thử được.

export const DATA_VERSION = 1;
export const KEY = 'hoc-tieng-trung';

export function emptyState() {
  return {
    version: DATA_VERSION,
    rev: 0, // số lần đã lưu, để biết bản nào mới hơn
    settings: { fontSize: 'medium', showPinyin: true, course: null, studyDays: null, voice: null },
    progress: {}, // { "hsk1.json": { "lesson-1": { result: "passed" } } }
    dates: {}, // các ngày đã dời: { "hsk1.json": { "lesson-2": "2027-01-01" } }
    sessions: {}, // buổi đang học dở: { "hsk1.json": buổi học }
    history: {}, // các buổi đã xong: { "hsk1.json": [kết quả] }
    exam: {}, // bài kiểm tra đang làm dở: { "hsk1.json": bài làm }
    exams: {}, // các lần kiểm tra đã nộp: { "hsk1.json": [kết quả] }
    cards: {}, // thẻ ôn: { "hsk1.json": { "你好": { level, due, wrong, last } } }
  };
}

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/** Kiểm tra dữ liệu đọc được rồi điền phần còn thiếu. Dữ liệu sai cấu trúc thì báo lỗi. */
function readState(saved) {
  if (!isObject(saved) || saved.version !== DATA_VERSION || !isObject(saved.progress)) {
    throw new Error('Dữ liệu không đúng phiên bản');
  }
  const base = emptyState();
  const state = { ...base, ...saved, settings: { ...base.settings, ...saved.settings } };
  for (const name of ['progress', 'dates', 'sessions', 'exam', 'cards', 'history', 'exams']) {
    const isValid = name === 'history' || name === 'exams' ? Array.isArray : isObject;
    if (!isObject(state[name]) || !Object.values(state[name]).every(isValid)) throw new Error(`Phần ${name} bị hỏng`);
  }
  return state;
}

/** Nội dung file sao lưu. `today` là ngày theo giờ của máy. */
export function makeBackup(state, today) {
  return JSON.stringify({ app: KEY, savedAt: today, state }, null, 1);
}

/** Đọc file sao lưu, trả về { savedAt, state }. File không dùng được thì báo lỗi bằng câu dễ hiểu. */
export function readBackup(text) {
  let file;
  try {
    file = JSON.parse(text);
  } catch {
    file = null;
  }
  if (!isObject(file) || file.app !== KEY || !/^\d{4}-\d{2}-\d{2}$/.test(file.savedAt)) {
    throw new Error('Đây không phải file sao lưu của trang này. Tiến độ hiện tại vẫn giữ nguyên.');
  }
  try {
    return { savedAt: file.savedAt, state: readState(file.state) };
  } catch {
    throw new Error('File sao lưu bị hỏng hoặc thuộc phiên bản khác. Tiến độ hiện tại vẫn giữ nguyên.');
  }
}

/** Trả về { state, problem }. problem: null | "unavailable" | "unreadable". */
export function loadState(storage) {
  let raw;
  try {
    raw = storage.getItem(KEY);
  } catch {
    return { state: emptyState(), problem: 'unavailable' };
  }
  if (raw === null) return { state: emptyState(), problem: null };
  try {
    return { state: readState(JSON.parse(raw)), problem: null };
  } catch {
    // Giữ lại bản cũ để không mất hẳn tiến độ khi ghi đè.
    try {
      storage.setItem(`${KEY}-ban-cu`, raw);
    } catch { /* không lưu được thì saveState sẽ báo */ }
    return { state: emptyState(), problem: 'unreadable' };
  }
}

/**
 * Chọn giữa bản chính `loaded` (từ loadState) và bản thứ hai `copy` (chuỗi JSON hoặc null).
 * Dùng bản thứ hai khi nó mới hơn, hoặc khi bản chính không đọc được. Trả về { state, problem }.
 */
export function newest(loaded, copy) {
  if (!copy) return loaded;
  try {
    const state = readState(JSON.parse(copy));
    return loaded.problem === 'unreadable' || state.rev > loaded.state.rev ? { state, problem: null } : loaded;
  } catch {
    return loaded;
  }
}

/** Trả về true nếu lưu được. */
export function saveState(storage, state) {
  try {
    storage.setItem(KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

/**
 * Lưu mà không ghi đè tiến độ mới hơn. Điện thoại có thể đánh thức một trang cũ đã ngủ lâu;
 * nếu trong lúc đó nơi khác đã lưu thì trang cũ phải tải lại, không được lưu bản của nó.
 */
export function createSaver(storage) {
  const read = () => {
    try { return storage.getItem(KEY); } catch { return null; }
  };
  let known = read();
  const isStale = () => {
    const current = read();
    return current !== null && current !== known;
  };
  return {
    isStale,
    /** Trả về "saved" | "blocked" | "stale". */
    save(state) {
      if (isStale()) return 'stale';
      state.rev += 1;
      if (!saveState(storage, state)) return 'blocked';
      known = read();
      return 'saved';
    },
  };
}
