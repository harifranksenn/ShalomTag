import { useEffect, useState } from 'react';
import { Eye, EyeOff, Turtle, Volume2 } from 'lucide-react';
import type { Phrase, VoiceGender } from '../../shared/types';
import { audioPlayer } from '../services/audioPlayer';

interface PhraseCardProps {
  phrase: Phrase;
  voice: VoiceGender;
  showHebrewScript: boolean;
  onChangeVoice?: (voice: VoiceGender) => void;
  badgeLabel?: string;
  compact?: boolean;
}

export function PhraseCard({
  phrase,
  voice,
  showHebrewScript,
  onChangeVoice,
  badgeLabel,
  compact = false,
}: PhraseCardProps) {
  const [playingKey, setPlayingKey] = useState<string | null>(null);
  const [revealHebrew, setRevealHebrew] = useState(showHebrewScript);

  useEffect(() => {
    setRevealHebrew(showHebrewScript);
  }, [showHebrewScript]);

  useEffect(() => audioPlayer.subscribe(setPlayingKey), []);

  const isPlayingNormal = playingKey === `${phrase.id}:normal`;
  const isPlayingSlow = playingKey === `${phrase.id}:slow`;

  const handlePlay = (slow: boolean) => {
    void audioPlayer.play(phrase, { voice, slow });
  };

  return (
    <div className="card">
      <div className="phrase-meta">
        <span className="badge badge-primary">
          {badgeLabel || `Tag ${phrase.day}`}
        </span>
        <span className="badge badge-teal">{phrase.chapter}</span>
      </div>

      <p className="phrase-german">{phrase.german}</p>
      <h2
        className="phrase-translit"
        style={compact ? { fontSize: 22 } : undefined}
      >
        {phrase.transliteration}
      </h2>
      <p className="phrase-phonetic">Aussprache: {phrase.phonetic}</p>

      <div className="audio-controls">
        <button
          type="button"
          className={`btn btn-teal audio-btn-main ${isPlayingNormal ? 'audio-playing' : ''}`}
          onClick={() => handlePlay(false)}
          aria-label={`Audio für ${phrase.german} abspielen`}
        >
          <Volume2 size={19} />
          {isPlayingNormal ? 'Spielt ab…' : 'Anhören'}
        </button>

        <button
          type="button"
          className={`btn btn-secondary btn-sm ${isPlayingSlow ? 'audio-playing' : ''}`}
          onClick={() => handlePlay(true)}
          aria-label="Langsam anhören"
        >
          <Turtle size={17} />
          Langsam
        </button>

        {onChangeVoice && (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => onChangeVoice(voice === 'female' ? 'male' : 'female')}
            title="Stimme wechseln"
          >
            {voice === 'female' ? '♀ Hila' : '♂ Avri'}
          </button>
        )}
      </div>

      <div className="hebrew-box">
        <div>
          <div className="hebrew-label">Hebräische Schrift (optional)</div>
          {revealHebrew ? (
            <div className="hebrew-script" lang="he">
              {phrase.hebrew}
            </div>
          ) : (
            <div className="text-xs text-muted" style={{ marginTop: 4 }}>
              Ausgeblendet – zum Ansehen tippen
            </div>
          )}
        </div>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => setRevealHebrew((v) => !v)}
          aria-label={
            revealHebrew
              ? 'Hebräische Schrift ausblenden'
              : 'Hebräische Schrift einblenden'
          }
        >
          {revealHebrew ? <EyeOff size={17} /> : <Eye size={17} />}
        </button>
      </div>

      {!compact && phrase.tip && (
        <div className="tip-box">
          <strong>Tipp:</strong> {phrase.tip}
        </div>
      )}
    </div>
  );
}
