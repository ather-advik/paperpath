import { useCallback, useEffect, useRef, useState } from 'react';

export type NarrationItem = { id: string; text: string };
type Phase = 'idle' | 'playing' | 'paused';

function localEnglish(voice: SpeechSynthesisVoice) {
  return voice.localService && /^en(?:[-_]|$)/i.test(voice.lang);
}

export function useNarration(items: NarrationItem[], onSource: (id: string | null) => void, onPreview: (id: string) => void) {
  const synthesis = typeof window === 'undefined' ? undefined : window.speechSynthesis;
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [voiceURI, setVoiceURI] = useState('');
  const [rate, setRate] = useState(1);
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>('idle');
  const [error, setError] = useState('');
  const generation = useRef(0);
  const utterance = useRef<SpeechSynthesisUtterance | null>(null);
  const activeVoice = useRef<string | null>(null);
  const voice = voices.find(candidate => candidate.voiceURI === voiceURI) ?? voices[0];

  const stop = useCallback(() => {
    generation.current += 1;
    if (utterance.current) synthesis?.cancel();
    utterance.current = null;
    activeVoice.current = null;
    onSource(null);
    setPhase('idle');
  }, [synthesis, onSource]);

  useEffect(() => {
    if (!synthesis) return;
    const refresh = () => {
      const available = synthesis.getVoices().filter(localEnglish);
      setVoices(available);
      if (activeVoice.current && !available.some(candidate => candidate.voiceURI === activeVoice.current)) {
        stop();
        setError('The selected local English voice is no longer available.');
      }
    };
    refresh();
    synthesis.addEventListener('voiceschanged', refresh);
    return () => {
      synthesis.removeEventListener('voiceschanged', refresh);
      generation.current += 1;
      if (utterance.current) synthesis.cancel();
      utterance.current = null;
      activeVoice.current = null;
    };
  }, [synthesis, stop]);

  useEffect(() => {
    stop();
    setIndex(0);
    setError('');
  }, [items, stop]);

  function play(at = Math.min(index, items.length - 1), through = items.length - 1) {
    if (!synthesis || !voice || !items[at]) return;
    stop();
    setError('');
    const token = generation.current;
    const engine = synthesis;
    const requestedVoice = voice.voiceURI;
    function speak(position: number) {
      if (token !== generation.current) return;
      const item = items[position];
      const currentVoice = engine.getVoices().find(candidate => candidate.voiceURI === requestedVoice && localEnglish(candidate));
      if (!item || !currentVoice) {
        stop();
        if (!currentVoice) setError('The selected local English voice is no longer available.');
        return;
      }
      setIndex(position);
      onSource(item.id);
      try {
        const speech = new SpeechSynthesisUtterance(item.text);
        speech.voice = currentVoice;
        speech.lang = currentVoice.lang;
        speech.rate = rate;
        speech.onend = () => {
          if (token !== generation.current) return;
          utterance.current = null;
          if (position < through && position + 1 < items.length) speak(position + 1);
          else stop();
        };
        speech.onerror = () => {
          if (token !== generation.current) return;
          utterance.current = null;
          stop();
          setError('The local speech engine could not read this text.');
        };
        utterance.current = speech;
        activeVoice.current = requestedVoice;
        setPhase('playing');
        engine.resume();
        engine.speak(speech);
      } catch {
        stop();
        setError('The local speech engine could not start.');
      }
    }
    speak(at);
  }

  function move(delta: number) {
    const position = Math.max(0, Math.min(items.length - 1, index + delta));
    if (!items[position]) return;
    if (phase === 'idle') {
      setIndex(position);
      onPreview(items[position].id);
    } else {
      play(position);
    }
  }

  return {
    voices, voice, setVoiceURI, rate, setRate, index, phase, error, play, move, stop,
    pause() { if (utterance.current) { synthesis?.pause(); setPhase('paused'); } },
    resume() { if (utterance.current) { synthesis?.resume(); setPhase('playing'); } },
  };
}

