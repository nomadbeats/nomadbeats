import React from 'react';
import { Home, Search, ListMusic, Heart, User, Settings } from 'lucide-react';
import { useAppContext } from '../context/AppContext';

export function BottomNav() {
  const { currentPage, navigateTo, toggleQueuePanel, queue, toggleSettingsPanel, toggleSearchPanel } = useAppContext();

  const navItems = [
    { id: 'home', icon: Home, label: 'Home', action: () => navigateTo('home') },
    { id: 'search', icon: Search, label: 'Search', action: toggleSearchPanel },
    { id: 'queue', icon: ListMusic, label: 'Queue', action: toggleQueuePanel, badge: queue.length },
    { id: 'favorites', icon: Heart, label: 'Favorites', action: () => navigateTo('favorites') },
    { id: 'settings', icon: Settings, label: 'Settings', action: toggleSettingsPanel },
  ];

  return (
    <nav className="fixed bottom-0 w-full h-14 md:hidden glass-panel border-t border-brand-border flex items-center justify-around z-40 pb-safe">
      {navItems.map((item) => {
        const isActive = currentPage === item.id;
        return (
          <button
            key={item.id}
            onClick={item.action}
            className={`relative p-2 flex flex-col items-center justify-center transition-colors ${
              isActive ? 'text-brand-accent' : 'text-brand-text-sec hover:text-brand-text'
            }`}
          >
            <item.icon size={22} className={isActive ? 'fill-brand-accent/20' : ''} />
            {item.badge !== undefined && item.badge > 0 && item.id === 'queue' && (
              <span className="absolute top-1 right-1 flex h-3 w-3 items-center justify-center rounded-full bg-pink-accent text-[8px] font-bold text-white">
                {item.badge}
              </span>
            )}
            <span className="sr-only">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
