// Phát âm bằng giọng đọc có sẵn trong máy.

const synth = globalThis.speechSynthesis;
const RATE = 0.8;

export function pickVoice(voices) {
  return voices.find((v) => /^(zh|cmn)([-_]hans)?[-_]cn/i.test(v.lang)) ?? null;
}

let voice = null;
let speaking = null; // giữ lại để trình duyệt không dọn mất giữa chừng

function refresh() {
  voice = synth ? pickVoice(synth.getVoices()) : null;
  return voice;
}

/** Danh sách giọng thường tới muộn một chút, nên chờ tối đa 2 giây. */
export const voiceReady = new Promise((resolve) => {
  if (!synth || refresh()) {
    resolve();
    return;
  }
  const timer = setTimeout(resolve, 2000);
  synth.addEventListener?.('voiceschanged', () => {
    if (refresh()) {
      clearTimeout(timer);
      resolve();
    }
  });
});

export const canHear = () => voice !== null;

export function speak(text) {
  if (!voice) return;
  synth.cancel();
  speaking = new SpeechSynthesisUtterance(text);
  speaking.voice = voice;
  speaking.lang = 'zh-CN';
  speaking.rate = RATE;
  synth.speak(speaking);
}

export function stopSpeaking() {
  if (speaking) synth.cancel();
}
