// Bản lưu thứ hai của tiến độ, nằm trong IndexedDB. Trang tự ghi sau mỗi lần lưu,
// và tự lấy lại khi localStorage bị mất hoặc cũ hơn.

const NAME = 'hoc-tieng-trung';
const STORE = 'tien-do';
const SLOT = 'moi-nhat';
const TOO_SLOW_MS = 2000;

let opening = null;

function open() {
  opening ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return opening;
}

/** Trả về bản lưu thứ hai (chuỗi JSON), hoặc null nếu không có hay không đọc được. */
export function readMirror() {
  const reading = (async () => {
    const db = await open();
    return new Promise((resolve, reject) => {
      const request = db.transaction(STORE).objectStore(STORE).get(SLOT);
      request.onsuccess = () => resolve(request.result?.raw ?? null);
      request.onerror = () => reject(request.error);
    });
  })().catch(() => null);
  return Promise.race([reading, new Promise((resolve) => { setTimeout(resolve, TOO_SLOW_MS, null); })]);
}

/** Ghi bản thứ hai. Không ghi đè bản có số lần lưu lớn hơn. Lỗi thì bỏ qua vì đã có localStorage. */
export async function writeMirror(state) {
  const { rev } = state;
  const raw = JSON.stringify(state);
  try {
    const store = (await open()).transaction(STORE, 'readwrite').objectStore(STORE);
    const request = store.get(SLOT);
    request.onsuccess = () => {
      if (!(request.result?.rev > rev)) store.put({ rev, raw }, SLOT);
    };
  } catch { /* trình duyệt chặn IndexedDB */ }
}

/** Safari ở chế độ Riêng tư không cho mở kho file, và xóa mọi thứ khi đóng thẻ. */
export async function looksPrivate() {
  if (!navigator.storage?.getDirectory) return false;
  try {
    await navigator.storage.getDirectory();
    return false;
  } catch {
    return true;
  }
}
