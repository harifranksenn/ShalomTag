import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Flame,
  HeartHandshake,
  RefreshCw,
  Share2,
  Smartphone,
  Upload,
  UserPlus,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type {
  CoupleRoomState,
  SyncMode,
  UserSettings,
} from '../../shared/types';
import { encodeSyncSnapshot } from '../engine/syncMerge';

interface PartnerPageProps {
  room: CoupleRoomState;
  memberId: string;
  today: string;
  isConnected: boolean;
  lastSyncedAt: string | null;
  pendingSync: boolean;
  settings: UserSettings;
  onCreateRoom: () => Promise<void>;
  onJoinRoom: (code: string) => Promise<void>;
  onManualSync: () => Promise<void>;
  onChangeSyncMode: (mode: SyncMode) => void;
  onImportSnapshotCode: (code: string) => boolean;
  onUpdateProfileName: (name: string) => void;
  onUpdateSettings: (patch: Partial<UserSettings>) => void;
  onNotify: (msg: string) => void;
}

export function PartnerPage({
  room,
  memberId,
  today,
  isConnected,
  lastSyncedAt,
  pendingSync,
  settings,
  onCreateRoom,
  onJoinRoom,
  onManualSync,
  onChangeSyncMode,
  onImportSnapshotCode,
  onUpdateProfileName,
  onUpdateSettings,
  onNotify,
}: PartnerPageProps) {
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [snapshotInput, setSnapshotInput] = useState('');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nameInput, setNameInput] = useState(
    room.members[memberId]?.name || 'Ich'
  );
  const [serverUrlInput, setServerUrlInput] = useState(settings.syncServerUrl);

  const members = Object.values(room.members);
  const inviteUrl =
    typeof window !== 'undefined' && room.code
      ? `${window.location.origin}/?join=${encodeURIComponent(room.code)}`
      : '';

  useEffect(() => {
    if (!inviteUrl) {
      setQrDataUrl('');
      return;
    }
    let active = true;
    QRCode.toDataURL(inviteUrl, {
      width: 184,
      margin: 1,
      color: { dark: '#1B3B6F', light: '#FFFFFF' },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [inviteUrl]);

  const handleCopy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      onNotify(`${label} kopiert!`);
    } catch {
      onNotify('Kopieren nicht möglich – bitte manuell markieren.');
    }
  };

  const handleShareInvite = async () => {
    if (!inviteUrl) return;
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'ShalomTag – Gemeinsam Hebräisch lernen',
          text: `Lass uns zusammen Hebräisch lernen! Unser Paar-Code: ${room.code}`,
          url: inviteUrl,
        });
        return;
      } catch {
        // user cancelled share
      }
    }
    await handleCopy(inviteUrl, 'Einladungs-Link');
  };

  const handleCreate = async () => {
    setBusy(true);
    setError(null);
    try {
      await onCreateRoom();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Raum konnte nicht erstellt werden.');
    } finally {
      setBusy(false);
    }
  };

  const handleJoin = async () => {
    if (!joinCodeInput.trim()) {
      setError('Bitte gib den Paar-Code deines Partners ein.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onJoinRoom(joinCodeInput.trim().toUpperCase());
      setJoinCodeInput('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Beitritt fehlgeschlagen.');
    } finally {
      setBusy(false);
    }
  };

  const handleSyncNow = async () => {
    setBusy(true);
    setError(null);
    try {
      await onManualSync();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Synchronisation fehlgeschlagen.');
    } finally {
      setBusy(false);
    }
  };

  const handleExportSnapshot = async () => {
    const code = encodeSyncSnapshot(room);
    await handleCopy(code, 'Offline-Sync-Code');
  };

  const handleShareSnapshot = async () => {
    const code = encodeSyncSnapshot(room);
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'ShalomTag – Hebräisch-Fortschritt synchronisieren',
          text: code,
        });
        return;
      } catch {
        // user cancelled share
      }
    }
    await handleCopy(code, 'Sync-Code');
  };

  const handleImportSnapshot = () => {
    const ok = onImportSnapshotCode(snapshotInput);
    if (ok) {
      setSnapshotInput('');
      onNotify('Fortschritt erfolgreich zusammengeführt!');
    } else {
      onNotify('Ungültiger Sync-Code.');
    }
  };

  return (
    <div className="stack-md">
      {/* Couple Room & Live Sync */}
      <div className="card stack-md">
        <div className="row-between">
          <div className="row-center" style={{ color: 'var(--primary)' }}>
            <HeartHandshake size={21} />
            <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>
              Paar-Synchronisation
            </h2>
          </div>
          {room.code && (
            <span className={`pill ${isConnected ? 'pill-sync-ok' : 'pill-sync-local'}`}>
              {isConnected ? <Wifi size={13} /> : <WifiOff size={13} />}
              {isConnected ? 'Live' : 'Offline'}
            </span>
          )}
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

        {!room.code ? (
          <div className="stack-md">
            <p className="text-sm text-muted" style={{ margin: 0, lineHeight: 1.5 }}>
              Erstelle einen gemeinsamen Paar-Lernraum oder gib den Code vom
              Handy deiner Frau / deines Mannes ein, um euren Fortschritt
              automatisch zu synchronisieren.
            </p>

            <button
              type="button"
              className="btn btn-teal btn-full"
              disabled={busy}
              onClick={() => void handleCreate()}
            >
              <HeartHandshake size={18} />
              {busy ? 'Erstelle Paar-Code…' : 'Neuen Paar-Code erstellen'}
            </button>

            <div className="card-soft stack-sm">
              <label className="label" htmlFor="partner-join-code" style={{ marginBottom: 2 }}>
                Oder bestehendem Paar-Code beitreten
              </label>
              <div className="row-center">
                <input
                  id="partner-join-code"
                  className="input"
                  placeholder="z. B. SHALOM-4829"
                  value={joinCodeInput}
                  onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                  style={{ textTransform: 'uppercase', fontWeight: 700 }}
                />
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={busy}
                  onClick={() => void handleJoin()}
                >
                  <UserPlus size={16} />
                  Beitreten
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="stack-md">
            <div>
              <div className="label">Euer gemeinsamer Paar-Code</div>
              <div className="code-display">{room.code}</div>
            </div>

            {qrDataUrl && (
              <div style={{ textAlign: 'center' }}>
                <div className="qr-frame">
                  <img
                    src={qrDataUrl}
                    alt={`QR-Code für Paar-Code ${room.code}`}
                    width={168}
                    height={168}
                  />
                </div>
                <div className="text-xs text-muted" style={{ marginTop: 6 }}>
                  Mit dem zweiten Handy scannen oder Link teilen
                </div>
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => void handleShareInvite()}
              >
                <Share2 size={15} />
                Link teilen
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => void handleCopy(room.code, 'Paar-Code')}
              >
                <Copy size={15} />
                Code kopieren
              </button>
            </div>

            <div className="row-between card-soft" style={{ padding: '10px 12px' }}>
              <div className="text-xs text-muted">
                {pendingSync
                  ? 'Änderungen warten auf Sync…'
                  : lastSyncedAt
                    ? `Zuletzt synchronisiert: ${new Date(lastSyncedAt).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}`
                    : 'Bereit zur Synchronisation'}
              </div>
              <button
                type="button"
                className="btn btn-teal btn-sm"
                disabled={busy}
                onClick={() => void handleSyncNow()}
              >
                <RefreshCw size={14} />
                Sync
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Partner Progress Comparison */}
      <div className="card stack-sm">
        <h3 className="section-title" style={{ margin: 0 }}>
          Euer gemeinsamer Lernstand
        </h3>
        <div className="stack-sm">
          {members.map((m) => {
            const isMe = m.id === memberId;
            const passedToday = m.lastQuizDate === today && m.lastQuizPassed;
            return (
              <div
                key={m.id}
                className="card-soft row-between"
                style={{ padding: '12px 13px' }}
              >
                <div className="row-center">
                  <div className="avatar" style={{ background: m.avatarColor }}>
                    {m.name.slice(0, 1).toUpperCase()}
                  </div>
                  <div>
                    <div style={{ fontWeight: 800, fontSize: 15 }}>
                      {m.name} {isMe && <span className="text-xs text-muted">(Du)</span>}
                    </div>
                    <div className="row-center text-xs text-muted" style={{ gap: 8 }}>
                      <span className="row-center" style={{ gap: 3 }}>
                        <Flame size={13} color="#D97706" />
                        {m.streak} {m.streak === 1 ? 'Tag' : 'Tage'}
                      </span>
                      <span>· {m.totalQuizzes} Tests</span>
                    </div>
                  </div>
                </div>

                {passedToday ? (
                  <span className="badge badge-success">
                    <CheckCircle2 size={13} />
                    Heute {m.lastQuizScore}%
                  </span>
                ) : (
                  <span className="badge badge-gold">
                    <Clock size={13} />
                    Heute offen
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Sync Mode */}
      <div className="card stack-sm">
        <h3 className="section-title" style={{ margin: 0 }}>
          Synchronisations-Regel
        </h3>
        <div className="stack-sm">
          {(
            [
              {
                mode: 'shared_unlock' as SyncMode,
                title: 'Gemeinsam freischalten (Empfohlen)',
                desc: 'Sobald einer von euch den 80%-Test besteht, ist der neue Tages-Ausdruck auf beiden Handys sichtbar. Der Partner kann den Test trotzdem für sich machen.',
              },
              {
                mode: 'both_pass' as SyncMode,
                title: 'Jeder besteht selbst',
                desc: 'Ihr seht euren Live-Fortschritt gegenseitig, aber jeder schaltet den neuen Tages-Ausdruck erst nach eigenem 80%-Test frei.',
              },
            ] as const
          ).map((item) => (
            <button
              key={item.mode}
              type="button"
              className="quiz-option"
              style={{
                borderColor:
                  room.syncMode === item.mode ? 'var(--primary)' : undefined,
                background:
                  room.syncMode === item.mode ? 'var(--primary-soft)' : undefined,
              }}
              onClick={() => onChangeSyncMode(item.mode)}
            >
              <div>
                <div style={{ fontWeight: 700, fontSize: 14 }}>{item.title}</div>
                <div className="text-xs text-muted" style={{ marginTop: 2, lineHeight: 1.4 }}>
                  {item.desc}
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Couple Activity Feed */}
      {room.activity.length > 0 && (
        <div className="card stack-sm">
          <h3 className="section-title" style={{ margin: 0 }}>
            Letzte Aktivitäten
          </h3>
          <div className="stack-sm">
            {room.activity.slice(0, 6).map((act) => (
              <div
                key={act.id}
                className="text-sm"
                style={{
                  paddingBottom: 8,
                  borderBottom: '1px solid var(--bg-accent)',
                }}
              >
                <div>{act.message}</div>
                <div className="text-xs text-muted" style={{ marginTop: 2 }}>
                  {new Date(act.timestamp).toLocaleString('de-DE', {
                    day: '2-digit',
                    month: '2-digit',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Offline / Serverless Sync Fallback */}
      <div className="card stack-sm">
        <h3 className="section-title" style={{ margin: 0 }}>
          Offline-Sync per WhatsApp / Code
        </h3>
        <p className="text-xs text-muted" style={{ margin: 0, lineHeight: 1.45 }}>
          Funktioniert auch komplett ohne Server: Fortschritt als Code kopieren,
          dem Partner schicken und dort einfügen.
        </p>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          <button
            type="button"
            className="btn btn-teal btn-sm"
            onClick={() => void handleShareSnapshot()}
          >
            <Share2 size={15} />
            Per WhatsApp teilen
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => void handleExportSnapshot()}
          >
            <Download size={15} />
            Code kopieren
          </button>
        </div>
        <div className="row-center">
          <input
            className="input"
            placeholder="Sync-Code (ST1:…) einfügen"
            value={snapshotInput}
            onChange={(e) => setSnapshotInput(e.target.value)}
          />
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={!snapshotInput.trim()}
            onClick={handleImportSnapshot}
          >
            <Upload size={15} />
            Laden
          </button>
        </div>
      </div>

      {/* Audio, Script & Profile Settings */}
      <div className="card stack-sm">
        <h3 className="section-title" style={{ margin: 0 }}>
          Einstellungen
        </h3>

        <div className="row-center">
          <input
            className="input"
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            placeholder="Dein Name"
          />
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => {
              const trimmed = nameInput.trim();
              if (trimmed) {
                onUpdateProfileName(trimmed);
                onNotify('Name aktualisiert');
              }
            }}
          >
            Speichern
          </button>
        </div>

        <div className="switch-row">
          <div>
            <div style={{ fontWeight: 700, fontSize: 14 }}>Hebräische Stimme</div>
            <div className="text-xs text-muted">
              {settings.voice === 'female' ? 'Hila (weiblich, nativ)' : 'Avri (männlich, nativ)'}
            </div>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() =>
              onUpdateSettings({
                voice: settings.voice === 'female' ? 'male' : 'female',
              })
            }
          >
            {settings.voice === 'female' ? '♀ Hila' : '♂ Avri'}
          </button>
        </div>

        <div className="switch-row">
          <div>
            <div style={{ fontWeight: 700, fontSize: 14 }}>
              Audio im Test automatisch abspielen
            </div>
            <div className="text-xs text-muted">
              Spielt Hör-Fragen direkt automatisch ab
            </div>
          </div>
          <button
            type="button"
            className={`toggle ${settings.autoPlayAudio ? 'on' : ''}`}
            aria-label="Audio automatisch abspielen"
            onClick={() =>
              onUpdateSettings({ autoPlayAudio: !settings.autoPlayAudio })
            }
          />
        </div>

        <div className="switch-row">
          <div>
            <div style={{ fontWeight: 700, fontSize: 14 }}>
              Hebräische Schrift anzeigen
            </div>
            <div className="text-xs text-muted">
              Optional als Ergänzung unter der Lautschrift
            </div>
          </div>
          <button
            type="button"
            className={`toggle ${settings.showHebrewScript ? 'on' : ''}`}
            aria-label="Hebräische Schrift anzeigen"
            onClick={() =>
              onUpdateSettings({ showHebrewScript: !settings.showHebrewScript })
            }
          />
        </div>

        <div style={{ paddingTop: 6 }}>
          <label className="label" htmlFor="sync-server-url">
            Eigener Sync-Server (optional, leer = aktueller Server)
          </label>
          <div className="row-center">
            <input
              id="sync-server-url"
              className="input"
              placeholder="z. B. https://shalomtag.mein-server.de"
              value={serverUrlInput}
              onChange={(e) => setServerUrlInput(e.target.value)}
            />
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                onUpdateSettings({ syncServerUrl: serverUrlInput.trim() });
                onNotify('Server-Adresse gespeichert');
              }}
            >
              OK
            </button>
          </div>
        </div>
      </div>

      {/* Smartphone Install Guide */}
      <div className="card stack-sm">
        <div className="row-center" style={{ color: 'var(--primary)' }}>
          <Smartphone size={19} />
          <h3 className="section-title" style={{ margin: 0 }}>
            Als Smartphone-App installieren
          </h3>
        </div>
        <div className="text-xs text-muted" style={{ lineHeight: 1.55 }}>
          <strong>iPhone (Safari):</strong> Tippe unten auf das Teilen-Symbol und
          wähle <em>„Zum Home-Bildschirm“</em>.
          <br />
          <strong>Android (Chrome):</strong> Tippe oben rechts auf das Menü (⋮)
          und wähle <em>„App installieren“</em>.
          <br />
          Alle Audio-Dateien werden automatisch für die Offline-Nutzung gespeichert.
        </div>
      </div>

      {/* Optional Demo Day Simulation for Testing */}
      <div className="card stack-sm">
        <h3 className="section-title" style={{ margin: 0 }}>
          Test-Werkzeug (Zeitvorschau)
        </h3>
        <p className="text-xs text-muted" style={{ margin: 0, lineHeight: 1.45 }}>
          Aktuelles App-Datum: <strong>{today}</strong>
          {settings.demoDayOffset > 0 && ` (+${settings.demoDayOffset} Tag(e) vorgespult)`}.
          Zum sofortigen Ausprobieren des morgigen 80%-Tests kannst du hier
          einen Tag vorspulen.
        </p>
        <div className="row-center">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => {
              onUpdateSettings({ demoDayOffset: settings.demoDayOffset + 1 });
              onNotify('Einen Tag vorgespult – Tages-Test bereit!');
            }}
          >
            +1 Tag simulieren
          </button>
          {settings.demoDayOffset !== 0 && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                onUpdateSettings({ demoDayOffset: 0 });
                onNotify('Auf heutiges Datum zurückgesetzt');
              }}
            >
              Zurücksetzen
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
