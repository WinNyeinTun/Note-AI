import React from 'react';
import {
  Archive,
  CheckSquare,
  Columns3,
  Hash,
  Layers,
  LayoutGrid,
  List,
  ListTodo,
  Pin,
  Server,
  Sparkles,
  X,
} from 'lucide-react';
import type {Translations} from '../i18n/translations';
import type {Language, NavFilter, ThemePreset, ViewMode} from '../types/note';

interface SidebarProps {
  open: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  navFilter: NavFilter;
  selectedTag: string | null;
  onSelectNav: (filter: NavFilter) => void;
  onSelectTag: (tag: string | null) => void;
  onRunSmartDigest: (prompt: string) => void;
  isAsking: boolean;
  themePreset: ThemePreset;
  onChangeThemePreset: (theme: ThemePreset) => void;
  viewMode: ViewMode;
  onChangeViewMode: (mode: ViewMode) => void;
  language: Language;
  onChangeLanguage: (lang: Language) => void;
  counts: {
    all: number;
    pinned: number;
    checklists: number;
    archived: number;
  };
  tagCounts: Array<{tag: string; count: number}>;
  onOpenGalaxyNodes: () => void;
  galaxyLogCount: number;
  t: Translations;
}

export function Sidebar({
  open,
  mobileOpen,
  onCloseMobile,
  navFilter,
  selectedTag,
  onSelectNav,
  onSelectTag,
  onRunSmartDigest,
  isAsking,
  themePreset,
  onChangeThemePreset,
  viewMode,
  onChangeViewMode,
  language,
  onChangeLanguage,
  counts,
  tagCounts,
  onOpenGalaxyNodes,
  galaxyLogCount,
  t,
}: SidebarProps) {
  const navItems: Array<{id: NavFilter; label: string; icon: React.ReactNode; count: number}> = [
    {id: 'all', label: t.navAll, icon: <Layers className="w-4 h-4 shrink-0" />, count: counts.all},
    {id: 'pinned', label: t.navPinned, icon: <Pin className="w-4 h-4 shrink-0" />, count: counts.pinned},
    {
      id: 'checklists',
      label: t.navChecklists,
      icon: <CheckSquare className="w-4 h-4 shrink-0" />,
      count: counts.checklists,
    },
    {
      id: 'archived',
      label: t.navArchive,
      icon: <Archive className="w-4 h-4 shrink-0" />,
      count: counts.archived,
    },
  ];

  const themeOptions: Array<{
    id: ThemePreset;
    label: string;
    bgHex: string;
    cardHex: string;
  }> = [
    {id: 'obsidian', label: t.themeObsidian, bgHex: '#09090b', cardHex: '#18181c'},
    {id: 'graphite', label: t.themeGraphite, bgHex: '#0c1016', cardHex: '#1c2330'},
    {id: 'paper', label: t.themePaper, bgHex: '#f6f6f4', cardHex: '#ffffff'},
  ];

  const viewOptions: Array<{id: ViewMode; label: string; icon: React.ReactNode}> = [
    {id: 'grid', label: t.layoutGrid, icon: <LayoutGrid className="w-3.5 h-3.5" />},
    {id: 'list', label: t.layoutList, icon: <List className="w-3.5 h-3.5" />},
    {id: 'compact', label: t.layoutCompact, icon: <Columns3 className="w-3.5 h-3.5" />},
  ];

  const sidebarContent = (isMobileDrawer: boolean) => (
    <div className="flex flex-col justify-between h-full gap-6 select-none">
      <div className="space-y-6 overflow-y-auto pr-1">
        {/* Primary Navigation Views */}
        <nav className="space-y-1">
          {navItems.map((item) => {
            const active = navFilter === item.id && !selectedTag;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectTag(null);
                  onSelectNav(item.id);
                  if (isMobileDrawer) onCloseMobile();
                }}
                className="w-full h-10 px-3 rounded-lg flex items-center justify-between text-sm transition-colors whitespace-nowrap"
                style={{
                  backgroundColor: active ? 'var(--bg-elevated)' : 'transparent',
                  color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
                  fontWeight: active ? 600 : 400,
                }}
              >
                <span className="flex items-center gap-2.5 truncate">
                  {item.icon}
                  <span className="truncate">{item.label}</span>
                </span>
                <span
                  className="font-mono text-xs tabular-nums shrink-0 ml-2"
                  style={{color: 'var(--text-muted)'}}
                >
                  {item.count}
                </span>
              </button>
            );
          })}
        </nav>

        {/* Note-First AI Digest Actions */}
        <div
          className="pt-4 border-t space-y-1"
          style={{borderColor: 'var(--border-hairline)'}}
        >
          <p className="px-3 pb-1 text-xs font-medium" style={{color: 'var(--text-muted)'}}>
            {t.smartActions}
          </p>
          <button
            type="button"
            disabled={isAsking}
            onClick={() => {
              onRunSmartDigest(t.pendingTasksPrompt);
              if (isMobileDrawer) onCloseMobile();
            }}
            className="w-full h-9 px-3 rounded-lg flex items-center gap-2.5 text-[13px] transition-colors hover:bg-black/5 dark:hover:bg-white/5 disabled:opacity-50 whitespace-nowrap"
            style={{color: 'var(--text-secondary)'}}
          >
            <ListTodo className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{t.pendingTasks}</span>
          </button>
          <button
            type="button"
            disabled={isAsking}
            onClick={() => {
              onRunSmartDigest(t.recentDigestPrompt);
              if (isMobileDrawer) onCloseMobile();
            }}
            className="w-full h-9 px-3 rounded-lg flex items-center gap-2.5 text-[13px] transition-colors hover:bg-black/5 dark:hover:bg-white/5 disabled:opacity-50 whitespace-nowrap"
            style={{color: 'var(--text-secondary)'}}
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{t.recentDigest}</span>
          </button>
        </div>

        {/* Galaxy Tunnel Direct Sync */}
        <div
          className="pt-4 border-t space-y-1"
          style={{borderColor: 'var(--border-hairline)'}}
        >
          <button
            type="button"
            onClick={() => {
              onOpenGalaxyNodes();
              if (isMobileDrawer) onCloseMobile();
            }}
            className="w-full h-9 px-3 rounded-lg flex items-center justify-between text-[13px] transition-colors hover:bg-black/5 dark:hover:bg-white/5 whitespace-nowrap"
            style={{color: 'var(--text-primary)'}}
          >
            <span className="flex items-center gap-2.5 truncate">
              <Server className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{t.galaxyNavLabel}</span>
            </span>
            {galaxyLogCount > 0 && (
              <span
                className="font-mono text-[11px] tabular-nums shrink-0 ml-2"
                style={{color: 'var(--text-muted)'}}
              >
                {galaxyLogCount}
              </span>
            )}
          </button>
        </div>

        {/* Dynamic Tags */}
        {tagCounts.length > 0 && (
          <div
            className="pt-4 border-t"
            style={{borderColor: 'var(--border-hairline)'}}
          >
            <div className="px-3 mb-2 flex items-center justify-between">
              <span className="text-xs font-medium" style={{color: 'var(--text-muted)'}}>
                {t.tagsHeader}
              </span>
              {selectedTag && (
                <button
                  type="button"
                  onClick={() => onSelectTag(null)}
                  className="text-xs hover:underline"
                  style={{color: 'var(--text-secondary)'}}
                >
                  {t.clear}
                </button>
              )}
            </div>
            <div className="space-y-0.5 max-h-[26vh] overflow-y-auto">
              {tagCounts.map(({tag, count}) => {
                const active = selectedTag === tag;
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => {
                      onSelectTag(active ? null : tag);
                      if (isMobileDrawer) onCloseMobile();
                    }}
                    className="w-full h-9 px-3 rounded-lg flex items-center justify-between text-[13px] transition-colors whitespace-nowrap"
                    style={{
                      backgroundColor: active ? 'var(--bg-elevated)' : 'transparent',
                      color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
                      fontWeight: active ? 500 : 400,
                    }}
                  >
                    <span className="flex items-center gap-2 truncate">
                      <Hash className="w-3.5 h-3.5 shrink-0" style={{color: 'var(--text-muted)'}} />
                      <span className="truncate">{tag}</span>
                    </span>
                    <span
                      className="font-mono text-[11px] tabular-nums shrink-0 ml-2"
                      style={{color: 'var(--text-muted)'}}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Workspace Controls: Theme, Layout, Language */}
      <div
        className="pt-4 border-t space-y-3.5 shrink-0"
        style={{borderColor: 'var(--border-hairline)'}}
      >
        {/* Theme Selector */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between px-1">
            <span className="text-[11px] font-medium" style={{color: 'var(--text-muted)'}}>
              {t.themeLabel}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {themeOptions.map((opt) => {
              const active = themePreset === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeThemePreset(opt.id)}
                  title={opt.label}
                  className="py-1.5 px-2 rounded-lg border text-[11px] font-medium flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                  style={{
                    backgroundColor: active ? 'var(--bg-elevated)' : 'transparent',
                    borderColor: active ? 'var(--border-strong)' : 'var(--border-hairline)',
                    color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
                  }}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full border shrink-0"
                    style={{
                      backgroundColor: opt.bgHex,
                      borderColor: 'rgba(128,128,128,0.45)',
                    }}
                  />
                  <span className="truncate">{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Layout Selector */}
        <div className="space-y-1.5">
          <span className="block px-1 text-[11px] font-medium" style={{color: 'var(--text-muted)'}}>
            {t.layoutLabel}
          </span>
          <div
            className="grid grid-cols-3 gap-1 p-1 rounded-lg"
            style={{backgroundColor: 'var(--bg-surface)'}}
          >
            {viewOptions.map((opt) => {
              const active = viewMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeViewMode(opt.id)}
                  title={opt.label}
                  className="py-1.5 px-1.5 rounded-md text-[11px] font-medium flex items-center justify-center gap-1 transition-colors whitespace-nowrap"
                  style={{
                    backgroundColor: active ? 'var(--accent-bg)' : 'transparent',
                    color: active ? 'var(--accent-fg)' : 'var(--text-secondary)',
                  }}
                >
                  {opt.icon}
                  <span className="truncate">{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Language Switcher */}
        <div className="space-y-1.5">
          <span className="block px-1 text-[11px] font-medium" style={{color: 'var(--text-muted)'}}>
            {t.languageLabel}
          </span>
          <div
            className="grid grid-cols-2 gap-1 p-1 rounded-lg"
            style={{backgroundColor: 'var(--bg-surface)'}}
          >
            <button
              type="button"
              onClick={() => onChangeLanguage('en')}
              className="py-1.5 px-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap"
              style={{
                backgroundColor: language === 'en' ? 'var(--accent-bg)' : 'transparent',
                color: language === 'en' ? 'var(--accent-fg)' : 'var(--text-secondary)',
              }}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => onChangeLanguage('my')}
              className="py-1.5 px-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap"
              style={{
                backgroundColor: language === 'my' ? 'var(--accent-bg)' : 'transparent',
                color: language === 'my' ? 'var(--accent-fg)' : 'var(--text-secondary)',
              }}
            >
              မြန်မာ
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Collapsible Sidebar */}
      {open && (
        <aside
          className="w-60 shrink-0 hidden md:block py-6 pr-4 sticky top-16 h-[calc(100vh-4rem)]"
          aria-label="Workspace sidebar"
        >
          {sidebarContent(false)}
        </aside>
      )}

      {/* Mobile Slide-Over Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 md:hidden flex">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside
            className="relative z-10 w-72 max-w-[82vw] h-full border-r p-4 flex flex-col"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              borderColor: 'var(--border-strong)',
            }}
            aria-label="Mobile workspace sidebar"
          >
            <div className="flex items-center justify-between pb-4 mb-2 border-b" style={{borderColor: 'var(--border-hairline)'}}>
              <span className="font-display text-base font-semibold" style={{color: 'var(--text-primary)'}}>
                Mononote
              </span>
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Close sidebar"
                className="p-2 rounded-lg hover:bg-black/5 dark:hover:bg-white/5"
                style={{color: 'var(--text-muted)'}}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 min-h-0">{sidebarContent(true)}</div>
          </aside>
        </div>
      )}
    </>
  );
}
