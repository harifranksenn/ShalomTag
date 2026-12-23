import { useState } from 'react';
import {
  CalendarCheck,
  CheckCircle2,
  Dumbbell,
  Lock,
  Play,
  Sparkles,
  Trophy,
} from 'lucide-react';
import type {
  CoupleRoomState,
  Phrase,
  QuizQuestion,
  QuizResult,
  UserSettings,
} from '../../shared/types';
import { PHRASES } from '../data/phrases';
import {
  generateQuizQuestions,
  getDailyStatus,
  MAX_DAILY_QUIZ_QUESTIONS,
  PASS_THRESHOLD_PERCENT,
} from '../engine/learningEngine';
import { PartnerBanner } from '../components/PartnerBanner';
import { PhraseCard } from '../components/PhraseCard';
import { QuizRunner } from '../components/QuizRunner';

interface TodayPageProps {
  room: CoupleRoomState;
  memberId: string;
  today: string;
  isConnected: boolean;
  settings: UserSettings;
  onChangeVoice: (voice: UserSettings['voice']) => void;
  onClaimFirstDay: () => void;
  onCompleteDailyQuiz: (result: QuizResult) => Phrase | null;
  onOpenPartnerTab: () => void;
  onOpenPracticeTab: () => void;
}

export function TodayPage({
  room,
  memberId,
  today,
  isConnected,
  settings,
  onChangeVoice,
  onClaimFirstDay,
  onCompleteDailyQuiz,
  onOpenPartnerTab,
  onOpenPracticeTab,
}: TodayPageProps) {
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestion[] | null>(null);
  const [quizRunId, setQuizRunId] = useState(0);
  const [newlyUnlocked, setNewlyUnlocked] = useState<Phrase | null>(null);

  const status = getDailyStatus(room, memberId, today, PHRASES);
  const member = room.members[memberId];
  const unlockedPhrases = PHRASES.slice(0, status.unlockedCount);

  const startDailyQuiz = () => {
    const questions = generateQuizQuestions(
      unlockedPhrases,
      PHRASES,
      member?.mastery ?? {},
      { maxQuestions: MAX_DAILY_QUIZ_QUESTIONS, filter: 'mixed' }
    );
    setNewlyUnlocked(null);
    setQuizQuestions(questions);
    setQuizRunId((n) => n + 1);
  };

  if (quizQuestions) {
    return (
      <QuizRunner
        key={quizRunId}
        title="Tages-Test"
        subtitle={`Mindestens ${PASS_THRESHOLD_PERCENT}% richtig für den neuen Ausdruck`}
        questions={quizQuestions}
        voice={settings.voice}
        autoPlayAudio={settings.autoPlayAudio}
        showHebrewScript={settings.showHebrewScript}
        requirePassThreshold={true}
        unlockedPhraseAfterPass={newlyUnlocked}
        onComplete={(result) => {
          const unlocked = onCompleteDailyQuiz(result);
          setNewlyUnlocked(unlocked);
        }}
        onCancel={() => {
          setQuizQuestions(null);
          setNewlyUnlocked(null);
        }}
        onRetry={startDailyQuiz}
        onContinueAfterResult={() => {
          setQuizQuestions(null);
          setNewlyUnlocked(null);
        }}
      />
    );
  }

  return (
    <div className="stack-md">
      <PartnerBanner
        roomCode={room.code}
        partner={status.partnerMember}
        today={today}
        isConnected={isConnected}
        onOpenPartnerTab={onOpenPartnerTab}
      />

      {status.stage === 'first_day_welcome' && (
        <div className="card card-hero stack-md" style={{ padding: '24px 20px' }}>
          <div className="row-center" style={{ opacity: 0.9, fontSize: 13, fontWeight: 700 }}>
            <Sparkles size={16} />
            Tag 1 von {PHRASES.length}
          </div>
          <h1 style={{ margin: 0, fontSize: 24, lineHeight: 1.25 }}>
            Bereit für euren ersten hebräischen Ausdruck?
          </h1>
          <p style={{ margin: 0, fontSize: 14, opacity: 0.92, lineHeight: 1.55 }}>
            Heute startet ihr direkt mit dem wichtigsten Ausdruck im Hebräischen.
            Ab morgen schaltet ihr jeden neuen Tages-Ausdruck frei, indem ihr im
            kurzen Multiple-Choice-Test mindestens <strong>80%</strong> erreicht.
          </p>
          <button
            type="button"
            className="btn btn-gold btn-full"
            onClick={onClaimFirstDay}
          >
            <Play size={18} />
            Ersten Ausdruck freischalten
          </button>
        </div>
      )}

      {status.stage === 'quiz_required' && (
        <>
          <div className="card card-hero stack-md" style={{ padding: '22px 20px' }}>
            <div className="row-between">
              <span
                className="badge"
                style={{
                  background: 'rgba(255,255,255,0.16)',
                  color: '#fff',
                }}
              >
                <Lock size={13} />
                Tag {status.unlockedCount + 1} von {PHRASES.length}
              </span>
              <span style={{ fontSize: 12, opacity: 0.85, fontWeight: 600 }}>
                Ziel: ≥ {PASS_THRESHOLD_PERCENT}%
              </span>
            </div>

            <div>
              <h1 style={{ margin: '0 0 6px', fontSize: 22, lineHeight: 1.25 }}>
                Dein neuer Tages-Ausdruck wartet!
              </h1>
              <p style={{ margin: 0, fontSize: 14, opacity: 0.9, lineHeight: 1.5 }}>
                Wiederhole zuerst{' '}
                {status.unlockedCount === 1 ? (
                  <>deinen bisherigen <strong>1 Ausdruck</strong></>
                ) : (
                  <>
                    deine bisherigen <strong>{status.unlockedCount} Ausdrücke</strong>
                  </>
                )}{' '}
                im Multiple-Choice-Test. Ab <strong>80%</strong> bekommst du den
                neuen Ausdruck für heute.
              </p>
            </div>

            {status.partnerUnlockedToday && status.partnerMember && (
              <div
                style={{
                  background: 'rgba(255,255,255,0.14)',
                  borderRadius: 12,
                  padding: '9px 12px',
                  fontSize: 13,
                  fontWeight: 600,
                }}
              >
                {status.partnerMember.name} hat den heutigen Test bereits bestanden!
              </div>
            )}

            <button
              type="button"
              className="btn btn-gold btn-full"
              onClick={startDailyQuiz}
            >
              <Play size={18} />
              Tages-Test starten (
              {Math.min(status.unlockedCount, MAX_DAILY_QUIZ_QUESTIONS)}{' '}
              {status.unlockedCount === 1 ? 'Frage' : 'Fragen'})
            </button>
          </div>

          {status.currentPhrase && (
            <div className="stack-sm">
              <h3 className="section-title" style={{ marginBottom: 0 }}>
                Zuletzt gelernt (zum kurzen Aufwärmen)
              </h3>
              <PhraseCard
                phrase={status.currentPhrase}
                voice={settings.voice}
                showHebrewScript={settings.showHebrewScript}
                onChangeVoice={onChangeVoice}
                badgeLabel={`Zuletzt · Tag ${status.currentPhrase.day}`}
                compact
              />
            </div>
          )}
        </>
      )}

      {status.stage === 'unlocked_today' && status.currentPhrase && (
        <>
          <div className="row-between">
            <div className="row-center">
              <CalendarCheck size={18} color="#059669" />
              <span style={{ fontWeight: 800, fontSize: 15 }}>
                Ausdruck des Tages
              </span>
            </div>
            <span className="badge badge-success">
              {status.unlockedCount} / {PHRASES.length} gelernt
            </span>
          </div>

          {room.syncMode === 'shared_unlock' &&
            status.partnerUnlockedToday &&
            !status.memberTestedToday &&
            status.unlockedCount > 1 && (
              <div
                className="card-soft row-between"
                style={{
                  background: 'var(--primary-soft)',
                  borderColor: '#bfd4f5',
                }}
              >
                <div style={{ fontSize: 13, lineHeight: 1.4 }}>
                  <strong>{status.partnerMember?.name ?? 'Dein Partner'}</strong>{' '}
                  hat den Ausdruck heute schon freigeschaltet. Möchtest du auch
                  noch deinen eigenen Test machen?
                </div>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={startDailyQuiz}
                >
                  Testen
                </button>
              </div>
            )}

          <PhraseCard
            phrase={status.currentPhrase}
            voice={settings.voice}
            showHebrewScript={settings.showHebrewScript}
            onChangeVoice={onChangeVoice}
            badgeLabel={`Heute · Tag ${status.currentPhrase.day}`}
          />

          <div className="card stack-sm">
            <div className="row-center" style={{ color: 'var(--success)', fontWeight: 700, fontSize: 14 }}>
              <CheckCircle2 size={18} />
              Tagesziel für heute erreicht!
            </div>
            <p className="text-sm text-muted" style={{ margin: 0, lineHeight: 1.45 }}>
              Morgen wartet <strong>Tag {status.unlockedCount + 1}</strong> mit
              einem neuen Ausdruck. Höre dir den heutigen Ausdruck gerne noch ein
              paar Mal an oder trainiere frei weiter.
            </p>
            <button
              type="button"
              className="btn btn-secondary btn-full btn-sm"
              style={{ marginTop: 4 }}
              onClick={onOpenPracticeTab}
            >
              <Dumbbell size={16} />
              Gelernte Ausdrücke frei üben
            </button>
          </div>
        </>
      )}

      {status.stage === 'all_completed' && (
        <div className="card card-hero stack-md" style={{ textAlign: 'center' }}>
          <Trophy size={42} color="#FDE68A" style={{ margin: '0 auto' }} />
          <h1 style={{ margin: 0, fontSize: 24 }}>Kol hakawod! Alle 60 Ausdrücke geschafft!</h1>
          <p style={{ margin: 0, fontSize: 14, opacity: 0.92 }}>
            Ihr habt den gesamten 60-Tage-Kurs gemeinsam gemeistert. Nutzt den
            Übungsbereich, um alle Ausdrücke frisch zu halten.
          </p>
          <button
            type="button"
            className="btn btn-gold btn-full"
            onClick={onOpenPracticeTab}
          >
            <Dumbbell size={18} />
            Alle 60 Ausdrücke weiter üben
          </button>
        </div>
      )}
    </div>
  );
}
