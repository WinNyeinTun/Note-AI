import React, {useEffect, useRef, useState} from 'react';
import type {User} from 'firebase/auth';
import {
  ArrowRight,
  Loader2,
  LogIn,
  LogOut,
  Menu,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import type {Translations} from '../i18n/translations';
import type {SearchMode, ThemePreset} from '../types/note';

interface TopBarProps {
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  searchMode: SearchMode;
  onChangeSearchMode: (mode: SearchMode) => void;
  searchQuery: string;
  onChangeSearchQuery: (q: string) => void;
  onAskSubmit: () => void;
  isAsking: boolean;
  themePreset: ThemePreset;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  user: User | null;
  authLoading: boolean;
  authBusy: boolean;
  isOffline: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  t: Translations;
}

function getInitials(user: User): string {
  const name = user.displayName?.trim() || user.email?.trim() || 'U';
  return name.charAt(0).toUpperCase();
}

export function TopBar({
  sidebarOpen,
  onToggleSidebar,
  searchMode,
  onChangeSearchMode,
  searchQuery,
  onChangeSearchQuery,
  onAskSubmit,
  isAsking,
  themePreset,
  searchInputRef,
  user,
  authLoading,
  authBusy,
  isOffline,
  onSignIn,
  onSignOut,
  t,
}: TopBarProps) {
  const [accountOpen, setAccountOpen] = useState(false);
  const accountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (accountRef.current && !accountRef.current.contains(e.target as Node)) {
        setAccountOpen(false);
      }
    }
    if (accountOpen) {
      document.addEventListener('mousedown', handleOutsideClick);
    }
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [accountOpen]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && searchMode === 'ask') {
      e.preventDefault();
      onAskSubmit();
    } else if (e.key === 'Escape' && searchQuery) {
      onChangeSearchQuery('');
    }
  };

  return (
    <header
      className="sticky top-0 z-30 h-16 border-b backdrop-blur-md transition-colors duration-150"
      style={{
        backgroundColor:
          themePreset === 'paper' ? 'rgba(246, 246, 244, 0.88)' : 'rgba(9, 9, 11, 0.84)',
        borderColor: 'var(--border-hairline)',
      }}
    >
      <div className="h-full max-w-[1440px] mx-auto px-4 sm:px-6 flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1: Menu + Single-line Brand Wordmark */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onToggleSidebar}
            aria-label={sidebarOpen ? 'Hide sidebar' : 'Show sidebar'}
            className="w-10 h-10 -ml-2 flex items-center justify-center rounded-lg transition-colors hover:bg-black/5 dark:hover:bg-white/5 focus-visible:outline-none focus-visible:ring-1"
            style={{color: 'var(--text-secondary)'}}
          >
            <Menu className="w-5 h-5" />
          </button>
          <span
            className="font-display text-[17px] font-semibold tracking-tight whitespace-nowrap shrink-0 select-none"
            style={{color: 'var(--text-primary)'}}
          >
            Mononote
          </span>
        </div>

        {/* Zone 2: Unified Search / Ask Notes Bar */}
        <div className="flex-1 max-w-2xl min-w-0">
          <div
            className="flex items-center gap-1.5 h-10 px-2 rounded-lg border transition-colors focus-within:border-[var(--border-strong)]"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <div
              className="flex items-center p-0.5 rounded-md shrink-0"
              style={{backgroundColor: 'var(--bg-canvas)'}}
              role="tablist"
              aria-label="Search mode"
            >
              <button
                type="button"
                role="tab"
                aria-selected={searchMode === 'search'}
                onClick={() => onChangeSearchMode('search')}
                className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0"
                style={{
                  backgroundColor: searchMode === 'search' ? 'var(--bg-elevated)' : 'transparent',
                  color: searchMode === 'search' ? 'var(--text-primary)' : 'var(--text-muted)',
                }}
              >
                <Search className="w-3 h-3" />
                <span>{t.searchTab}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={searchMode === 'ask'}
                onClick={() => onChangeSearchMode('ask')}
                className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0"
                style={{
                  backgroundColor: searchMode === 'ask' ? 'var(--accent-bg)' : 'transparent',
                  color: searchMode === 'ask' ? 'var(--accent-fg)' : 'var(--text-muted)',
                }}
              >
                <Sparkles className="w-3 h-3" />
                <span>{t.askTab}</span>
              </button>
            </div>

            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => onChangeSearchQuery(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={searchMode === 'ask' ? t.askPlaceholder : t.searchPlaceholder}
              className="flex-1 min-w-0 bg-transparent px-2 text-sm focus:outline-none placeholder:text-[var(--text-muted)]"
              style={{color: 'var(--text-primary)'}}
            />

            {searchQuery && (
              <button
                type="button"
                onClick={() => onChangeSearchQuery('')}
                aria-label="Clear input"
                className="p-1.5 rounded-md transition-colors hover:bg-black/5 dark:hover:bg-white/5 shrink-0"
                style={{color: 'var(--text-muted)'}}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}

            {searchMode === 'ask' && (
              <button
                type="button"
                onClick={onAskSubmit}
                disabled={isAsking || !searchQuery.trim()}
                className="h-7 px-3 rounded-md text-xs font-medium flex items-center gap-1.5 transition-opacity disabled:opacity-40 whitespace-nowrap shrink-0"
                style={{
                  backgroundColor: 'var(--accent-bg)',
                  color: 'var(--accent-fg)',
                }}
              >
                {isAsking ? (
                  <>
                    <Loader2 className="w-3 h-3 animate-spin" />
                    <span>{t.askingButton}</span>
                  </>
                ) : (
                  <>
                    <span>{t.askButton}</span>
                    <ArrowRight className="w-3 h-3" />
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {/* Zone 3: Dedicated Account Avatar / Sign-In Control */}
        <div className="relative shrink-0" ref={accountRef}>
          {authLoading ? (
            <div
              className="h-10 w-10 rounded-full border flex items-center justify-center"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-muted)',
              }}
            >
              <Loader2 className="w-4 h-4 animate-spin" />
            </div>
          ) : !user ? (
            <button
              type="button"
              onClick={onSignIn}
              disabled={authBusy}
              className="h-10 px-3.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-opacity disabled:opacity-50 whitespace-nowrap shrink-0"
              style={{
                backgroundColor: 'var(--accent-bg)',
                color: 'var(--accent-fg)',
              }}
            >
              {authBusy ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <LogIn className="w-3.5 h-3.5" />
              )}
              <span>{t.signIn}</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setAccountOpen((v) => !v)}
                aria-label="Account menu"
                className="h-10 px-2 rounded-full border flex items-center gap-2 transition-colors hover:border-[var(--border-strong)] shrink-0"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: accountOpen ? 'var(--border-strong)' : 'var(--border-hairline)',
                  color: 'var(--text-primary)',
                }}
              >
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'Account avatar'}
                    referrerPolicy="no-referrer"
                    className="w-6 h-6 rounded-full object-cover grayscale"
                  />
                ) : (
                  <span
                    className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-semibold"
                    style={{backgroundColor: 'var(--accent-bg)', color: 'var(--accent-fg)'}}
                  >
                    {getInitials(user)}
                  </span>
                )}
                <span className="hidden sm:inline pr-1 text-xs font-medium max-w-[110px] truncate">
                  {user.displayName?.split(' ')[0] || 'Account'}
                </span>
              </button>

              {accountOpen && (
                <div
                  className="absolute right-0 mt-2 w-64 rounded-xl border p-3.5 shadow-xl z-40 space-y-3"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-strong)',
                  }}
                >
                  <div className="space-y-0.5 min-w-0">
                    <p
                      className="text-xs font-semibold truncate"
                      style={{color: 'var(--text-primary)'}}
                    >
                      {user.displayName || 'Google Account'}
                    </p>
                    <p className="text-xs truncate" style={{color: 'var(--text-muted)'}}>
                      {user.email}
                    </p>
                  </div>

                  <div
                    className="pt-2.5 border-t flex items-center justify-between gap-2 text-xs"
                    style={{borderColor: 'var(--border-hairline)'}}
                  >
                    <span className="truncate" style={{color: 'var(--text-secondary)'}}>
                      {isOffline ? t.offlineMode : t.cloudSyncActive}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setAccountOpen(false);
                        onSignOut();
                      }}
                      className="inline-flex items-center gap-1.5 font-medium hover:underline whitespace-nowrap shrink-0"
                      style={{color: 'var(--text-primary)'}}
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>{t.signOut}</span>
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </header>
  );
}
