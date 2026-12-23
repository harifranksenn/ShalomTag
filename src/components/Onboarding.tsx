import { useState } from 'react';
import { HeartHandshake, Sparkles, UserPlus } from 'lucide-react';
import { AVATAR_COLORS } from '../services/storage';

interface OnboardingProps {
  initialJoinCode?: string;
  onStartSoloOrCreate: (name: string, color: string, createCoupleRoom: boolean) => Promise<void>;
  onJoinPartner: (name: string, color: string, code: string) => Promise<void>;
}

export function Onboarding({
  initialJoinCode = '',
  onStartSoloOrCreate,
  onJoinPartner,
}: OnboardingProps) {
  const [name, setName] = useState('');
  const [color, setColor] = useState(AVATAR_COLORS[0]);
  const [mode, setMode] = useState<'new' | 'join'>(initialJoinCode ? 'join' : 'new');
  const [joinCode, setJoinCode] = useState(initialJoinCode);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const displayName = name.trim() || 'Ich';

  const handleCreate = async (createCoupleRoom: boolean) => {
    setBusy(true);
    setError(null);
    try {
      await onStartSoloOrCreate(displayName, color, createCoupleRoom);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verbindung fehlgeschlagen.');
    } finally {
      setBusy(false);
    }
  };

  const handleJoin = async () => {
    if (!joinCode.trim()) {
      setError('Bitte gib den Paar-Code ein (z. B. SHALOM-4829).');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onJoinPartner(displayName, color, joinCode.trim().toUpperCase());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Beitritt fehlgeschlagen.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="app-shell">
      <main className="app-main" style={{ paddingTop: 28, paddingBottom: 32 }}>
        <div className="card card-hero" style={{ textAlign: 'center', padding: '26px 20px' }}>
          <div
            className="brand-mark"
            style={{
              width: 58,
              height: 58,
              fontSize: 30,
              margin: '0 auto 14px',
              background: 'rgba(255,255,255,0.16)',
            }}
          >
            שָׁ
          </div>
          <h1 style={{ margin: '0 0 8px', fontSize: 26, fontWeight: 800 }}>
            Willkommen bei ShalomTag
          </h1>
          <p style={{ margin: 0, fontSize: 14, opacity: 0.9, lineHeight: 1.5 }}>
            Jeden Tag ein neuer hebräischer Ausdruck mit Audio, Lautschrift und
            kurzem 80%-Test – gemeinsam synchronisiert für euch zwei.
          </p>
        </div>

        <div className="card stack-md">
          <div>
            <label className="label" htmlFor="onboarding-name">
              Wie heißt du?
            </label>
            <input
              id="onboarding-name"
              className="input"
              placeholder="z. B. Thomas oder Anna"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={32}
            />
          </div>

          <div>
            <span className="label">Deine Profilfarbe</span>
            <div className="row-center" style={{ gap: 10 }}>
              {AVATAR_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  aria-label={`Farbe ${c}`}
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: '50%',
                    background: c,
                    border: color === c ? '3px solid #182230' : '2px solid transparent',
                    cursor: 'pointer',
                  }}
                />
              ))}
            </div>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: 8,
              marginTop: 4,
            }}
          >
            <button
              type="button"
              className={`btn btn-sm ${mode === 'new' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => {
                setMode('new');
                setError(null);
              }}
            >
              <Sparkles size={16} />
              Neu starten
            </button>
            <button
              type="button"
              className={`btn btn-sm ${mode === 'join' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => {
                setMode('join');
                setError(null);
              }}
            >
              <UserPlus size={16} />
              Paar-Code eingeben
            </button>
          </div>

          {error && (
            <div
              className="card-soft"
              style={{
                background: 'var(--danger-soft)',
                borderColor: '#fecaca',
                color: 'var(--danger)',
                fontSize: 13,
                fontWeight: 600,
              }}
            >
              {error}
            </div>
          )}

          {mode === 'new' ? (
            <div className="stack-sm">
              <button
                type="button"
                className="btn btn-teal btn-full"
                disabled={busy}
                onClick={() => void handleCreate(true)}
              >
                <HeartHandshake size={19} />
                {busy ? 'Wird eingerichtet…' : 'Paar-Lernraum starten'}
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-full btn-sm"
                disabled={busy}
                onClick={() => void handleCreate(false)}
              >
                Erstmal nur auf diesem Handy starten
              </button>
            </div>
          ) : (
            <div className="stack-sm">
              <div>
                <label className="label" htmlFor="join-code-input">
                  Paar-Code vom anderen Handy
                </label>
                <input
                  id="join-code-input"
                  className="input"
                  placeholder="z. B. SHALOM-4829"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  style={{ textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 700 }}
                />
              </div>
              <button
                type="button"
                className="btn btn-primary btn-full"
                disabled={busy}
                onClick={() => void handleJoin()}
              >
                <UserPlus size={18} />
                {busy ? 'Verbinde…' : 'Mit Partner verbinden'}
              </button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
