// Cài lên màn hình chính và dùng khi không có mạng.

/** Trang đang mở từ biểu tượng trên màn hình chính, không phải trong trình duyệt. */
export function isInstalled() {
  return window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
}

/** Trả về true khi trang đã được lưu trong máy và mở được lúc mất mạng. */
export async function setupOffline() {
  if (!('serviceWorker' in navigator)) return false;
  try {
    await navigator.serviceWorker.register('sw.js');
    const { active } = await navigator.serviceWorker.ready;
    active.postMessage('save-fonts');
    return true;
  } catch {
    return false;
  }
}
