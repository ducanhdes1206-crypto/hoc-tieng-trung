// Phát âm bằng giọng đọc có sẵn trong máy.

const synth = globalThis.speechSynthesis;
const RATE = 0.8;

// Giọng máy kiểu cũ của Apple, nghe méo tiếng. Trong danh sách chúng có thể đứng trước giọng thường.
const ROBOTIC = /eloquence|\b(eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley)\b/i;

function quality({ name = '', voiceURI = '' }) {
  const text = `${name} ${voiceURI}`;
  if (ROBOTIC.test(text)) return 0;
  if (/premium|natural|siri/i.test(text)) return 3;
  if (/enhanced|google/i.test(text)) return 2;
  return 1;
}

/** Các giọng phổ thông Trung Quốc đại lục, giọng tự nhiên nhất đứng đầu. Bỏ giọng địa phương như zh-CN-liaoning. */
export function mainlandVoices(voices) {
  return voices.filter((v) => /^(zh|cmn)([-_]hans)?[-_]cn$/i.test(v.lang)).sort((a, b) => quality(b) - quality(a));
}

/** Giọng người học đã chọn, hoặc giọng tốt nhất có trong máy. */
export function pickVoice(voices, chosen = null) {
  const usable = mainlandVoices(voices);
  return usable.find((v) => chosen && v.voiceURI === chosen) ?? usable[0] ?? null;
}

let voice = null;
let chosenVoice = null;
let speaking = null; // giữ lại để trình duyệt không dọn mất giữa chừng

function refresh() {
  voice = synth ? pickVoice(synth.getVoices(), chosenVoice) : null;
  return voice;
}

/** Danh sách giọng thường tới muộn một chút, nên chờ tối đa 2 giây. */
export const voiceReady = new Promise((resolve) => {
  if (!synth) {
    resolve();
    return;
  }
  // Giọng tốt có thể tới sau giọng thường, nên lần nào danh sách đổi cũng chọn lại.
  synth.addEventListener?.('voiceschanged', () => { if (refresh()) resolve(); });
  if (refresh()) resolve();
  else setTimeout(resolve, 2000);
});

export const canHear = () => voice !== null;
export const currentVoice = () => voice;
export const availableVoices = () => (synth ? mainlandVoices(synth.getVoices()) : []);

export function chooseVoice(voiceURI) {
  chosenVoice = voiceURI;
  refresh();
}

export function speak(text) {
  if (!voice) return;
  // Chỉ ngắt khi đang đọc: ngắt lúc im lặng có thể làm mất âm đầu của từ.
  if (synth.speaking || synth.pending) synth.cancel();
  speaking = new SpeechSynthesisUtterance(text);
  speaking.voice = voice;
  speaking.lang = 'zh-CN';
  speaking.rate = RATE;
  synth.speak(speaking);
}

export function stopSpeaking() {
  if (speaking) synth.cancel();
}
