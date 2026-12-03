import React from 'react';
import { Search, Sun, Moon, Users } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { useTheme } from '../context/ThemeContext';

export function Header() {
  const { toggleSearchPanel, toggleSocialPanel } = useAppContext();
  const { toggleTheme, isDarkMode } = useTheme();

  return (
    <header className="sticky top-0 z-40 w-full h-14 md:h-16 glass-panel flex items-center justify-between px-4 lg:px-8 transition-shadow">
      <div className="flex items-center gap-2">
        <span className="font-bold text-xl tracking-tight">NOMADBEATS</span>
      </div>

      <div className="flex items-center gap-3 md:gap-4">
        <button
          onClick={toggleTheme}
          className="p-2 rounded-full hover:bg-brand-border transition-colors outline-none focus:ring-2 focus:ring-brand-accent/50"
          aria-label="Toggle Theme"
        >
          {isDarkMode ? <Sun size={20} /> : <Moon size={20} />}
        </button>

        <button
          onClick={toggleSocialPanel}
          className="p-2 rounded-full hover:bg-brand-border transition-colors outline-none focus:ring-2 focus:ring-brand-accent/50"
          aria-label="Social Panel"
        >
          <Users size={20} />
        </button>

        <button
          onClick={toggleSearchPanel}
          className="p-2 rounded-full hover:bg-brand-border transition-colors outline-none focus:ring-2 focus:ring-brand-accent/50"
          aria-label="Search"
        >
          <Search size={20} />
        </button>
      </div>
    </header>
  );
}
