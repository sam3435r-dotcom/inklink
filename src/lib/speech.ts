export interface SpeechVoiceOption {
  name: string;
  lang: string;
  voiceURI: string;
}

export function isSpeechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
}

export function listSpeechVoices(): SpeechVoiceOption[] {
  if (!isSpeechSupported()) return [];
  const raw = window.speechSynthesis.getVoices();
  const sorted = [...raw].sort((a, b) => {
    const aEn = a.lang.toLowerCase().startsWith('en') ? 0 : 1;
    const bEn = b.lang.toLowerCase().startsWith('en') ? 0 : 1;
    if (aEn !== bEn) return aEn - bEn;
    return a.name.localeCompare(b.name);
  });
  return sorted.map((v) => ({
    name: v.name,
    lang: v.lang,
    voiceURI: v.voiceURI,
  }));
}

export function stopDraftSpeech(): void {
  if (!isSpeechSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore browser cancel errors
  }
}

export function speakDraftScene(opts: {
  text: string;
  voiceURI?: string;
  rate: number;
  onEnd: () => void;
  onError?: () => void;
}): void {
  if (!isSpeechSupported()) {
    opts.onEnd();
    return;
  }

  stopDraftSpeech();
  const clean = opts.text.trim();
  if (!clean) {
    opts.onEnd();
    return;
  }

  const utterance = new SpeechSynthesisUtterance(clean);
  utterance.rate = Math.max(0.6, Math.min(1.8, opts.rate));
  utterance.pitch = 1;
  utterance.volume = 1;

  if (opts.voiceURI) {
    const match = window.speechSynthesis.getVoices().find((v) => v.voiceURI === opts.voiceURI);
    if (match) utterance.voice = match;
  }

  let settled = false;
  utterance.onend = () => {
    if (settled) return;
    settled = true;
    opts.onEnd();
  };
  utterance.onerror = () => {
    if (settled) return;
    settled = true;
    opts.onError?.();
  };

  window.speechSynthesis.speak(utterance);
}
