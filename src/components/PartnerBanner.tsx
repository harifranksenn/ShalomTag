import { CheckCircle2, ChevronRight, Clock, Link2, Wifi } from 'lucide-react';
import type { MemberProgress } from '../../shared/types';

interface PartnerBannerProps {
  roomCode: string;
  partner: MemberProgress | null;
  today: string;
  isConnected: boolean;
  onOpenPartnerTab: () => void;
}

export function PartnerBanner({
  roomCode,
  partner,
  today,
  isConnected,
  onOpenPartnerTab,
}: PartnerBannerProps) {
  if (!roomCode) {
    return (
      <button
        type="button"
        className="partner-banner"
        onClick={onOpenPartnerTab}
      >
        <div className="row-center">
          <div className="avatar" style={{ background: 'var(--primary-soft)', color: 'var(--primary)' }}>
            <Link2 size={18} />
          </div>
          <div>
            <div style={{ fontWeight: 700, fontSize: 14 }}>
              Mit deiner Frau / deinem Mann verbinden
            </div>
            <div className="text-xs text-muted">
              Paar-Code erstellen oder beitreten & gemeinsam lernen
            </div>
          </div>
        </div>
        <ChevronRight size={18} color="#8892a0" />
      </button>
    );
  }

  if (!partner) {
    return (
      <button
        type="button"
        className="partner-banner"
        onClick={onOpenPartnerTab}
      >
        <div className="row-center">
          <div className="avatar" style={{ background: 'var(--teal-soft)', color: 'var(--teal)' }}>
            <Wifi size={18} />
          </div>
          <div>
            <div style={{ fontWeight: 700, fontSize: 14 }}>
              Paar-Code: {roomCode}
            </div>
            <div className="text-xs text-muted">
              Warte auf Partner – tippe hier zum Teilen (QR-Code / Link)
            </div>
          </div>
        </div>
        <ChevronRight size={18} color="#8892a0" />
      </button>
    );
  }

  const partnerDoneToday =
    partner.lastQuizDate === today && partner.lastQuizPassed;
  const partnerActiveToday = partner.lastActiveDate === today;

  return (
    <button
      type="button"
      className="partner-banner"
      onClick={onOpenPartnerTab}
    >
      <div className="row-center">
        <div className="avatar" style={{ background: partner.avatarColor }}>
          {partner.name.slice(0, 1).toUpperCase()}
        </div>
        <div>
          <div className="row-center" style={{ gap: 6 }}>
            <span style={{ fontWeight: 700, fontSize: 14 }}>{partner.name}</span>
            {partnerDoneToday ? (
              <span className="badge badge-success" style={{ padding: '2px 7px', fontSize: 11 }}>
                <CheckCircle2 size={12} />
                Heute {partner.lastQuizScore}%
              </span>
            ) : partnerActiveToday ? (
              <span className="badge badge-teal" style={{ padding: '2px 7px', fontSize: 11 }}>
                Heute aktiv
              </span>
            ) : (
              <span className="badge badge-gold" style={{ padding: '2px 7px', fontSize: 11 }}>
                <Clock size={12} />
                Noch offen
              </span>
            )}
          </div>
          <div className="text-xs text-muted">
            {isConnected ? 'Live synchronisiert' : 'Offline-Sync bereit'} · Serie: {partner.streak} {partner.streak === 1 ? 'Tag' : 'Tage'}
          </div>
        </div>
      </div>
      <ChevronRight size={18} color="#8892a0" />
    </button>
  );
}
