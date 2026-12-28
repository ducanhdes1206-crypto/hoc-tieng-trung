import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pickVoice } from '../js/speech.js';
import { KEY, createSaver, emptyState, loadState, newest } from '../js/store.js';

function memoryStorage() {
  const data = {};
  return { data, getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = v; } };
}
const learned = (n) => ({
  ...emptyState(),
  progress: { 'hsk1.json': Object.fromEntries(Array.from({ length: n }, (_, i) => [`lesson-${i + 1}`, { result: 'passed' }])) },
});

test('trang cũ thức dậy không ghi đè tiến độ mới hơn', () => {
  const storage = memoryStorage();
  const oldPage = createSaver(storage);
  assert.equal(oldPage.save(emptyState()), 'saved');
  const newPage = createSaver(storage);
  assert.equal(newPage.save(learned(1)), 'saved');
  assert.equal(newPage.save(learned(2)), 'saved');
  assert.equal(oldPage.isStale(), true);
  assert.equal(oldPage.save(emptyState()), 'stale');
  assert.deepEqual(loadState(storage).state.progress, learned(2).progress);
  assert.equal(newPage.isStale(), false);
});

test('kho lưu bị xóa trong lúc đang mở thì trang ghi lại tiến độ đang có', () => {
  const storage = memoryStorage();
  const page = createSaver(storage);
  page.save(learned(2));
  delete storage.data[KEY];
  assert.equal(page.save(learned(2)), 'saved');
  assert.deepEqual(loadState(storage).state.progress, learned(2).progress);
});

test('bản chính mất, cũ hơn hoặc hỏng thì lấy lại từ bản thứ hai', () => {
  const copy = JSON.stringify({ ...learned(2), rev: 9 });
  const lost = loadState(memoryStorage());
  const older = { state: { ...learned(1), rev: 5 }, problem: null };
  const broken = { state: emptyState(), problem: 'unreadable' };
  for (const loaded of [lost, older, broken]) {
    const { state, problem } = newest(loaded, copy);
    assert.equal(problem, null);
    assert.deepEqual(state.progress, learned(2).progress);
  }
});

test('bản chính mới hơn, hoặc bản thứ hai không dùng được, thì giữ bản chính', () => {
  const loaded = { state: { ...learned(2), rev: 9 }, problem: null };
  for (const copy of [null, '{hỏng', JSON.stringify({ ...learned(1), rev: 8 }), JSON.stringify({ ...learned(1), rev: 9 })]) {
    assert.equal(newest(loaded, copy), loaded);
  }
});

test('trình duyệt chặn lưu thì báo blocked', () => {
  const blocked = { getItem() { throw new Error('chặn'); }, setItem() { throw new Error('chặn'); } };
  assert.equal(createSaver(blocked).save(emptyState()), 'blocked');
});

const v = (name, voiceURI = name, lang = 'zh-CN') => ({ name, voiceURI, lang });

test('chọn giọng tự nhiên thay vì giọng đứng đầu danh sách', () => {
  const eddy = v('Eddy (Chinese (China mainland))', 'com.apple.eloquence.zh-CN.Eddy');
  const tingting = v('Tingting', 'com.apple.voice.compact.zh-CN.Tingting');
  const better = v('Tingting', 'com.apple.voice.enhanced.zh-CN.Tingting');
  const huihui = v('Microsoft Huihui - Chinese (Simplified, PRC)');
  const natural = v('Microsoft Xiaoxiao Online (Natural) - Chinese (Mainland)');
  assert.equal(pickVoice([eddy, tingting]), tingting);
  assert.equal(pickVoice([eddy, tingting, better]), better);
  assert.equal(pickVoice([huihui, natural]), natural);
  assert.equal(pickVoice([eddy]), eddy);
});

test('dùng giọng người học chọn; giọng đó không còn thì lấy giọng tốt nhất', () => {
  const voices = [v('Tingting'), v('Google 普通话')];
  assert.equal(pickVoice(voices, 'Tingting').name, 'Tingting');
  assert.equal(pickVoice(voices, 'không có').name, 'Google 普通话');
});

test('không dùng giọng địa phương', () => {
  assert.equal(pickVoice([v('Xiaobei', 'a', 'zh-CN-liaoning'), v('Xiaoni', 'b', 'zh-CN-shaanxi')]), null);
});
