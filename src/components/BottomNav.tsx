import { BookOpen, Dumbbell, Sparkles, Users } from 'lucide-react';

export type TabId = 'today' | 'phrases' | 'practice' | 'partner';

interface BottomNavProps {
  activeTab: TabId;
  onSelect: (tab: TabId) => void;
  showTodayDot?: boolean;
}

export function BottomNav({
  activeTab,
  onSelect,
  showTodayDot,
}: BottomNavProps) {
  const items: Array<{
    id: TabId;
    label: string;
    icon: typeof Sparkles;
    dot?: boolean;
  }> = [
    { id: 'today', label: 'Heute', icon: Sparkles, dot: showTodayDot },
    { id: 'phrases', label: 'Ausdrücke', icon: BookOpen },
    { id: 'practice', label: 'Üben', icon: Dumbbell },
    { id: 'partner', label: 'Partner', icon: Users },
  ];

  return (
    <nav className="bottom-nav" aria-label="Hauptnavigation">
      {items.map((item) => {
        const Icon = item.icon;
        const active = activeTab === item.id;
        return (
          <button
            key={item.id}
            type="button"
            className={`nav-item ${active ? 'active' : ''}`}
            onClick={() => onSelect(item.id)}
            aria-current={active ? 'page' : undefined}
          >
            <Icon size={21} strokeWidth={active ? 2.4 : 2} />
            <span>{item.label}</span>
            {item.dot && !active && <span className="nav-dot" />}
          </button>
        );
      })}
    </nav>
  );
}
