import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Volume2, VolumeX } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { useTheme } from '../context/ThemeContext';
import { BUILD_VERSION } from '../version';

export function SettingsPanel() {
  const { settingsVisible, toggleSettingsPanel, volume, handleVolumeChange, reduceMotion, setReduceMotion } = useAppContext();
  const { isDarkMode, toggleTheme } = useTheme();

  return (
    <AnimatePresence>
      {settingsVisible && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={toggleSettingsPanel}
            className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 md:hidden"
          />
          <motion.div
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            className="fixed top-0 left-0 w-full md:w-80 h-full glass-panel z-50 flex flex-col shadow-2xl border-r border-brand-border"
          >
            <div className="flex items-center justify-between p-4 border-b border-brand-border">
              <h2 className="font-bold tracking-tight text-lg">SETTINGS</h2>
              <button
                onClick={toggleSettingsPanel}
                className="p-1 rounded-full hover:bg-brand-border transition-colors md:hidden"
              >
                <X size={24} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto w-full">
              <div className="p-6 space-y-8">

                <div className="space-y-4">
                  <h3 className="text-xs font-semibold text-brand-accent tracking-wider flex items-center gap-2 uppercase">
                    <Volume2 size={16} /> Volume
                  </h3>
                  <div className="flex items-center gap-4 bg-brand-border/30 p-4 rounded-xl">
                    <VolumeX size={18} className="text-brand-text-sec" />
                    <input
                      type="range"
                      min="0" max="100"
                      value={volume}
                      onChange={(e) => handleVolumeChange(parseInt(e.target.value))}
                      className="flex-1 accent-brand-accent bg-brand-border h-1.5 rounded-full outline-none"
                    />
                    <Volume2 size={18} className="text-brand-text-sec" />
                  </div>
                </div>

                <div className="space-y-4">
                  <h3 className="text-xs font-semibold text-brand-accent tracking-wider flex items-center gap-2 uppercase">
                    Appearance
                  </h3>
                  <div className="flex items-center justify-between bg-brand-border/30 p-4 rounded-xl">
                    <span className="text-sm font-medium">Dark Mode</span>
                    <button
                      onClick={toggleTheme}
                      className={`relative w-12 h-6 rounded-full transition-colors ${isDarkMode ? 'bg-brand-accent' : 'bg-brand-border hover:bg-brand-text-sec'}`}
                    >
                      <span className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-transform ${isDarkMode ? 'left-7' : 'left-1'}`} />
                    </button>
                  </div>
                  <div className="flex items-center justify-between bg-brand-border/30 p-4 rounded-xl">
                    <div>
                      <span className="text-sm font-medium">Reduce Motion</span>
                      <p className="text-xs text-brand-text-sec mt-0.5">Turns off the spinning disc animation — can help on slower devices</p>
                    </div>
                    <button
                      onClick={() => setReduceMotion(!reduceMotion)}
                      className={`relative w-12 h-6 rounded-full transition-colors flex-shrink-0 ml-3 ${reduceMotion ? 'bg-brand-accent' : 'bg-brand-border hover:bg-brand-text-sec'}`}
                    >
                      <span className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-transform ${reduceMotion ? 'left-7' : 'left-1'}`} />
                    </button>
                  </div>
                </div>

                <div className="space-y-2 pt-2 border-t border-brand-border text-center">
                  <p className="text-xs text-brand-text-sec">
                    Community <a href="https://t.me/nomadry" target="_blank" rel="noreferrer" className="text-brand-accent hover:underline">@nomadry</a>
                    {' '}· Support <a href="https://t.me/nomadbots" target="_blank" rel="noreferrer" className="text-brand-accent hover:underline">@nomadbots</a>
                  </p>
                  <p className="text-[10px] text-brand-text-sec/50">build {BUILD_VERSION}</p>
                </div>

              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
