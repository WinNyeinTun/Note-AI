import React, {useRef, useState} from 'react';
import {CheckSquare, FileText, Pin, Plus, Sparkles, X} from 'lucide-react';
import type {Translations} from '../i18n/translations';
import type {ChecklistItem} from '../types/note';

interface QuickNoteInputProps {
  onSaveNote: (
    payload: {
      title: string;
      content: string;
      checklist: ChecklistItem[];
      isChecklistMode: boolean;
      pinned: boolean;
    },
    useAI: boolean
  ) => void;
  t: Translations;
}

export function QuickNoteInput({onSaveNote, t}: QuickNoteInputProps) {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [isChecklistMode, setIsChecklistMode] = useState(false);
  const [checklist, setChecklist] = useState<ChecklistItem[]>([
    {id: crypto.randomUUID(), text: '', done: false},
  ]);
  const [pinned, setPinned] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const hasContent =
    title.trim().length > 0 ||
    (!isChecklistMode && content.trim().length > 0) ||
    (isChecklistMode && checklist.some((item) => item.text.trim().length > 0));

  const resetForm = () => {
    setTitle('');
    setContent('');
    setIsChecklistMode(false);
    setChecklist([{id: crypto.randomUUID(), text: '', done: false}]);
    setPinned(false);
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const handleSave = (useAI: boolean) => {
    if (!hasContent) return;
    const cleanChecklist = isChecklistMode
      ? checklist.filter((item) => item.text.trim().length > 0).map((i) => ({...i, text: i.text.trim()}))
      : [];

    onSaveNote(
      {
        title: title.trim(),
        content: isChecklistMode ? '' : content.trim(),
        checklist: cleanChecklist,
        isChecklistMode,
        pinned,
      },
      useAI
    );
    resetForm();
  };

  const handleTextareaChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setContent(e.target.value);
    const el = e.target;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 260)}px`;
  };

  const handleToggleChecklistMode = () => {
    if (!isChecklistMode) {
      const lines = content
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);
      setChecklist(
        lines.length > 0
          ? lines.map((text) => ({id: crypto.randomUUID(), text, done: false}))
          : [{id: crypto.randomUUID(), text: '', done: false}]
      );
      setIsChecklistMode(true);
    } else {
      const text = checklist
        .map((item) => item.text.trim())
        .filter(Boolean)
        .join('\n');
      setContent(text);
      setIsChecklistMode(false);
    }
  };

  const updateChecklistItem = (id: string, patch: Partial<ChecklistItem>) => {
    setChecklist((prev) => prev.map((item) => (item.id === id ? {...item, ...patch} : item)));
  };

  const addChecklistRow = (afterId?: string) => {
    const newItem: ChecklistItem = {id: crypto.randomUUID(), text: '', done: false};
    setChecklist((prev) => {
      if (!afterId) return [...prev, newItem];
      const idx = prev.findIndex((i) => i.id === afterId);
      if (idx === -1) return [...prev, newItem];
      const next = [...prev];
      next.splice(idx + 1, 0, newItem);
      return next;
    });
  };

  const removeChecklistRow = (id: string) => {
    setChecklist((prev) => {
      const next = prev.filter((i) => i.id !== id);
      return next.length > 0 ? next : [{id: crypto.randomUUID(), text: '', done: false}];
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      handleSave(false);
    }
  };

  return (
    <div
      className="max-w-2xl mx-auto mb-8 rounded-xl border transition-colors"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-strong)',
      }}
      onKeyDown={handleKeyDown}
    >
      <div className="flex items-center gap-2 px-4 pt-3.5 pb-1.5">
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={t.titlePlaceholder}
          aria-label={t.titlePlaceholder}
          className="flex-1 min-w-0 bg-transparent font-display text-[15px] font-semibold focus:outline-none placeholder:text-[var(--text-muted)]"
          style={{color: 'var(--text-primary)'}}
        />
        <button
          type="button"
          onClick={handleToggleChecklistMode}
          title={isChecklistMode ? 'Switch to text note' : 'Switch to checklist'}
          aria-label={isChecklistMode ? 'Switch to text note' : 'Switch to checklist'}
          className="p-2 rounded-lg transition-colors hover:bg-black/5 dark:hover:bg-white/5 shrink-0"
          style={{color: isChecklistMode ? 'var(--text-primary)' : 'var(--text-muted)'}}
        >
          {isChecklistMode ? <FileText className="w-4 h-4" /> : <CheckSquare className="w-4 h-4" />}
        </button>
        <button
          type="button"
          onClick={() => setPinned((p) => !p)}
          title={pinned ? 'Unpin note' : 'Pin note'}
          aria-label={pinned ? 'Unpin note' : 'Pin note'}
          className="p-2 rounded-lg transition-colors hover:bg-black/5 dark:hover:bg-white/5 shrink-0"
          style={{color: pinned ? 'var(--text-primary)' : 'var(--text-muted)'}}
        >
          <Pin className={`w-4 h-4 ${pinned ? 'fill-current' : ''}`} />
        </button>
      </div>

      <div className="px-4 py-1.5">
        {!isChecklistMode ? (
          <textarea
            ref={textareaRef}
            rows={2}
            value={content}
            onChange={handleTextareaChange}
            placeholder={t.notePlaceholder}
            aria-label={t.notePlaceholder}
            className="w-full bg-transparent text-sm leading-relaxed resize-none focus:outline-none placeholder:text-[var(--text-muted)]"
            style={{color: 'var(--text-primary)'}}
          />
        ) : (
          <div className="space-y-1.5 py-1">
            {checklist.map((item) => (
              <div key={item.id} className="flex items-center gap-2.5 group">
                <input
                  type="checkbox"
                  checked={item.done}
                  onChange={(e) => updateChecklistItem(item.id, {done: e.target.checked})}
                  aria-label="Checklist item complete"
                  className="w-4 h-4 rounded accent-zinc-200 cursor-pointer shrink-0"
                />
                <input
                  type="text"
                  value={item.text}
                  onChange={(e) => updateChecklistItem(item.id, {text: e.target.value})}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addChecklistRow(item.id);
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
                  onClick={() => removeChecklistRow(item.id)}
                  aria-label="Remove item"
                  className="p-1 rounded opacity-50 hover:opacity-100 transition-opacity shrink-0"
                  style={{color: 'var(--text-muted)'}}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={() => addChecklistRow()}
              className="inline-flex items-center gap-1.5 pt-1 text-xs font-medium transition-opacity hover:opacity-80"
              style={{color: 'var(--text-secondary)'}}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t.addItem}</span>
            </button>
          </div>
        )}
      </div>

      <div
        className="px-4 py-2.5 mt-1 border-t flex items-center justify-between gap-3"
        style={{borderColor: 'var(--border-hairline)'}}
      >
        <span className="text-xs hidden sm:inline" style={{color: 'var(--text-muted)'}}>
          {t.quickSaveHint}
        </span>
        <div className="flex items-center gap-2 ml-auto">
          {hasContent && (
            <button
              type="button"
              onClick={resetForm}
              className="px-3 py-1.5 rounded-lg text-xs font-medium transition-colors hover:bg-black/5 dark:hover:bg-white/5 whitespace-nowrap shrink-0"
              style={{color: 'var(--text-secondary)'}}
            >
              {t.clear}
            </button>
          )}
          <button
            type="button"
            onClick={() => handleSave(true)}
            disabled={!hasContent}
            className="px-3 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors disabled:opacity-40 whitespace-nowrap shrink-0 hover:border-[var(--border-strong)]"
            style={{
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-primary)',
              backgroundColor: 'var(--bg-canvas)',
            }}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{t.saveWithAI}</span>
          </button>
          <button
            type="button"
            onClick={() => handleSave(false)}
            disabled={!hasContent}
            className="px-4 py-1.5 rounded-lg text-xs font-semibold transition-opacity disabled:opacity-35 whitespace-nowrap shrink-0"
            style={{
              backgroundColor: 'var(--accent-bg)',
              color: 'var(--accent-fg)',
            }}
          >
            {t.save}
          </button>
        </div>
      </div>
    </div>
  );
}
