import { useState } from 'react';
import { Dumbbell, Headphones, Languages, Shuffle } from 'lucide-react';
import type {
  CoupleRoomState,
  QuizQuestion,
  QuizResult,
  UserSettings,
} from '../../shared/types';
import { PHRASES } from '../data/phrases';
import {
  generateQuizQuestions,
  getEffectiveUnlockedCount,
  type PracticeFilter,
} from '../engine/learningEngine';
import { QuizRunner } from '../components/QuizRunner';

interface PracticePageProps {
  room: CoupleRoomState;
  memberId: string;
  settings: UserSettings;
  onCompletePractice: (result: QuizResult) => void;
}

export function PracticePage({
  room,
  memberId,
  settings,
  onCompletePractice,
}: PracticePageProps) {
  const [filter, setFilter] = useState<PracticeFilter>('mixed');
  const [questions, setQuestions] = useState<QuizQuestion[] | null>(null);
  const [runId, setRunId] = useState(0);

  const unlockedCount = getEffectiveUnlockedCount(room, memberId);
  const member = room.members[memberId];
  const unlockedPhrases = PHRASES.slice(0, unlockedCount);

  const startPractice = (selectedFilter = filter) => {
    if (unlockedPhrases.length === 0) return;
    const generated = generateQuizQuestions(
      unlockedPhrases,
      PHRASES,
      member?.mastery ?? {},
      {
        maxQuestions: Math.min(10, unlockedPhrases.length),
        filter: selectedFilter,
      }
    );
    setQuestions(generated);
    setRunId((n) => n + 1);
  };

  if (questions) {
    return (
      <QuizRunner
        key={runId}
        title="Freies Training"
        subtitle="Festige deine gelernten Ausdrücke"
        questions={questions}
        voice={settings.voice}
        autoPlayAudio={settings.autoPlayAudio}
        showHebrewScript={settings.showHebrewScript}
        requirePassThreshold={false}
        onComplete={onCompletePractice}
        onCancel={() => setQuestions(null)}
        onContinueAfterResult={() => setQuestions(null)}
      />
    );
  }

  return (
    <div className="stack-md">
      <div className="card stack-sm">
        <div className="row-center" style={{ color: 'var(--primary)' }}>
          <Dumbbell size={20} />
          <h2 style={{ margin: 0, fontSize: 19, fontWeight: 800 }}>
            Zwischendurch üben
          </h2>
        </div>
        <p className="text-sm text-muted" style={{ margin: 0, lineHeight: 1.5 }}>
          Hier kannst du deine bereits freigeschalteten Ausdrücke jederzeit extra
          trainieren – ideal zur Vorbereitung auf den morgigen 80%-Test!
        </p>
      </div>

      {unlockedPhrases.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: 26 }}>
          <p className="text-muted text-sm" style={{ margin: 0 }}>
            Schalte zuerst auf dem Tab <strong>Heute</strong> deinen 1. Ausdruck
            frei, dann kannst du hier üben.
          </p>
        </div>
      ) : (
        <div className="card stack-md">
          <div>
            <span className="label">Übungsmodus wählen</span>
            <div className="stack-sm">
              {[
                {
                  id: 'mixed' as PracticeFilter,
                  title: 'Gemischt (Empfohlen)',
                  desc: 'Hörverständnis, Deutsch → Hebräisch und Hebräisch → Deutsch',
                  icon: Shuffle,
                },
                {
                  id: 'audio_only' as PracticeFilter,
                  title: 'Reines Hör-Training',
                  desc: 'Hebräisches Audio anhören und deutsche Bedeutung wählen',
                  icon: Headphones,
                },
                {
                  id: 'de_to_he' as PracticeFilter,
                  title: 'Deutsch → Hebräisch',
                  desc: 'Die passende hebräische Aussprache aktiv erinnern',
                  icon: Languages,
                },
              ].map((opt) => {
                const Icon = opt.icon;
                const active = filter === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    className="quiz-option"
                    style={{
                      borderColor: active ? 'var(--primary)' : undefined,
                      background: active ? 'var(--primary-soft)' : undefined,
                    }}
                    onClick={() => setFilter(opt.id)}
                  >
                    <div className="row-center" style={{ alignItems: 'flex-start' }}>
                      <Icon size={20} color="#1B3B6F" style={{ marginTop: 2, flexShrink: 0 }} />
                      <div>
                        <div style={{ fontWeight: 700, fontSize: 15 }}>
                          {opt.title}
                        </div>
                        <div className="text-xs text-muted">{opt.desc}</div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            className="btn btn-primary btn-full"
            onClick={() => startPractice(filter)}
          >
            Übung starten ({Math.min(10, unlockedPhrases.length)}{' '}
            {unlockedPhrases.length === 1 ? 'Frage' : 'Fragen'})
          </button>
        </div>
      )}
    </div>
  );
}
