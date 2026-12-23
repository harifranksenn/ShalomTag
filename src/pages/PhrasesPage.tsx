import { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Lock, Search, Volume2 } from 'lucide-react';
import type { CoupleRoomState, UserSettings } from '../../shared/types';
import { CHAPTERS, PHRASES } from '../data/phrases';
import { getEffectiveUnlockedCount } from '../engine/learningEngine';
import { audioPlayer } from '../services/audioPlayer';
import { PhraseCard } from '../components/PhraseCard';

interface PhrasesPageProps {
  room: CoupleRoomState;
  memberId: string;
  settings: UserSettings;
  onChangeVoice: (voice: UserSettings['voice']) => void;
}

export function PhrasesPage({
  room,
  memberId,
  settings,
  onChangeVoice,
}: PhrasesPageProps) {
  const [query, setQuery] = useState('');
  const [selectedChapter, setSelectedChapter] = useState<string>('Alle');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const unlockedCount = getEffectiveUnlockedCount(room, memberId);
  const member = room.members[memberId];
  const mastery = member?.mastery ?? {};

  const unlockedPhrases = useMemo(
    () => PHRASES.slice(0, unlockedCount),
    [unlockedCount]
  );

  const filteredUnlocked = useMemo(() => {
    const q = query.trim().toLowerCase();
    return unlockedPhrases.filter((p) => {
      if (selectedChapter !== 'Alle' && p.chapter !== selectedChapter) {
        return false;
      }
      if (!q) return true;
      return (
        p.german.toLowerCase().includes(q) ||
        p.transliteration.toLowerCase().includes(q) ||
        p.phonetic.toLowerCase().includes(q) ||
        p.hebrew.includes(q)
      );
    });
  }, [unlockedPhrases, query, selectedChapter]);

  const upcomingLocked = useMemo(
    () => PHRASES.slice(unlockedCount, unlockedCount + 8),
    [unlockedCount]
  );

  const progressPct = Math.round((unlockedCount / PHRASES.length) * 100);

  return (
    <div className="stack-md">
      <div className="card stack-sm">
        <div className="row-between">
          <div>
            <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>
              Eure Ausdrücke
            </h2>
            <div className="text-xs text-muted">
              {unlockedCount} von {PHRASES.length} freigeschaltet ({progressPct}%)
            </div>
          </div>
          <span className="badge badge-primary">{unlockedCount} gelernt</span>
        </div>

        <div className="quiz-progress-track">
          <div
            className="quiz-progress-fill"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div style={{ position: 'relative', marginTop: 4 }}>
          <Search
            size={16}
            color="#8892a0"
            style={{ position: 'absolute', left: 13, top: 14 }}
          />
          <input
            className="input"
            style={{ paddingLeft: 38 }}
            placeholder="Ausdruck oder Aussprache suchen…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        <div className="chip-scroll">
          {['Alle', ...CHAPTERS].map((chapter) => (
            <button
              key={chapter}
              type="button"
              className={`btn btn-sm ${selectedChapter === chapter ? 'btn-primary' : 'btn-secondary'}`}
              style={{ whiteSpace: 'nowrap', flexShrink: 0 }}
              onClick={() => setSelectedChapter(chapter)}
            >
              {chapter}
            </button>
          ))}
        </div>
      </div>

      {unlockedPhrases.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: 28 }}>
          <p className="text-muted text-sm" style={{ margin: 0 }}>
            Starte auf dem Tab <strong>Heute</strong> deinen ersten Ausdruck!
          </p>
        </div>
      ) : filteredUnlocked.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: 24 }}>
          <p className="text-muted text-sm" style={{ margin: 0 }}>
            Keine gelernten Ausdrücke für diese Suche gefunden.
          </p>
        </div>
      ) : (
        <div className="stack-sm">
          {filteredUnlocked.map((phrase) => {
            const m = mastery[phrase.id];
            const acc =
              m && m.attempts > 0
                ? Math.round((m.correct / m.attempts) * 100)
                : null;
            const isExpanded = expandedId === phrase.id;

            if (isExpanded) {
              return (
                <div key={phrase.id} className="stack-sm">
                  <PhraseCard
                    phrase={phrase}
                    voice={settings.voice}
                    showHebrewScript={settings.showHebrewScript}
                    onChangeVoice={onChangeVoice}
                  />
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setExpandedId(null)}
                  >
                    <ChevronUp size={16} />
                    Weniger anzeigen
                  </button>
                </div>
              );
            }

            return (
              <div
                key={phrase.id}
                className="card"
                style={{ padding: '13px 14px' }}
              >
                <div className="row-between">
                  <button
                    type="button"
                    onClick={() => setExpandedId(phrase.id)}
                    style={{
                      background: 'none',
                      border: 'none',
                      padding: 0,
                      textAlign: 'left',
                      flex: 1,
                      cursor: 'pointer',
                      color: 'inherit',
                    }}
                  >
                    <div className="row-center" style={{ gap: 6, marginBottom: 2 }}>
                      <span className="text-xs text-muted" style={{ fontWeight: 700 }}>
                        Tag {phrase.day}
                      </span>
                      {acc !== null && (
                        <span
                          className={`badge ${acc >= 80 ? 'badge-success' : 'badge-gold'}`}
                          style={{ padding: '1px 7px', fontSize: 11 }}
                        >
                          {acc}% sicher
                        </span>
                      )}
                    </div>
                    <div style={{ fontWeight: 800, fontSize: 16, color: 'var(--primary)' }}>
                      {phrase.transliteration}
                    </div>
                    <div style={{ fontSize: 14, color: 'var(--text)' }}>
                      {phrase.german}
                    </div>
                    {settings.showHebrewScript && (
                      <div className="hebrew-script-sm" lang="he" style={{ marginTop: 2 }}>
                        {phrase.hebrew}
                      </div>
                    )}
                  </button>

                  <div className="row-center">
                    <button
                      type="button"
                      className="btn btn-teal btn-sm"
                      aria-label={`Audio für ${phrase.german}`}
                      onClick={() =>
                        void audioPlayer.play(phrase, { voice: settings.voice })
                      }
                    >
                      <Volume2 size={16} />
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      style={{ padding: 6 }}
                      aria-label="Details öffnen"
                      onClick={() => setExpandedId(phrase.id)}
                    >
                      <ChevronDown size={17} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {upcomingLocked.length > 0 && !query.trim() && (
        <div className="card stack-sm">
          <div className="row-between">
            <h3 className="section-title" style={{ margin: 0 }}>
              Als Nächstes im Kurs
            </h3>
            <span className="text-xs text-muted">
              Noch {PHRASES.length - unlockedCount} Ausdrücke
            </span>
          </div>
          {upcomingLocked.map((phrase) => (
            <div
              key={phrase.id}
              className="card-soft row-between"
              style={{ padding: '10px 12px', opacity: 0.72 }}
            >
              <div>
                <div className="text-xs text-muted" style={{ fontWeight: 700 }}>
                  Tag {phrase.day} · {phrase.chapter}
                </div>
                <div style={{ fontSize: 14, fontWeight: 600 }}>
                  {phrase.german}
                </div>
              </div>
              <Lock size={16} color="#8892a0" />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
