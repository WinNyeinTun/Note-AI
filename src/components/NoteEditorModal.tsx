import React, {useEffect, useState} from 'react';
import {
  Archive,
  ArchiveRestore,
  CheckSquare,
  FileText,
  Languages,
  ListChecks,
  Loader2,
  Pin,
  Plus,
  Server,
  Sparkles,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import type {Translations} from '../i18n/translations';
import {organizeNoteWithAI, transformNoteWithAI} from '../services/aiService';
import {extractNodeUrisFromText} from '../services/galaxyService';
import type {ChecklistItem, Language, Note} from '../types/note';

interface NoteEditorModalProps {
  note: Note;
  onSave: (updated: Note) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
  onSyncToGalaxy?: (note: Note) => void;
  language: Language;
  t: Translations;
}

export function NoteEditorModal({
  note,
  onSave,
  onDelete,
  onClose,
  onSyncToGalaxy,
  language,
  t,
}: NoteEditorModalProps) {
  const [title, setTitle] = useState(note.title);
  const [content, setContent] = useState(note.content);
  const [checklist, setChecklist] = useState<ChecklistItem[]>(note.checklist);
  const [isChecklistMode, setIsChecklistMode] = useState(note.isChecklistMode);
  const [tags, setTags] = useState<string[]>(note.tags);
  const [tagInput, setTagInput] = useState('');
  const [summary, setSummary] = useState(note.summary ?? '');
  const [pinned, setPinned] = useState(note.pinned);
  const [archived, setArchived] = useState(note.archived);
  const [aiBusy, setAiBusy] = useState<'full' | 'checklist' | 'polish' | 'translate' | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  const buildUpdatedNote = (): Note => ({
    ...note,
    title: title.trim(),
    content: content.trim(),
    checklist: checklist
      .filter((i) => i.text.trim().length > 0)
      .map((i) => ({...i, text: i.text.trim()})),
    isChecklistMode,
    tags,
    summary: summary.trim() || undefined,
    pinned,
    archived,
    updatedAt: new Date().toISOString(),
  });

  const handleDone = () => {
    onSave(buildUpdatedNote());
    onClose();
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onSave(buildUpdatedNote());
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const handleAddTag = () => {
    const cleaned = tagInput.replace(/^#+/, '').trim().toLowerCase();
    if (cleaned && !tags.includes(cleaned)) {
      setTags((prev) => [...prev, cleaned]);
    }
    setTagInput('');
  };

  const handleToggleChecklistMode = () => {
    if (!isChecklistMode) {
      if (checklist.length === 0) {
        const lines = content
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean);
        setChecklist(
          lines.length > 0
            ? lines.map((text) => ({id: crypto.randomUUID(), text, done: false}))
            : [{id: crypto.randomUUID(), text: '', done: false}]
        );
        setContent('');
      }
      setIsChecklistMode(true);
    } else {
      if (!content.trim() && checklist.length > 0) {
        setContent(
          checklist
            .map((i) => i.text.trim())
            .filter(Boolean)
            .join('\n')
        );
        setChecklist([]);
      }
      setIsChecklistMode(false);
    }
  };

  const handleRunAI = async (mode: 'full' | 'checklist') => {
    setAiBusy(mode);
    setAiError(null);
    try {
      const result = await organizeNoteWithAI({
        title,
        content,
        checklist,
        mode,
      });

      if (result.tags.length > 0) {
        setTags((prev) => Array.from(new Set([...prev, ...result.tags])).slice(0, 6));
      }
      if (result.summary && mode === 'full') {
        setSummary(result.summary);
      }
      if (result.suggestedChecklist.length > 0) {
        const newItems = result.suggestedChecklist.map((text) => ({
          id: crypto.randomUUID(),
          text,
          done: false,
        }));
        setChecklist((prev) => (prev.length > 0 ? [...prev, ...newItems] : newItems));
        setIsChecklistMode(true);
      }
    } catch (err) {
      setAiError((err as Error).message || 'AI organization failed.');
    } finally {
      setAiBusy(null);
    }
  };

  const handleTransform = async (action: 'polish' | 'translate_my' | 'translate_en') => {
    if (!title.trim() && !content.trim()) return;
    setAiBusy(action === 'polish' ? 'polish' : 'translate');
    setAiError(null);
    try {
      const result = await transformNoteWithAI({
        title,
        content,
        action,
      });
      if (title.trim() && result.title) {
        setTitle(result.title);
      }
      if (result.content) {
        setContent(result.content);
      }
    } catch (err) {
      setAiError((err as Error).message || 'AI transform failed.');
    } finally {
      setAiBusy(null);
    }
  };

  const hasBurmeseChars = /[\u1000-\u109F]/.test(`${title} ${content}`);
  const translateTarget: 'translate_en' | 'translate_my' = hasBurmeseChars
    ? 'translate_en'
    : 'translate_my';
  const hasNodeUris =
    extractNodeUrisFromText(
      [title, content, ...checklist.map((i) => i.text)].join('\n')
    ).length > 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
      onClick={handleDone}
      role="dialog"
      aria-modal="true"
      aria-label="Edit note"
    >
      <div
        className="w-full max-w-2xl max-h-[88vh] rounded-2xl border flex flex-col overflow-hidden shadow-2xl"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border-strong)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 pt-4 pb-2 flex items-center justify-between gap-3">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t.titlePlaceholder}
            className="flex-1 min-w-0 bg-transparent font-display text-lg font-semibold focus:outline-none placeholder:text-[var(--text-muted)]"
            style={{color: 'var(--text-primary)'}}
          />
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setPinned((p) => !p)}
              title={pinned ? 'Unpin' : 'Pin'}
              className="p-2 rounded-lg transition-colors hover:bg-black/5 dark:hover:bg-white/5"
              style={{color: pinned ? 'var(--text-primary)' : 'var(--text-muted)'}}
            >
              <Pin className={`w-4 h-4 ${pinned ? 'fill-current' : ''}`} />
            </button>
            <button
              type="button"
              onClick={handleDone}
              aria-label="Close modal"
              className="p-2 rounded-lg transition-colors hover:bg-black/5 dark:hover:bg-white/5"
              style={{color: 'var(--text-muted)'}}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="px-5 py-2 overflow-y-auto space-y-4 flex-1">
          {summary && (
            <div
              className="pb-3 border-b flex items-start justify-between gap-3"
              style={{borderColor: 'var(--border-hairline)'}}
            >
              <div className="space-y-0.5 min-w-0">
                <span className="text-[11px] font-medium" style={{color: 'var(--text-muted)'}}>
                  {t.aiSummaryLabel}
                </span>
                <p className="text-xs leading-relaxed" style={{color: 'var(--text-secondary)'}}>
                  {summary}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSummary('')}
                aria-label="Remove summary"
                className="p-1 rounded opacity-60 hover:opacity-100 shrink-0"
                style={{color: 'var(--text-muted)'}}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <textarea
            rows={isChecklistMode && !content ? 2 : 6}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder={isChecklistMode ? t.optionalDetailsPlaceholder : t.writeNotePlaceholder}
            className="w-full bg-transparent text-sm leading-relaxed resize-y focus:outline-none placeholder:text-[var(--text-muted)]"
            style={{color: 'var(--text-primary)'}}
          />

          {(isChecklistMode || checklist.length > 0) && (
            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium" style={{color: 'var(--text-muted)'}}>
                  {t.checklistLabel}
                </span>
              </div>
              {checklist.map((item) => (
                <div key={item.id} className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={item.done}
                    onChange={(e) =>
                      setChecklist((prev) =>
                        prev.map((i) => (i.id === item.id ? {...i, done: e.target.checked} : i))
                      )
                    }
                    className="w-4 h-4 rounded accent-zinc-200 cursor-pointer shrink-0"
                  />
                  <input
                    type="text"
                    value={item.text}
                    onChange={(e) =>
                      setChecklist((prev) =>
                        prev.map((i) => (i.id === item.id ? {...i, text: e.target.value} : i))
                      )
                    }
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        setChecklist((prev) => [
                          ...prev,
                          {id: crypto.randomUUID(), text: '', done: false},
                        ]);
                      }
                    }}
                    placeholder={t.listItemPlaceholder}
                    className={`flex-1 min-w-0 bg-transparent text-sm focus:outline-none placeholder:text-[var(--text-muted)] ${
                      item.done ? 'line-through opacity-55' : ''
                    }`}
                    style={{color: 'var(--text-primary)'}}
                  />
                  <button
                    type="button"
                    onClick={() => setChecklist((prev) => prev.filter((i) => i.id !== item.id))}
                    aria-label="Remove item"
                    className="p-1 rounded opacity-50 hover:opacity-100 shrink-0"
                    style={{color: 'var(--text-muted)'}}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() =>
                  setChecklist((prev) => [...prev, {id: crypto.randomUUID(), text: '', done: false}])
                }
                className="inline-flex items-center gap-1.5 text-xs font-medium hover:opacity-80"
                style={{color: 'var(--text-secondary)'}}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t.addItem}</span>
              </button>
            </div>
          )}

          <div
            className="pt-3 border-t flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs"
            style={{borderColor: 'var(--border-hairline)'}}
          >
            <span style={{color: 'var(--text-muted)'}}>{t.tagsLabel}</span>
            {tags.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1"
                style={{color: 'var(--text-secondary)'}}
              >
                <span>#{tag}</span>
                <button
                  type="button"
                  onClick={() => setTags((prev) => prev.filter((tItem) => tItem !== tag))}
                  aria-label={`Remove tag ${tag}`}
                  className="opacity-60 hover:opacity-100"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
            <input
              type="text"
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ',') {
                  e.preventDefault();
                  handleAddTag();
                }
              }}
              onBlur={handleAddTag}
              placeholder={t.addTagPlaceholder}
              className="w-28 bg-transparent text-xs focus:outline-none placeholder:text-[var(--text-muted)]"
              style={{color: 'var(--text-primary)'}}
            />
          </div>

          {aiError && <p className="text-xs text-red-400">{aiError}</p>}
        </div>

        <div
          className="px-5 py-3 border-t flex flex-wrap items-center justify-between gap-2"
          style={{borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)'}}
        >
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleRunAI('full')}
              disabled={aiBusy !== null}
              className="px-2.5 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors disabled:opacity-50 whitespace-nowrap"
              style={{
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-primary)',
                backgroundColor: 'var(--bg-canvas)',
              }}
            >
              {aiBusy === 'full' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              <span>{t.autoTagSummarize}</span>
            </button>

            <button
              type="button"
              onClick={() => handleRunAI('checklist')}
              disabled={aiBusy !== null}
              className="px-2.5 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors disabled:opacity-50 whitespace-nowrap"
              style={{
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-secondary)',
                backgroundColor: 'var(--bg-canvas)',
              }}
            >
              {aiBusy === 'checklist' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <ListChecks className="w-3.5 h-3.5" />
              )}
              <span>{t.extractChecklist}</span>
            </button>

            <button
              type="button"
              onClick={() => handleTransform('polish')}
              disabled={aiBusy !== null || (!title.trim() && !content.trim())}
              className="px-2.5 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors disabled:opacity-40 whitespace-nowrap"
              style={{
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-secondary)',
                backgroundColor: 'var(--bg-canvas)',
              }}
            >
              {aiBusy === 'polish' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Wand2 className="w-3.5 h-3.5" />
              )}
              <span>{t.polishText}</span>
            </button>

            <button
              type="button"
              onClick={() => handleTransform(translateTarget)}
              disabled={aiBusy !== null || (!title.trim() && !content.trim())}
              className="px-2.5 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors disabled:opacity-40 whitespace-nowrap"
              style={{
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-secondary)',
                backgroundColor: 'var(--bg-canvas)',
              }}
            >
              {aiBusy === 'translate' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Languages className="w-3.5 h-3.5" />
              )}
              <span>{hasBurmeseChars ? t.translateToEn : t.translateToMy}</span>
            </button>

            {hasNodeUris && onSyncToGalaxy && (
              <button
                type="button"
                onClick={() => {
                  const updated = buildUpdatedNote();
                  onSave(updated);
                  onClose();
                  onSyncToGalaxy(updated);
                }}
                className="px-2.5 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                style={{
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text-primary)',
                  backgroundColor: 'var(--bg-canvas)',
                }}
              >
                <Server className="w-3.5 h-3.5" />
                <span>{t.galaxySyncFromNote}</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleToggleChecklistMode}
              title={isChecklistMode ? 'Convert to text' : 'Convert to checklist'}
              className="p-2 rounded-lg transition-colors hover:bg-black/5 dark:hover:bg-white/5"
              style={{color: 'var(--text-muted)'}}
            >
              {isChecklistMode ? (
                <FileText className="w-4 h-4" />
              ) : (
                <CheckSquare className="w-4 h-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setArchived((a) => !a)}
              title={archived ? 'Unarchive' : 'Archive'}
              className="p-2 rounded-lg transition-colors hover:bg-black/5 dark:hover:bg-white/5"
              style={{color: 'var(--text-muted)'}}
            >
              {archived ? (
                <ArchiveRestore className="w-4 h-4" />
              ) : (
                <Archive className="w-4 h-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                onDelete(note.id);
                onClose();
              }}
              title="Delete note"
              className="p-2 rounded-lg transition-colors hover:bg-black/5 dark:hover:bg-white/5 hover:text-red-400"
              style={{color: 'var(--text-muted)'}}
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={handleDone}
            className="px-4 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0"
            style={{
              backgroundColor: 'var(--accent-bg)',
              color: 'var(--accent-fg)',
            }}
          >
            {t.done}
          </button>
        </div>
      </div>
    </div>
  );
}
