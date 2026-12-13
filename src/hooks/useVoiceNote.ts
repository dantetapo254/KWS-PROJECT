import { useCallback, useEffect, useRef, useState } from 'react';

export interface VoiceNoteDraft {
  url: string;
  durationSec: number;
  mimeType: string;
  language: string;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionConstructor | null {
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function useVoiceNote(onTranscriptUpdate: (text: string) => void) {
  const [isRecording, setIsRecording] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [audioLevels, setAudioLevels] = useState<number[]>([0.15, 0.15, 0.15, 0.15, 0.15]);
  const [language, setLanguage] = useState<'en-KE' | 'sw-KE' | 'en-US'>('en-KE');
  const [draft, setDraft] = useState<VoiceNoteDraft | null>(null);
  const [error, setError] = useState<string | null>(null);

  const speechSupported = Boolean(typeof window !== 'undefined' && getSpeechRecognitionCtor());

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const timerRef = useRef<number | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startTimeRef = useRef<number>(0);
  const finalTranscriptRef = useRef<string>('');
  const isStoppingRef = useRef<boolean>(false);

  const cleanupAudioPipeline = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors if already ended
      }
      recognitionRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setAudioLevels([0.15, 0.15, 0.15, 0.15, 0.15]);
  }, []);

  useEffect(() => {
    return () => {
      cleanupAudioPipeline();
    };
  }, [cleanupAudioPipeline]);

  const discardDraft = useCallback(() => {
    setDraft((prev) => {
      if (prev?.url) URL.revokeObjectURL(prev.url);
      return null;
    });
  }, []);

  const consumeDraft = useCallback(() => {
    const current = draft;
    setDraft(null);
    return current;
  }, [draft]);

  const stopSpeaking = useCallback(() => {
    isStoppingRef.current = true;
    setIsRecording(false);
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    } else {
      cleanupAudioPipeline();
    }
  }, [cleanupAudioPipeline]);

  const startSpeaking = useCallback(async () => {
    setError(null);
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setError('Microphone recording is not supported in this browser environment.');
      return;
    }

    // Revoke previous unsent voice note draft if replacing
    discardDraft();
    finalTranscriptRef.current = '';
    onTranscriptUpdate('');
    isStoppingRef.current = false;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      // AudioContext analyser for live 5-band mic meter
      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new AudioCtx();
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 32;
        source.connect(analyser);
        audioCtxRef.current = ctx;

        const bins = new Uint8Array(analyser.frequencyBinCount);
        const updateMeter = () => {
          analyser.getByteFrequencyData(bins);
          const bands = [1, 2, 4, 6, 8].map((idx) => {
            const val = (bins[idx] || 0) / 255;
            return Math.max(0.15, Math.min(1, val * 1.4));
          });
          setAudioLevels(bands);
          rafRef.current = requestAnimationFrame(updateMeter);
        };
        rafRef.current = requestAnimationFrame(updateMeter);
      } catch {
        // AudioContext optional for visual meter
      }

      // Pick best supported audio mimeType
      const mimeCandidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'];
      const chosenMime =
        typeof MediaRecorder !== 'undefined' && typeof MediaRecorder.isTypeSupported === 'function'
          ? mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || ''
          : '';

      const recorder = chosenMime
        ? new MediaRecorder(stream, { mimeType: chosenMime })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      startTimeRef.current = Date.now();
      setElapsedSec(0);

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          chunksRef.current.push(e.data);
        }
      };

      recorder.onstop = () => {
        const durationSec = Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000));
        const finalMime = recorder.mimeType || chosenMime || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: finalMime });
        if (blob.size > 0) {
          const url = URL.createObjectURL(blob);
          setDraft({
            url,
            durationSec,
            mimeType: finalMime,
            language,
          });
        }
        cleanupAudioPipeline();
      };

      mediaRecorderRef.current = recorder;
      recorder.start(250);
      setIsRecording(true);

      timerRef.current = window.setInterval(() => {
        setElapsedSec(Math.floor((Date.now() - startTimeRef.current) / 1000));
      }, 250);

      // Browser-native Web Speech API live transcription
      const SpeechCtor = getSpeechRecognitionCtor();
      if (SpeechCtor) {
        const recognition = new SpeechCtor();
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.lang = language;

        recognition.onresult = (event) => {
          let interim = '';
          for (let i = event.resultIndex; i < event.results.length; i++) {
            const res = event.results[i];
            const txt = res[0]?.transcript || '';
            if (res.isFinal) {
              finalTranscriptRef.current = `${finalTranscriptRef.current} ${txt}`.trim();
            } else {
              interim += txt;
            }
          }
          const combined = `${finalTranscriptRef.current} ${interim}`.trim();
          onTranscriptUpdate(combined);
        };

        recognition.onerror = (ev) => {
          if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
            setError('Speech recognition permission blocked; recording voice note audio.');
          }
        };

        recognition.onend = () => {
          // Keep speech recognition alive while MediaRecorder is still recording
          if (!isStoppingRef.current && mediaRecorderRef.current?.state === 'recording') {
            try {
              recognition.start();
            } catch {
              // Ignore restart race
            }
          }
        };

        recognitionRef.current = recognition;
        try {
          recognition.start();
        } catch {
          // Ignore start errors
        }
      }
    } catch (err) {
      cleanupAudioPipeline();
      setIsRecording(false);
      const message =
        err instanceof Error && err.name === 'NotAllowedError'
          ? 'Microphone access was denied. Allow microphone permission to speak and send a voice note.'
          : 'Unable to access microphone. Check your audio input device and try again.';
      setError(message);
    }
  }, [cleanupAudioPipeline, discardDraft, language, onTranscriptUpdate]);

  return {
    isRecording,
    elapsedSec,
    audioLevels,
    language,
    setLanguage,
    draft,
    error,
    speechSupported,
    startSpeaking,
    stopSpeaking,
    discardDraft,
    consumeDraft,
  };
}
