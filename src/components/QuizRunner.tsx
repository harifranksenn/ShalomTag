import { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  RotateCcw,
  Sparkles,
  Turtle,
  Volume2,
  XCircle,
} from 'lucide-react';
import type {
  Phrase,
  QuizAnswerRecord,
  QuizQuestion,
  QuizResult,
  VoiceGender,
} from '../../shared/types';
import { getPhraseById } from '../data/phrases';
import { evaluateQuiz, PASS_THRESHOLD_PERCENT } from '../engine/learningEngine';
import { audioPlayer } from '../services/audioPlayer';

interface QuizRunnerProps {
  title: string;
  subtitle?: string;
  questions: QuizQuestion[];
  voice: VoiceGender;
  autoPlayAudio: boolean;
  showHebrewScript: boolean;
  requirePassThreshold: boolean;
  onComplete: (result: QuizResult) => void;
  onCancel?: () => void;
  onRetry?: () => void;
  unlockedPhraseAfterPass?: Phrase | null;
  onContinueAfterResult?: () => void;
}

export function QuizRunner({
  title,
  subtitle,
  questions,
  voice,
  autoPlayAudio,
  showHebrewScript,
  requirePassThreshold,
  onComplete,
  onCancel,
  onRetry,
  unlockedPhraseAfterPass,
  onContinueAfterResult,
}: QuizRunnerProps) {
  const [index, setIndex] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [answers, setAnswers] = useState<QuizAnswerRecord[]>([]);
  const [result, setResult] = useState<QuizResult | null>(null);
  const [showAudioHint, setShowAudioHint] = useState(false);
  const [playingKey, setPlayingKey] = useState<string | null>(null);

  useEffect(() => audioPlayer.subscribe(setPlayingKey), []);

  const currentQuestion = questions[index];
  const currentPhrase = currentQuestion
    ? getPhraseById(currentQuestion.phraseId)
    : undefined;

  // Auto-play audio for audio questions
  useEffect(() => {
    if (!result && currentQuestion?.showAudioPrompt && currentPhrase && autoPlayAudio) {
      const timer = setTimeout(() => {
        void audioPlayer.play(currentPhrase, { voice, slow: false });
      }, 180);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [index, result, currentQuestion?.id, currentPhrase, autoPlayAudio, voice]);

  if (result) {
    const missedPhraseIds = Array.from(
      new Set(
        result.answers.filter((a) => !a.isCorrect).map((a) => a.phraseId)
      )
    );
    const passed = !requirePassThreshold || result.passed;

    return (
      <div className="stack-md">
        <div className="card" style={{ textAlign: 'center' }}>
          <div className={`score-ring ${passed ? 'pass' : 'fail'}`}>
            {result.percent}%
          </div>

          <h2 style={{ margin: '0 0 6px', fontSize: 22 }}>
            {passed
              ? requirePassThreshold
                ? 'Test bestanden!'
                : 'Super geübt!'
              : 'Fast geschafft!'}
          </h2>
          <p className="text-muted text-sm" style={{ margin: '0 0 14px' }}>
            Du hast <strong>{result.correct}</strong> von{' '}
            <strong>{result.total}</strong> Ausdrücken richtig beantwortet
            {requirePassThreshold
              ? ` (Ziel: mind. ${PASS_THRESHOLD_PERCENT}%).`
              : '.'}
          </p>

          {requirePassThreshold && passed && unlockedPhraseAfterPass && (
            <div
              className="card-soft"
              style={{
                background: 'var(--success-soft)',
                borderColor: '#a7f3d0',
                marginBottom: 14,
                textAlign: 'left',
              }}
            >
              <div className="row-center" style={{ color: 'var(--success)', fontWeight: 800, fontSize: 13 }}>
                <Sparkles size={16} />
                Neuer Ausdruck freigeschaltet!
              </div>
              <div style={{ fontSize: 18, fontWeight: 800, marginTop: 4, color: 'var(--primary)' }}>
                {unlockedPhraseAfterPass.german} → {unlockedPhraseAfterPass.transliteration}
              </div>
            </div>
          )}

          {requirePassThreshold && !passed && (
            <div
              className="tip-box"
              style={{ marginBottom: 14, textAlign: 'left' }}
            >
              Für den neuen Ausdruck des Tages brauchst du mindestens{' '}
              <strong>{PASS_THRESHOLD_PERCENT}%</strong> richtige Antworten.
              Höre dir die schwierigen Ausdrücke unten kurz an und versuche es
              direkt noch einmal!
            </div>
          )}

          <div className="stack-sm">
            {requirePassThreshold && !passed && onRetry && (
              <button
                type="button"
                className="btn btn-primary btn-full"
                onClick={onRetry}
              >
                <RotateCcw size={18} />
                Test nochmal versuchen
              </button>
            )}

            {onContinueAfterResult && (
              <button
                type="button"
                className={`btn ${passed ? 'btn-primary' : 'btn-secondary'} btn-full`}
                onClick={onContinueAfterResult}
              >
                {requirePassThreshold && passed && unlockedPhraseAfterPass
                  ? 'Neuen Ausdruck ansehen'
                  : 'Weiter'}
                <ArrowRight size={18} />
              </button>
            )}
          </div>
        </div>

        {missedPhraseIds.length > 0 && (
          <div className="card">
            <h3 className="section-title">Kurz wiederholen</h3>
            <div className="stack-sm">
              {missedPhraseIds.map((pid) => {
                const p = getPhraseById(pid);
                if (!p) return null;
                return (
                  <div
                    key={pid}
                    className="card-soft row-between"
                    style={{ padding: '10px 12px' }}
                  >
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 14 }}>
                        {p.german}
                      </div>
                      <div style={{ color: 'var(--primary)', fontWeight: 700, fontSize: 14 }}>
                        {p.transliteration}{' '}
                        {showHebrewScript && (
                          <span className="hebrew-script-sm" lang="he">
                            ({p.hebrew})
                          </span>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-teal btn-sm"
                      onClick={() => void audioPlayer.play(p, { voice })}
                      aria-label={`Audio für ${p.german}`}
                    >
                      <Volume2 size={16} />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  }

  if (!currentQuestion || !currentPhrase) {
    return null;
  }

  const isAnswered = selectedId !== null;
  const isSelectedCorrect = selectedId === currentQuestion.correctPhraseId;
  const progressPct = ((index + (isAnswered ? 1 : 0)) / questions.length) * 100;

  const handleSelectOption = (optionPhraseId: string) => {
    if (isAnswered) return;
    setSelectedId(optionPhraseId);
    // Play the correct Hebrew phrase audio on answer for immediate reinforcement
    void audioPlayer.play(currentPhrase, { voice, slow: false });
  };

  const handleNext = () => {
    if (!selectedId) return;
    const nextAnswers: QuizAnswerRecord[] = [
      ...answers,
      {
        questionId: currentQuestion.id,
        phraseId: currentQuestion.phraseId,
        selectedPhraseId: selectedId,
        isCorrect: selectedId === currentQuestion.correctPhraseId,
      },
    ];
    setAnswers(nextAnswers);

    if (index + 1 >= questions.length) {
      const evaluated = evaluateQuiz(nextAnswers);
      setResult(evaluated);
      onComplete(evaluated);
    } else {
      setIndex(index + 1);
      setSelectedId(null);
      setShowAudioHint(false);
    }
  };

  const isPlayingNormal = playingKey === `${currentPhrase.id}:normal`;

  return (
    <div className="stack-md">
      <div className="card">
        <div className="row-between" style={{ marginBottom: 10 }}>
          <div>
            <div style={{ fontWeight: 800, fontSize: 16, color: 'var(--primary)' }}>
              {title}
            </div>
            {subtitle && (
              <div className="text-xs text-muted">{subtitle}</div>
            )}
          </div>
          <div className="row-center">
            {requirePassThreshold && (
              <span className="badge badge-gold">Ziel ≥ {PASS_THRESHOLD_PERCENT}%</span>
            )}
            {onCancel && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  audioPlayer.stop();
                  onCancel();
                }}
              >
                Abbrechen
              </button>
            )}
          </div>
        </div>

        <div className="row-between text-xs text-muted" style={{ marginBottom: 6 }}>
          <span>
            Frage {index + 1} von {questions.length}
          </span>
          <span>
            {answers.filter((a) => a.isCorrect).length} richtig
          </span>
        </div>
        <div className="quiz-progress-track">
          <div
            className="quiz-progress-fill"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      <div className="card">
        <div className="badge badge-primary" style={{ marginBottom: 10 }}>
          {currentQuestion.promptLabel}
        </div>

        {currentQuestion.kind === 'audio_to_de' ? (
          <div className="stack-sm" style={{ marginBottom: 16 }}>
            <div className="audio-controls" style={{ marginBottom: 4 }}>
              <button
                type="button"
                className={`btn btn-teal audio-btn-main ${isPlayingNormal ? 'audio-playing' : ''}`}
                onClick={() => void audioPlayer.play(currentPhrase, { voice, slow: false })}
              >
                <Volume2 size={20} />
                {isPlayingNormal ? 'Spielt ab…' : 'Ausdruck anhören'}
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => void audioPlayer.play(currentPhrase, { voice, slow: true })}
              >
                <Turtle size={17} />
                Langsam
              </button>
            </div>

            {showAudioHint || isAnswered ? (
              <div className="card-soft" style={{ padding: '10px 12px' }}>
                <div style={{ fontWeight: 700, color: 'var(--primary)' }}>
                  {currentPhrase.transliteration}{' '}
                  <span className="text-xs text-muted">({currentPhrase.phonetic})</span>
                </div>
                {showHebrewScript && (
                  <div className="hebrew-script-sm" lang="he" style={{ marginTop: 2 }}>
                    {currentPhrase.hebrew}
                  </div>
                )}
              </div>
            ) : (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ alignSelf: 'flex-start', paddingLeft: 0 }}
                onClick={() => setShowAudioHint(true)}
              >
                Aussprache-Hinweis anzeigen
              </button>
            )}
          </div>
        ) : (
          <div style={{ marginBottom: 16 }}>
            <div style={{ fontSize: 23, fontWeight: 800, color: 'var(--text)', lineHeight: 1.25 }}>
              {currentQuestion.promptMain}
            </div>
            {currentQuestion.promptSub && (
              <div style={{ fontSize: 13, color: 'var(--teal)', fontWeight: 600, marginTop: 4 }}>
                {currentQuestion.promptSub}
              </div>
            )}
            {showHebrewScript && currentQuestion.promptHebrew && (
              <div className="hebrew-script-sm" lang="he" style={{ marginTop: 4 }}>
                {currentQuestion.promptHebrew}
              </div>
            )}
            {currentQuestion.showAudioPrompt && (
              <div className="row-center" style={{ marginTop: 10 }}>
                <button
                  type="button"
                  className="btn btn-teal btn-sm"
                  onClick={() => void audioPlayer.play(currentPhrase, { voice, slow: false })}
                >
                  <Volume2 size={16} />
                  Anhören
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => void audioPlayer.play(currentPhrase, { voice, slow: true })}
                >
                  <Turtle size={15} />
                  Langsam
                </button>
              </div>
            )}
          </div>
        )}

        <div className="quiz-options">
          {currentQuestion.options.map((opt) => {
            const isThisCorrect = opt.phraseId === currentQuestion.correctPhraseId;
            const isThisSelected = opt.phraseId === selectedId;
            let stateClass = '';
            if (isAnswered) {
              if (isThisCorrect) stateClass = 'correct';
              else if (isThisSelected) stateClass = 'wrong';
              else stateClass = 'dimmed';
            }

            return (
              <button
                key={opt.phraseId}
                type="button"
                className={`quiz-option ${stateClass}`}
                disabled={isAnswered}
                onClick={() => handleSelectOption(opt.phraseId)}
              >
                <div>
                  <div className="quiz-option-main">{opt.primaryText}</div>
                  {opt.secondaryText && (
                    <div className="quiz-option-sub">{opt.secondaryText}</div>
                  )}
                  {showHebrewScript && opt.hebrewText && (
                    <div className="hebrew-script-sm" lang="he">
                      {opt.hebrewText}
                    </div>
                  )}
                </div>

                {isAnswered && isThisCorrect && (
                  <CheckCircle2 size={22} color="#059669" />
                )}
                {isAnswered && isThisSelected && !isThisCorrect && (
                  <XCircle size={22} color="#dc2626" />
                )}
              </button>
            );
          })}
        </div>

        {isAnswered && (
          <div style={{ marginTop: 16 }}>
            <div
              className="card-soft"
              style={{
                marginBottom: 12,
                background: isSelectedCorrect
                  ? 'var(--success-soft)'
                  : 'var(--danger-soft)',
                borderColor: isSelectedCorrect ? '#a7f3d0' : '#fecaca',
              }}
            >
              <div
                style={{
                  fontWeight: 800,
                  fontSize: 14,
                  color: isSelectedCorrect ? 'var(--success)' : 'var(--danger)',
                }}
              >
                {isSelectedCorrect ? 'Richtig!' : 'Nicht ganz – richtig ist:'}
              </div>
              <div style={{ fontSize: 14, marginTop: 3 }}>
                <strong>{currentPhrase.german}</strong> ={' '}
                <strong>{currentPhrase.transliteration}</strong>
              </div>
            </div>

            <button
              type="button"
              className="btn btn-primary btn-full"
              onClick={handleNext}
            >
              {index + 1 >= questions.length ? 'Ergebnis anzeigen' : 'Nächste Frage'}
              <ArrowRight size={18} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
