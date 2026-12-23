import { useCallback, useEffect, useRef, useState } from 'react';
import { Flame, Wifi, WifiOff } from 'lucide-react';
import type {
  CoupleRoomState,
  LocalAppState,
  Phrase,
  QuizResult,
  SyncMode,
  UserSettings,
} from '../shared/types';
import { PHRASES } from './data/phrases';
import {
  applyDailyQuizResult,
  applyPracticeResult,
  claimFirstDayPhrase,
  getDailyStatus,
  getEffectiveDate,
} from './engine/learningEngine';
import { decodeSyncSnapshot, mergeRoomStates } from './engine/syncMerge';
import {
  createMemberProgress,
  loadAppState,
  saveAppState,
} from './services/storage';
import {
  createCoupleRoom,
  joinCoupleRoom,
  subscribeCoupleEvents,
  syncCoupleRoom,
} from './services/syncClient';
import { BottomNav, type TabId } from './components/BottomNav';
import { Onboarding } from './components/Onboarding';
import { TodayPage } from './pages/TodayPage';
import { PhrasesPage } from './pages/PhrasesPage';
import { PracticePage } from './pages/PracticePage';
import { PartnerPage } from './pages/PartnerPage';

function getInitialJoinCodeFromUrl(): string {
  if (typeof window === 'undefined') return '';
  const params = new URLSearchParams(window.location.search);
  const code = params.get('join') || '';
  return code.trim().toUpperCase();
}

export function App() {
  const [state, setState] = useState<LocalAppState>(() => loadAppState());
  const [activeTab, setActiveTab] = useState<TabId>('today');
  const [toast, setToast] = useState<string | null>(null);
  const [initialJoinCode] = useState<string>(() => getInitialJoinCodeFromUrl());
  const toastTimerRef = useRef<number | null>(null);

  const notify = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 3200);
  }, []);

  // Persist to localStorage on every state update
  useEffect(() => {
    saveAppState(state);
  }, [state]);

  // Clear ?join= query parameter once onboarded
  useEffect(() => {
    if (state.onboarded && typeof window !== 'undefined' && window.location.search.includes('join=')) {
      const url = new URL(window.location.href);
      url.searchParams.delete('join');
      window.history.replaceState({}, '', url.pathname + url.search);
    }
  }, [state.onboarded]);

  const pushRoomToServer = useCallback(
    async (roomToSync: CoupleRoomState, serverUrl: string) => {
      if (!roomToSync.code) return;
      try {
        const merged = await syncCoupleRoom(
          roomToSync.code,
          roomToSync,
          serverUrl
        );
        setState((prev) => ({
          ...prev,
          room: mergeRoomStates(prev.room, merged),
          isConnectedToServer: true,
          pendingSync: false,
          lastSyncedAt: new Date().toISOString(),
        }));
      } catch {
        setState((prev) => ({
          ...prev,
          isConnectedToServer: false,
          pendingSync: true,
        }));
      }
    },
    []
  );

  // Real-time Server-Sent Events subscription for instant partner sync
  useEffect(() => {
    if (!state.onboarded || !state.room.code) return;
    const unsubscribe = subscribeCoupleEvents(
      state.room.code,
      state.settings.syncServerUrl,
      (remoteRoom) => {
        setState((prev) => {
          const merged = mergeRoomStates(prev.room, remoteRoom);
          return {
            ...prev,
            room: merged,
            isConnectedToServer: true,
            lastSyncedAt: new Date().toISOString(),
          };
        });
      },
      (connected) => {
        setState((prev) =>
          prev.isConnectedToServer === connected
            ? prev
            : { ...prev, isConnectedToServer: connected }
        );
      }
    );
    return unsubscribe;
  }, [state.onboarded, state.room.code, state.settings.syncServerUrl]);

  // Flush pending offline mutations automatically when network comes back online
  useEffect(() => {
    if (!state.pendingSync || !state.room.code) return;
    const handleOnline = () => {
      void pushRoomToServer(state.room, state.settings.syncServerUrl);
    };
    window.addEventListener('online', handleOnline);
    const interval = window.setInterval(() => {
      if (navigator.onLine) {
        void pushRoomToServer(state.room, state.settings.syncServerUrl);
      }
    }, 15000);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.clearInterval(interval);
    };
  }, [
    state.pendingSync,
    state.room,
    state.settings.syncServerUrl,
    pushRoomToServer,
  ]);

  // If already onboarded and opened an invite URL for a different room, notify user
  useEffect(() => {
    if (
      state.onboarded &&
      initialJoinCode &&
      state.room.code !== initialJoinCode
    ) {
      const me = state.room.members[state.memberId];
      if (!me) return;
      void joinCoupleRoom(
        initialJoinCode,
        me,
        state.room,
        state.settings.syncServerUrl
      )
        .then((joined) => {
          setState((prev) => ({
            ...prev,
            room: mergeRoomStates(prev.room, joined),
            isConnectedToServer: true,
            pendingSync: false,
            lastSyncedAt: new Date().toISOString(),
          }));
          notify(`Mit Paar-Raum ${initialJoinCode} verbunden!`);
        })
        .catch(() => {
          setActiveTab('partner');
        });
    }
    // run once on mount if deep-linked
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const today = getEffectiveDate(state.settings.demoDayOffset);

  const commitRoomMutation = useCallback(
    (nextRoom: CoupleRoomState) => {
      setState((prev) => ({
        ...prev,
        room: nextRoom,
        pendingSync: Boolean(nextRoom.code),
      }));
      if (nextRoom.code) {
        void pushRoomToServer(nextRoom, state.settings.syncServerUrl);
      }
    },
    [pushRoomToServer, state.settings.syncServerUrl]
  );

  // Onboarding handlers
  const handleStartSoloOrCreate = async (
    name: string,
    color: string,
    createRoomOnServer: boolean
  ) => {
    const member = createMemberProgress(state.memberId, name, color);
    const baseRoom: CoupleRoomState = {
      ...state.room,
      members: { [state.memberId]: member },
      updatedAt: new Date().toISOString(),
    };

    if (createRoomOnServer) {
      try {
        const created = await createCoupleRoom(
          baseRoom,
          state.settings.syncServerUrl
        );
        setState((prev) => ({
          ...prev,
          memberName: name,
          avatarColor: color,
          onboarded: true,
          room: created,
          isConnectedToServer: true,
          pendingSync: false,
          lastSyncedAt: new Date().toISOString(),
        }));
        notify(`Paar-Code ${created.code} erstellt!`);
        return;
      } catch {
        // Offline fallback: let user start immediately without blocking
        notify('Offline gestartet – Paar-Code kann später im Tab „Partner“ erstellt werden.');
      }
    }

    setState((prev) => ({
      ...prev,
      memberName: name,
      avatarColor: color,
      onboarded: true,
      room: baseRoom,
    }));
  };

  const handleJoinFromOnboarding = async (
    name: string,
    color: string,
    code: string
  ) => {
    const member = createMemberProgress(state.memberId, name, color);
    const joined = await joinCoupleRoom(
      code,
      member,
      state.room,
      state.settings.syncServerUrl
    );
    setState((prev) => ({
      ...prev,
      memberName: name,
      avatarColor: color,
      onboarded: true,
      room: joined,
      isConnectedToServer: true,
      pendingSync: false,
      lastSyncedAt: new Date().toISOString(),
    }));
    notify(`Verbunden mit Paar-Code ${joined.code}!`);
  };

  if (!state.onboarded) {
    return (
      <Onboarding
        initialJoinCode={initialJoinCode}
        onStartSoloOrCreate={handleStartSoloOrCreate}
        onJoinPartner={handleJoinFromOnboarding}
      />
    );
  }

  const dailyStatus = getDailyStatus(state.room, state.memberId, today, PHRASES);
  const currentMember = state.room.members[state.memberId];

  const handleClaimFirstDay = () => {
    const { room: nextRoom, unlockedPhrase } = claimFirstDayPhrase(
      state.room,
      state.memberId,
      today,
      PHRASES
    );
    commitRoomMutation(nextRoom);
    if (unlockedPhrase) {
      notify(`Tag 1 gestartet: ${unlockedPhrase.transliteration}!`);
    }
  };

  const handleCompleteDailyQuiz = (result: QuizResult): Phrase | null => {
    const { room: nextRoom, unlockedPhrase } = applyDailyQuizResult(
      state.room,
      state.memberId,
      result,
      today,
      PHRASES
    );
    commitRoomMutation(nextRoom);
    if (unlockedPhrase) {
      notify(`Freigeschaltet: ${unlockedPhrase.german}!`);
    }
    return unlockedPhrase;
  };

  const handleCompletePractice = (result: QuizResult) => {
    const nextRoom = applyPracticeResult(
      state.room,
      state.memberId,
      result,
      today
    );
    commitRoomMutation(nextRoom);
    notify(`Training abgeschlossen: ${result.percent}% richtig!`);
  };

  const handleCreateRoom = async () => {
    const created = await createCoupleRoom(
      state.room,
      state.settings.syncServerUrl
    );
    setState((prev) => ({
      ...prev,
      room: created,
      isConnectedToServer: true,
      pendingSync: false,
      lastSyncedAt: new Date().toISOString(),
    }));
    notify(`Paar-Code ${created.code} erstellt!`);
  };

  const handleJoinRoom = async (code: string) => {
    const me =
      state.room.members[state.memberId] ||
      createMemberProgress(state.memberId, state.memberName, state.avatarColor);
    const joined = await joinCoupleRoom(
      code,
      me,
      state.room,
      state.settings.syncServerUrl
    );
    setState((prev) => ({
      ...prev,
      room: mergeRoomStates(prev.room, joined),
      isConnectedToServer: true,
      pendingSync: false,
      lastSyncedAt: new Date().toISOString(),
    }));
    notify(`Verbunden mit ${joined.code}!`);
  };

  const handleManualSync = async () => {
    if (!state.room.code) return;
    const merged = await syncCoupleRoom(
      state.room.code,
      state.room,
      state.settings.syncServerUrl
    );
    setState((prev) => ({
      ...prev,
      room: mergeRoomStates(prev.room, merged),
      isConnectedToServer: true,
      pendingSync: false,
      lastSyncedAt: new Date().toISOString(),
    }));
    notify('Synchronisation abgeschlossen!');
  };

  const handleChangeSyncMode = (mode: SyncMode) => {
    const nextRoom: CoupleRoomState = {
      ...state.room,
      syncMode: mode,
      version: state.room.version + 1,
      updatedAt: new Date().toISOString(),
    };
    commitRoomMutation(nextRoom);
    notify(
      mode === 'shared_unlock'
        ? 'Modus: Gemeinsam freischalten'
        : 'Modus: Jeder besteht selbst'
    );
  };

  const handleImportSnapshotCode = (code: string): boolean => {
    const decoded = decodeSyncSnapshot(code);
    if (!decoded) return false;
    const merged = mergeRoomStates(state.room, decoded);
    commitRoomMutation(merged);
    return true;
  };

  const handleUpdateProfileName = (name: string) => {
    const me = state.room.members[state.memberId];
    if (!me) return;
    const nowIso = new Date().toISOString();
    const nextRoom: CoupleRoomState = {
      ...state.room,
      members: {
        ...state.room.members,
        [state.memberId]: {
          ...me,
          name,
          updatedAt: nowIso,
        },
      },
      version: state.room.version + 1,
      updatedAt: nowIso,
    };
    setState((prev) => ({
      ...prev,
      memberName: name,
      room: nextRoom,
      pendingSync: Boolean(nextRoom.code),
    }));
    if (nextRoom.code) {
      void pushRoomToServer(nextRoom, state.settings.syncServerUrl);
    }
  };

  const handleUpdateSettings = (patch: Partial<UserSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        ...patch,
      },
    }));
  };

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="brand-group">
          <div className="brand-mark" aria-hidden="true">
            שָׁ
          </div>
          <div>
            <h1 className="brand-title">ShalomTag</h1>
            <p className="brand-sub">Hebräisch lernen zu zweit</p>
          </div>
        </div>

        <div className="header-pills">
          <span className="pill pill-streak" title="Deine Lernserie">
            <Flame size={14} color="#D97706" />
            {currentMember?.streak ?? 0}
          </span>
          <button
            type="button"
            className={`pill ${state.isConnectedToServer ? 'pill-sync-ok' : 'pill-sync-local'}`}
            onClick={() => setActiveTab('partner')}
            style={{ cursor: 'pointer' }}
            title="Synchronisationsstatus"
          >
            {state.isConnectedToServer ? (
              <Wifi size={13} />
            ) : (
              <WifiOff size={13} />
            )}
            {state.room.code ? (state.isConnectedToServer ? 'Sync' : 'Offline') : 'Lokal'}
          </button>
        </div>
      </header>

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}

      <main className="app-main">
        {activeTab === 'today' && (
          <TodayPage
            room={state.room}
            memberId={state.memberId}
            today={today}
            isConnected={state.isConnectedToServer}
            settings={state.settings}
            onChangeVoice={(voice) => handleUpdateSettings({ voice })}
            onClaimFirstDay={handleClaimFirstDay}
            onCompleteDailyQuiz={handleCompleteDailyQuiz}
            onOpenPartnerTab={() => setActiveTab('partner')}
            onOpenPracticeTab={() => setActiveTab('practice')}
          />
        )}

        {activeTab === 'phrases' && (
          <PhrasesPage
            room={state.room}
            memberId={state.memberId}
            settings={state.settings}
            onChangeVoice={(voice) => handleUpdateSettings({ voice })}
          />
        )}

        {activeTab === 'practice' && (
          <PracticePage
            room={state.room}
            memberId={state.memberId}
            settings={state.settings}
            onCompletePractice={handleCompletePractice}
          />
        )}

        {activeTab === 'partner' && (
          <PartnerPage
            room={state.room}
            memberId={state.memberId}
            today={today}
            isConnected={state.isConnectedToServer}
            lastSyncedAt={state.lastSyncedAt}
            pendingSync={state.pendingSync}
            settings={state.settings}
            onCreateRoom={handleCreateRoom}
            onJoinRoom={handleJoinRoom}
            onManualSync={handleManualSync}
            onChangeSyncMode={handleChangeSyncMode}
            onImportSnapshotCode={handleImportSnapshotCode}
            onUpdateProfileName={handleUpdateProfileName}
            onUpdateSettings={handleUpdateSettings}
            onNotify={notify}
          />
        )}
      </main>

      <BottomNav
        activeTab={activeTab}
        onSelect={setActiveTab}
        showTodayDot={
          dailyStatus.stage === 'quiz_required' ||
          dailyStatus.stage === 'first_day_welcome'
        }
      />
    </div>
  );
}
export default App;
