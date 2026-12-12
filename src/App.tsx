import React, {useEffect, useMemo, useRef, useState} from 'react';
import {onAuthStateChanged, type User} from 'firebase/auth';
import {AlertCircle, Check, WifiOff, X} from 'lucide-react';
import {AskAnswerPanel} from './components/AskAnswerPanel';
import {GalaxyNodesModal} from './components/GalaxyNodesModal';
import {NoteCard} from './components/NoteCard';
import {NoteEditorModal} from './components/NoteEditorModal';
import {QuickNoteInput} from './components/QuickNoteInput';
import {Sidebar} from './components/Sidebar';
import {TopBar} from './components/TopBar';
import {INITIAL_NOTES} from './data/initialNotes';
import {TRANSLATIONS} from './i18n/translations';
import {
  auth,
  signInWithGoogle,
  signOutUser,
  testFirestoreConnection,
} from './lib/firebase';
import {askNotesWithAI, organizeNoteWithAI} from './services/aiService';
import {
  createCloudNote,
  createGalaxySyncLog,
  deleteCloudNote,
  deleteGalaxySyncLog,
  ensureUserPreferences,
  migrateNotesBatchToCloud,
  sanitizeDocId,
  saveUserPreferences,
  subscribeGalaxyLogs,
  subscribeUserNotes,
  toggleCloudNoteChecklist,
  toggleCloudNotePinArchive,
  updateCloudNote,
  updateCloudNoteAI,
} from './services/firestoreNotes';
import type {
  AskTurn,
  ChecklistItem,
  GalaxySyncLog,
  Language,
  NavFilter,
  Note,
  SearchMode,
  ThemePreset,
  ViewMode,
} from './types/note';

const STORAGE_NOTES_KEY = 'mononote.notes.v1';
const STORAGE_THEME_KEY = 'mononote.theme.v1';
const STORAGE_VIEW_KEY = 'mononote.view.v1';
const STORAGE_LANG_KEY = 'mononote.lang.v1';

function loadLocalNotes(): Note[] {
  try {
    const raw = localStorage.getItem(STORAGE_NOTES_KEY);
    if (!raw) return INITIAL_NOTES;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : INITIAL_NOTES;
  } catch {
    return INITIAL_NOTES;
  }
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authBusy, setAuthBusy] = useState(false);
  const [cloudLoading, setCloudLoading] = useState(false);
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );

  const [localNotes, setLocalNotes] = useState<Note[]>(loadLocalNotes);
  const [cloudNotes, setCloudNotes] = useState<Note[]>([]);

  const [themePreset, setThemePreset] = useState<ThemePreset>(() => {
    const saved = localStorage.getItem(STORAGE_THEME_KEY);
    return saved === 'graphite' || saved === 'paper' || saved === 'obsidian' ? saved : 'obsidian';
  });
  const [viewMode, setViewMode] = useState<ViewMode>(() => {
    const saved = localStorage.getItem(STORAGE_VIEW_KEY);
    return saved === 'list' || saved === 'compact' || saved === 'grid' ? saved : 'grid';
  });
  const [language, setLanguage] = useState<Language>(() => {
    const saved = localStorage.getItem(STORAGE_LANG_KEY);
    return saved === 'my' || saved === 'en' ? saved : 'en';
  });

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [navFilter, setNavFilter] = useState<NavFilter>('all');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);

  const [searchMode, setSearchMode] = useState<SearchMode>('search');
  const [searchQuery, setSearchQuery] = useState('');

  const [askTurns, setAskTurns] = useState<AskTurn[]>([]);
  const [askMatchedIds, setAskMatchedIds] = useState<string[]>([]);
  const [isAsking, setIsAsking] = useState(false);
  const [askError, setAskError] = useState<string | null>(null);

  const [organizingIds, setOrganizingIds] = useState<Record<string, boolean>>({});
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [galaxyLogs, setGalaxyLogs] = useState<GalaxySyncLog[]>([]);
  const [galaxyModalOpen, setGalaxyModalOpen] = useState(false);
  const [galaxySourceNote, setGalaxySourceNote] = useState<Note | null>(null);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const localNotesRef = useRef<Note[]>(localNotes);
  localNotesRef.current = localNotes;

  const t = TRANSLATIONS[language];
  const notes = user ? cloudNotes : localNotes;

  useEffect(() => {
    void testFirestoreConnection().then((reachable) => {
      if (!reachable && typeof navigator !== 'undefined' && !navigator.onLine) {
        setIsOffline(true);
      }
    });

    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthLoading(false);
      if (!nextUser) {
        setCloudNotes([]);
        setGalaxyLogs([]);
        setCloudLoading(false);
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!user) return;
    let active = true;
    let migrationChecked = false;

    setCloudLoading(true);
    setGlobalError(null);

    const prefsPromise = ensureUserPreferences(user.uid, {themePreset, viewMode, language})
      .then((prefs) => {
        if (!active) return prefs;
        setThemePreset(prefs.themePreset);
        setViewMode(prefs.viewMode);
        setLanguage(prefs.language);
        return prefs;
      })
      .catch((err) => {
        if (active) {
          setGlobalError((err as Error).message || 'Unable to load workspace preferences.');
        }
        return {themePreset, viewMode, language};
      });

    const unsubNotes = subscribeUserNotes(
      user.uid,
      (loadedNotes) => {
        if (!active) return;
        setCloudNotes(loadedNotes);
        setCloudLoading(false);

        if (!migrationChecked) {
          migrationChecked = true;
          const migratedFlagKey = `mononote.migrated.${user.uid}`;
          if (!localStorage.getItem(migratedFlagKey)) {
            localStorage.setItem(migratedFlagKey, '1');
            const existingIds = new Set(loadedNotes.map((n) => n.id));
            const starterIds = new Set(INITIAL_NOTES.map((n) => n.id));
            const candidates = localNotesRef.current.filter((n) => {
              const safeId = sanitizeDocId(n.id);
              if (existingIds.has(safeId) || existingIds.has(n.id)) return false;
              return loadedNotes.length === 0 || !starterIds.has(n.id);
            });

            if (candidates.length > 0) {
              void prefsPromise
                .then((resolvedPrefs) =>
                  migrateNotesBatchToCloud(user.uid, candidates, resolvedPrefs)
                )
                .then((count) => {
                  if (active && count > 0) {
                    setSyncNotice(TRANSLATIONS[language].syncedLocalNotes(count));
                  }
                })
                .catch((err) => {
                  if (active) {
                    setGlobalError((err as Error).message || 'Failed to sync local notes.');
                  }
                });
            }
          }
        }
      },
      (err) => {
        if (!active) return;
        setCloudLoading(false);
        setGlobalError(err.message || 'Unable to sync notes from Firestore.');
      }
    );

    const unsubGalaxyLogs = subscribeGalaxyLogs(
      user.uid,
      (logs) => {
        if (!active) return;
        setGalaxyLogs(logs);
      },
      (err) => {
        if (!active) return;
        console.error('Galaxy logs subscription error:', err.message);
      }
    );

    return () => {
      active = false;
      unsubNotes();
      unsubGalaxyLogs();
    };
  }, [user]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_NOTES_KEY, JSON.stringify(localNotes));
    } catch {
      // Ignore storage quota errors silently
    }
  }, [localNotes]);

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', themePreset);
    if (themePreset === 'paper') {
      root.classList.remove('dark');
    } else {
      root.classList.add('dark');
    }
    localStorage.setItem(STORAGE_THEME_KEY, themePreset);
  }, [themePreset]);

  useEffect(() => {
    localStorage.setItem(STORAGE_VIEW_KEY, viewMode);
  }, [viewMode]);

  useEffect(() => {
    localStorage.setItem(STORAGE_LANG_KEY, language);
  }, [language]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        const target = e.target as HTMLElement | null;
        const isEditable =
          target?.tagName === 'INPUT' ||
          target?.tagName === 'TEXTAREA' ||
          target?.isContentEditable;
        if (!isEditable) {
          e.preventDefault();
          searchInputRef.current?.focus();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleToggleSidebar = () => {
    if (window.innerWidth < 768) {
      setMobileSidebarOpen((v) => !v);
    } else {
      setSidebarOpen((v) => !v);
    }
  };

  const handleSignIn = async () => {
    setAuthBusy(true);
    setGlobalError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const message = (err as {code?: string; message?: string})?.message || 'Sign-in failed.';
      if (!message.includes('popup-closed-by-user')) {
        setGlobalError(message);
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    setGlobalError(null);
    setSyncNotice(null);
    setEditingNoteId(null);
    try {
      await signOutUser();
    } catch (err) {
      setGlobalError((err as Error).message || 'Sign-out failed.');
    }
  };

  const persistPrefs = (nextTheme: ThemePreset, nextView: ViewMode, nextLang: Language) => {
    if (user) {
      void saveUserPreferences(user.uid, {
        themePreset: nextTheme,
        viewMode: nextView,
        language: nextLang,
      }).catch((err) => {
        setGlobalError((err as Error).message || 'Failed to save workspace preferences.');
      });
    }
  };

  const handleChangeThemePreset = (nextTheme: ThemePreset) => {
    setThemePreset(nextTheme);
    persistPrefs(nextTheme, viewMode, language);
  };

  const handleChangeViewMode = (nextView: ViewMode) => {
    setViewMode(nextView);
    persistPrefs(themePreset, nextView, language);
  };

  const handleChangeLanguage = (nextLang: Language) => {
    setLanguage(nextLang);
    persistPrefs(themePreset, viewMode, nextLang);
  };

  const runAIOrganization = async (targetNote: Note) => {
    setOrganizingIds((prev) => ({...prev, [targetNote.id]: true}));
    setGlobalError(null);
    try {
      const result = await organizeNoteWithAI({
        title: targetNote.title,
        content: targetNote.content,
        checklist: targetNote.checklist,
        mode: 'full',
      });

      const mergedTags = Array.from(new Set([...targetNote.tags, ...result.tags])).slice(0, 6);
      const nextChecklist =
        result.suggestedChecklist.length > 0 && targetNote.checklist.length === 0
          ? result.suggestedChecklist.map((text) => ({
              id: sanitizeDocId(`item-${crypto.randomUUID()}`),
              text,
              done: false,
            }))
          : targetNote.checklist;
      const nextSummary = result.summary || targetNote.summary || '';
      const nextChecklistMode = nextChecklist.length > 0 ? true : targetNote.isChecklistMode;
      const aiOrganizedAt = new Date().toISOString();

      if (user) {
        await updateCloudNoteAI(user.uid, targetNote.id, {
          tags: mergedTags,
          summary: nextSummary,
          checklist: nextChecklist,
          isChecklistMode: nextChecklistMode,
          aiOrganizedAt,
        });
      } else {
        setLocalNotes((prev) =>
          prev.map((n) =>
            n.id === targetNote.id
              ? {
                  ...n,
                  tags: mergedTags,
                  summary: nextSummary || undefined,
                  checklist: nextChecklist,
                  isChecklistMode: nextChecklistMode,
                  aiOrganizedAt,
                  updatedAt: aiOrganizedAt,
                }
              : n
          )
        );
      }
    } catch (err) {
      setGlobalError((err as Error).message || 'Failed to organize note with AI.');
    } finally {
      setOrganizingIds((prev) => {
        const next = {...prev};
        delete next[targetNote.id];
        return next;
      });
    }
  };

  const handleSaveQuickNote = (
    payload: {
      title: string;
      content: string;
      checklist: ChecklistItem[];
      isChecklistMode: boolean;
      pinned: boolean;
    },
    useAI: boolean
  ) => {
    const nowIso = new Date().toISOString();
    const newNote: Note = {
      id: sanitizeDocId(`note-${crypto.randomUUID()}`),
      title: payload.title,
      content: payload.content,
      checklist: payload.checklist.map((item) => ({
        ...item,
        id: sanitizeDocId(item.id),
      })),
      isChecklistMode: payload.isChecklistMode,
      tags: [],
      pinned: payload.pinned,
      archived: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    if (navFilter === 'archived') {
      setNavFilter('all');
    }

    if (user) {
      void createCloudNote(user.uid, newNote, {themePreset, viewMode, language})
        .then(() => {
          if (useAI) {
            void runAIOrganization(newNote);
          }
        })
        .catch((err) => {
          setGlobalError((err as Error).message || 'Failed to save note to cloud.');
        });
    } else {
      setLocalNotes((prev) => [newNote, ...prev]);
      if (useAI) {
        void runAIOrganization(newNote);
      }
    }
  };

  const handleUpdateNote = (updated: Note) => {
    if (user) {
      void updateCloudNote(user.uid, updated).catch((err) => {
        setGlobalError((err as Error).message || 'Failed to update note.');
      });
    } else {
      setLocalNotes((prev) => prev.map((n) => (n.id === updated.id ? updated : n)));
    }
  };

  const handleTogglePin = (id: string) => {
    const target = notes.find((n) => n.id === id);
    if (!target) return;
    if (user) {
      void toggleCloudNotePinArchive(user.uid, id, {
        pinned: !target.pinned,
        archived: target.archived,
      }).catch((err) => {
        setGlobalError((err as Error).message || 'Failed to update pin status.');
      });
    } else {
      setLocalNotes((prev) =>
        prev.map((n) =>
          n.id === id ? {...n, pinned: !n.pinned, updatedAt: new Date().toISOString()} : n
        )
      );
    }
  };

  const handleToggleArchive = (id: string) => {
    const target = notes.find((n) => n.id === id);
    if (!target) return;
    const nextArchived = !target.archived;
    const nextPinned = nextArchived ? false : target.pinned;
    if (user) {
      void toggleCloudNotePinArchive(user.uid, id, {
        pinned: nextPinned,
        archived: nextArchived,
      }).catch((err) => {
        setGlobalError((err as Error).message || 'Failed to update archive status.');
      });
    } else {
      setLocalNotes((prev) =>
        prev.map((n) =>
          n.id === id
            ? {
                ...n,
                archived: nextArchived,
                pinned: nextPinned,
                updatedAt: new Date().toISOString(),
              }
            : n
        )
      );
    }
  };

  const handleDeleteNote = (id: string) => {
    if (editingNoteId === id) setEditingNoteId(null);
    if (user) {
      void deleteCloudNote(user.uid, id).catch((err) => {
        setGlobalError((err as Error).message || 'Failed to delete note.');
      });
    } else {
      setLocalNotes((prev) => prev.filter((n) => n.id !== id));
    }
  };

  const handleToggleChecklistItem = (noteId: string, itemId: string) => {
    const target = notes.find((n) => n.id === noteId);
    if (!target) return;
    const nextChecklist = target.checklist.map((item) =>
      item.id === itemId ? {...item, done: !item.done} : item
    );
    if (user) {
      void toggleCloudNoteChecklist(user.uid, noteId, nextChecklist).catch((err) => {
        setGlobalError((err as Error).message || 'Failed to update checklist item.');
      });
    } else {
      setLocalNotes((prev) =>
        prev.map((n) =>
          n.id === noteId
            ? {
                ...n,
                checklist: nextChecklist,
                updatedAt: new Date().toISOString(),
              }
            : n
        )
      );
    }
  };

  const executeAskQuery = async (questionText: string, resetHistory: boolean) => {
    const q = questionText.trim();
    if (!q) return;

    const priorTurns = resetHistory ? [] : askTurns;
    setAskTurns([...priorTurns, {role: 'user', text: q}]);
    setAskError(null);
    if (resetHistory) {
      setAskMatchedIds([]);
    }
    setIsAsking(true);

    try {
      const searchableNotes = notes.filter((n) => !n.archived);
      const galaxyMemory = galaxyLogs.slice(0, 15).map((log) => {
        const dt = new Date(log.createdAt).toLocaleString();
        return `[${dt}] (${log.action}, ${log.nodeCount} nodes, sha ${log.commitSha.slice(0, 7) || 'n/a'}): ${log.summary}`;
      });
      const res = await askNotesWithAI({
        question: q,
        notes: searchableNotes.length > 0 ? searchableNotes : notes,
        history: priorTurns,
        galaxyMemory,
        language,
      });
      setAskTurns((prev) => [...prev, {role: 'assistant', text: res.answer}]);
      setAskMatchedIds(res.matchedNoteIds);
    } catch (err) {
      setAskError((err as Error).message || 'Unable to query notes right now.');
    } finally {
      setIsAsking(false);
    }
  };

  const handleAskSubmit = () => {
    void executeAskQuery(searchQuery, true);
  };

  const handleRunSmartDigest = (prompt: string) => {
    void executeAskQuery(prompt, true);
  };

  const handleFollowUp = (question: string) => {
    void executeAskQuery(question, false);
  };

  const handleSaveAskAsNote = (title: string, content: string) => {
    handleSaveQuickNote(
      {
        title,
        content,
        checklist: [],
        isChecklistMode: false,
        pinned: false,
      },
      false
    );
  };

  const handleClearAsk = () => {
    setAskTurns([]);
    setAskMatchedIds([]);
    setAskError(null);
  };

  const handleChangeSearchMode = (mode: SearchMode) => {
    setSearchMode(mode);
    if (mode === 'search') {
      handleClearAsk();
    }
    setTimeout(() => searchInputRef.current?.focus(), 0);
  };

  const counts = useMemo(() => {
    const active = notes.filter((n) => !n.archived);
    return {
      all: active.length,
      pinned: active.filter((n) => n.pinned).length,
      checklists: active.filter((n) => n.checklist.length > 0 || n.isChecklistMode).length,
      archived: notes.filter((n) => n.archived).length,
    };
  }, [notes]);

  const tagCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const n of notes) {
      if (n.archived) continue;
      for (const tag of n.tags) {
        map.set(tag, (map.get(tag) ?? 0) + 1);
      }
    }
    return Array.from(map.entries())
      .map(([tag, count]) => ({tag, count}))
      .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
  }, [notes]);

  const filteredNotes = useMemo(() => {
    const keyword = searchMode === 'search' ? searchQuery.trim().toLowerCase() : '';

    return notes.filter((note) => {
      if (navFilter === 'archived') {
        if (!note.archived) return false;
      } else {
        if (note.archived) return false;
        if (navFilter === 'pinned' && !note.pinned) return false;
        if (navFilter === 'checklists' && note.checklist.length === 0 && !note.isChecklistMode) {
          return false;
        }
      }

      if (selectedTag && !note.tags.includes(selectedTag)) {
        return false;
      }

      if (keyword) {
        const inTitle = note.title.toLowerCase().includes(keyword);
        const inContent = note.content.toLowerCase().includes(keyword);
        const inSummary = (note.summary ?? '').toLowerCase().includes(keyword);
        const inTags = note.tags.some((tItem) => tItem.toLowerCase().includes(keyword));
        const inChecklist = note.checklist.some((c) => c.text.toLowerCase().includes(keyword));
        if (!inTitle && !inContent && !inSummary && !inTags && !inChecklist) {
          return false;
        }
      }

      return true;
    });
  }, [notes, navFilter, selectedTag, searchMode, searchQuery]);

  const pinnedNotes = useMemo(
    () => (navFilter === 'all' && !selectedTag ? filteredNotes.filter((n) => n.pinned) : []),
    [filteredNotes, navFilter, selectedTag]
  );

  const otherNotes = useMemo(
    () =>
      navFilter === 'all' && !selectedTag ? filteredNotes.filter((n) => !n.pinned) : filteredNotes,
    [filteredNotes, navFilter, selectedTag]
  );

  const matchedNotesForAsk = useMemo(
    () => notes.filter((n) => askMatchedIds.includes(n.id)),
    [notes, askMatchedIds]
  );

  const editingNote = useMemo(
    () => notes.find((n) => n.id === editingNoteId) ?? null,
    [notes, editingNoteId]
  );

  const gridContainerClass =
    viewMode === 'list'
      ? 'max-w-2xl mx-auto space-y-3'
      : viewMode === 'compact'
        ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3'
        : 'columns-1 sm:columns-2 lg:columns-3 gap-4';

  return (
    <div className="min-h-screen flex flex-col transition-colors duration-150">
      <TopBar
        sidebarOpen={sidebarOpen}
        onToggleSidebar={handleToggleSidebar}
        searchMode={searchMode}
        onChangeSearchMode={handleChangeSearchMode}
        searchQuery={searchQuery}
        onChangeSearchQuery={setSearchQuery}
        onAskSubmit={handleAskSubmit}
        isAsking={isAsking}
        themePreset={themePreset}
        searchInputRef={searchInputRef}
        user={user}
        authLoading={authLoading}
        authBusy={authBusy}
        isOffline={isOffline}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
        t={t}
      />

      <div className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 flex gap-6">
        <Sidebar
          open={sidebarOpen}
          mobileOpen={mobileSidebarOpen}
          onCloseMobile={() => setMobileSidebarOpen(false)}
          navFilter={navFilter}
          selectedTag={selectedTag}
          onSelectNav={setNavFilter}
          onSelectTag={setSelectedTag}
          onRunSmartDigest={handleRunSmartDigest}
          isAsking={isAsking}
          themePreset={themePreset}
          onChangeThemePreset={handleChangeThemePreset}
          viewMode={viewMode}
          onChangeViewMode={handleChangeViewMode}
          language={language}
          onChangeLanguage={handleChangeLanguage}
          counts={counts}
          tagCounts={tagCounts}
          onOpenGalaxyNodes={() => {
            setGalaxySourceNote(null);
            setGalaxyModalOpen(true);
          }}
          galaxyLogCount={galaxyLogs.length}
          t={t}
        />

        <main className="flex-1 min-w-0 py-6 sm:py-8">
          {/* Quiet Offline Notice (only when offline) */}
          {user && isOffline && (
            <div
              className="max-w-2xl mx-auto mb-4 rounded-xl border px-4 py-2.5 flex items-center gap-2.5 text-xs"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-secondary)',
              }}
            >
              <WifiOff className="w-3.5 h-3.5 shrink-0" />
              <span>{t.offlineBanner}</span>
            </div>
          )}

          {/* Quiet First-Login Migration Notice */}
          {syncNotice && (
            <div
              className="max-w-2xl mx-auto mb-4 rounded-xl border px-4 py-2.5 flex items-center justify-between gap-3 text-xs"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-secondary)',
              }}
            >
              <span className="flex items-center gap-2 min-w-0">
                <Check className="w-3.5 h-3.5 shrink-0" />
                <span>{syncNotice}</span>
              </span>
              <button
                type="button"
                onClick={() => setSyncNotice(null)}
                aria-label="Dismiss notice"
                className="p-1 rounded hover:bg-white/5 shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Ask Notes Inline Answer & Follow-up Panel */}
          <AskAnswerPanel
            turns={askTurns}
            matchedNotes={matchedNotesForAsk}
            isLoading={isAsking}
            error={askError}
            onFollowUp={handleFollowUp}
            onSaveAsNote={handleSaveAskAsNote}
            onOpenNote={(note) => setEditingNoteId(note.id)}
            onDismiss={handleClearAsk}
            t={t}
          />

          {/* Error Banner */}
          {globalError && (
            <div
              className="max-w-2xl mx-auto mb-5 rounded-xl border px-4 py-3 flex items-center justify-between gap-3 text-xs text-red-400"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'rgba(248, 113, 113, 0.35)',
              }}
            >
              <span className="flex items-center gap-2 min-w-0">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span className="break-words">{globalError}</span>
              </span>
              <button
                type="button"
                onClick={() => setGlobalError(null)}
                aria-label="Dismiss error"
                className="p-1 rounded hover:bg-white/5 shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Default View: Immediate Keep-style Quick Input Box */}
          {navFilter !== 'archived' && <QuickNoteInput onSaveNote={handleSaveQuickNote} t={t} />}

          {/* Active Filter Heading when filtered by Tag or Search */}
          {(selectedTag || (searchMode === 'search' && searchQuery.trim())) && (
            <div className="mb-5 flex items-center justify-between gap-4">
              <p className="text-xs font-medium" style={{color: 'var(--text-secondary)'}}>
                {selectedTag
                  ? t.showingTag(selectedTag)
                  : t.searchResultsFor(searchQuery.trim())}
                <span className="ml-2 font-mono tabular-nums" style={{color: 'var(--text-muted)'}}>
                  ({filteredNotes.length})
                </span>
              </p>
              {selectedTag && (
                <button
                  type="button"
                  onClick={() => setSelectedTag(null)}
                  className="text-xs hover:underline"
                  style={{color: 'var(--text-secondary)'}}
                >
                  {t.clearFilter}
                </button>
              )}
            </div>
          )}

          {/* Cloud Loading Skeleton vs Empty State vs Note Grid */}
          {cloudLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {[0, 1, 2].map((idx) => (
                <div
                  key={idx}
                  className="h-36 rounded-xl border animate-pulse"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-hairline)',
                  }}
                />
              ))}
            </div>
          ) : filteredNotes.length === 0 ? (
            <div
              className="max-w-md mx-auto my-14 rounded-xl border p-8 text-center"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <p
                className="font-display text-sm font-semibold mb-1.5"
                style={{color: 'var(--text-primary)'}}
              >
                {navFilter === 'archived'
                  ? t.emptyArchiveTitle
                  : searchQuery.trim() || selectedTag
                    ? t.emptySearchTitle
                    : t.emptyNotesTitle}
              </p>
              <p className="text-xs leading-relaxed" style={{color: 'var(--text-muted)'}}>
                {navFilter === 'archived'
                  ? t.emptyArchiveDesc
                  : searchQuery.trim() || selectedTag
                    ? t.emptySearchDesc
                    : t.emptyNotesDesc}
              </p>
            </div>
          ) : (
            <div className="space-y-8">
              {pinnedNotes.length > 0 && (
                <section aria-label={t.pinnedSection}>
                  <h2 className="text-xs font-medium mb-3" style={{color: 'var(--text-muted)'}}>
                    {t.pinnedSection}
                  </h2>
                  <div className={gridContainerClass}>
                    {pinnedNotes.map((note) => (
                      <NoteCard
                        key={note.id}
                        note={note}
                        viewMode={viewMode}
                        highlighted={askMatchedIds.includes(note.id)}
                        isOrganizing={Boolean(organizingIds[note.id])}
                        onOpen={(n) => setEditingNoteId(n.id)}
                        onTogglePin={handleTogglePin}
                        onToggleArchive={handleToggleArchive}
                        onDelete={handleDeleteNote}
                        onToggleChecklistItem={handleToggleChecklistItem}
                        onOrganizeAI={runAIOrganization}
                        onSelectTag={(tag) => setSelectedTag((cur) => (cur === tag ? null : tag))}
                        t={t}
                      />
                    ))}
                  </div>
                </section>
              )}

              {otherNotes.length > 0 && (
                <section aria-label={t.othersSection}>
                  {pinnedNotes.length > 0 && (
                    <h2 className="text-xs font-medium mb-3" style={{color: 'var(--text-muted)'}}>
                      {t.othersSection}
                    </h2>
                  )}
                  <div className={gridContainerClass}>
                    {otherNotes.map((note) => (
                      <NoteCard
                        key={note.id}
                        note={note}
                        viewMode={viewMode}
                        highlighted={askMatchedIds.includes(note.id)}
                        isOrganizing={Boolean(organizingIds[note.id])}
                        onOpen={(n) => setEditingNoteId(n.id)}
                        onTogglePin={handleTogglePin}
                        onToggleArchive={handleToggleArchive}
                        onDelete={handleDeleteNote}
                        onToggleChecklistItem={handleToggleChecklistItem}
                        onOrganizeAI={runAIOrganization}
                        onSelectTag={(tag) => setSelectedTag((cur) => (cur === tag ? null : tag))}
                        t={t}
                      />
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}
        </main>
      </div>

      {editingNote && (
        <NoteEditorModal
          note={editingNote}
          onSave={handleUpdateNote}
          onDelete={handleDeleteNote}
          onClose={() => setEditingNoteId(null)}
          onSyncToGalaxy={(noteToSync) => {
            setGalaxySourceNote(noteToSync);
            setGalaxyModalOpen(true);
          }}
          language={language}
          t={t}
        />
      )}

      <GalaxyNodesModal
        open={galaxyModalOpen}
        onClose={() => {
          setGalaxyModalOpen(false);
          setGalaxySourceNote(null);
        }}
        user={user}
        onSignIn={handleSignIn}
        galaxyLogs={galaxyLogs}
        onRecordSyncLog={async (entry) => {
          if (!user) return;
          await createGalaxySyncLog(user.uid, entry, {themePreset, viewMode, language});
        }}
        onDeleteSyncLog={async (logId) => {
          if (!user) return;
          await deleteGalaxySyncLog(user.uid, logId);
        }}
        sourceNote={galaxySourceNote}
        language={language}
        t={t}
      />
    </div>
  );
}
