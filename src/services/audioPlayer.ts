import type { Phrase, VoiceGender } from '../../shared/types';
import { getAudioUrl } from '../data/phrases';

type PlaybackListener = (playingKey: string | null) => void;

class HebrewAudioPlayer {
  private currentAudio: HTMLAudioElement | null = null;
  private playingKey: string | null = null;
  private listeners = new Set<PlaybackListener>();

  subscribe(listener: PlaybackListener): () => void {
    this.listeners.add(listener);
    listener(this.playingKey);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(key: string | null) {
    this.playingKey = key;
    for (const listener of this.listeners) {
      listener(key);
    }
  }

  stop() {
    if (this.currentAudio) {
      this.currentAudio.pause();
      this.currentAudio.currentTime = 0;
      this.currentAudio = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    this.notify(null);
  }

  async play(
    phrase: Phrase,
    options: { voice?: VoiceGender; slow?: boolean } = {}
  ): Promise<void> {
    const voice = options.voice ?? 'female';
    const slow = options.slow ?? false;
    const key = `${phrase.id}:${slow ? 'slow' : 'normal'}`;

    this.stop();
    this.notify(key);

    const url = getAudioUrl(phrase.id, voice);

    try {
      const audio = new Audio(url);
      audio.playbackRate = slow ? 0.72 : 1.0;
      audio.preload = 'auto';
      this.currentAudio = audio;

      await new Promise<void>((resolve, reject) => {
        audio.onended = () => {
          if (this.currentAudio === audio) {
            this.currentAudio = null;
            this.notify(null);
          }
          resolve();
        };
        audio.onerror = () => {
          reject(new Error('Audio file failed to load'));
        };
        const playPromise = audio.play();
        if (playPromise) {
          playPromise.catch(reject);
        }
      });
    } catch {
      // Fallback to Web Speech API (he-IL) if MP3 playback fails or is blocked
      this.currentAudio = null;
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          const utterance = new SpeechSynthesisUtterance(phrase.ttsHebrew);
          utterance.lang = 'he-IL';
          utterance.rate = slow ? 0.65 : 0.92;
          utterance.onend = () => this.notify(null);
          utterance.onerror = () => this.notify(null);
          window.speechSynthesis.speak(utterance);
          return;
        } catch {
          // ignore fallback failure
        }
      }
      this.notify(null);
    }
  }
}

export const audioPlayer = new HebrewAudioPlayer();
