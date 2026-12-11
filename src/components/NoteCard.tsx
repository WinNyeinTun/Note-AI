import React, {useState} from 'react';
import {
  Archive,
  ArchiveRestore,
  Check,
  Copy,
  Loader2,
  Pin,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {Translations} from '../i18n/translations';
import type {Note, ViewMode} from '../types/note';

interface NoteCardProps {
  note: Note;
  viewMode: ViewMode;
  highlighted?: boolean;
  isOrganizing?: boolean;
  onOpen: (note: Note) => void;
  onTogglePin: (id: string) => void;
  onToggleArchive: (id: string) => void;
  onDelete: (id: string) => void;
  onToggleChecklistItem: (noteId: string, itemId: string) => void;
  onOrganizeAI: (note: Note) => void;
  onSelectTag: (tag: string) => void;
  t: Translations;
}

function formatShortDate(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleDateString(undefined, {month: 'short', day: 'numeric'});
}

export function NoteCard({
  note,
  viewMode,
  highlighted = false,
  isOrganizing = false,
  onOpen,
  onTogglePin,
  onToggleArchive,
  onDelete,
  onToggleChecklistItem,
  onOrganizeAI,
  onSelectTag,
  t,
}: NoteCardProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    const checklistText = note.checklist
      .map((item) => `[${item.done ? 'x' : ' '}] ${item.text}`)
      .join('\n');
    const fullText = [note.title, note.content, checklistText].filter(Boolean).join('\n\n');
    navigator.clipboard.writeText(fullText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const visibleChecklist =
    viewMode === 'compact' ? note.checklist.slice(0, 4) : note.checklist.slice(0, 8);
  const remainingChecklistCount = note.checklist.length - visibleChecklist.length;

  return (
    <article
      onClick={() => onOpen(note)}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen(note);
        }
      }}
      className={`group relative rounded-xl border transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-1 ${
        viewMode === 'compact' ? 'p-3.5' : 'p-4'
      } ${viewMode === 'grid' ? 'break-inside-avoid mb-4' : ''}`}
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: highlighted ? 'var(--text-primary)' : 'var(--border-hairline)',
      }}
    >
      <div className="flex items-start justify-between gap-2 mb-1.5">
        {note.title ? (
          <h3
            className="font-display text-[15px] font-semibold leading-snug break-words min-w-0"
            style={{color: 'var(--text-primary)'}}
          >
            {note.title}
          </h3>
        ) : (
          <span className="text-xs italic" style={{color: 'var(--text-muted)'}}>
            {t.untitled}
          </span>
        )}

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onTogglePin(note.id);
          }}
          aria-label={note.pinned ? 'Unpin note' : 'Pin note'}
          title={note.pinned ? 'Unpin' : 'Pin'}
          className={`p-1.5 -mr-1.5 -mt-1.5 rounded-lg transition-opacity shrink-0 hover:bg-black/5 dark:hover:bg-white/5 ${
            note.pinned ? 'opacity-100' : 'opacity-100 sm:opacity-0 sm:group-hover:opacity-100'
          }`}
          style={{color: note.pinned ? 'var(--text-primary)' : 'var(--text-muted)'}}
        >
          <Pin className={`w-3.5 h-3.5 ${note.pinned ? 'fill-current' : ''}`} />
        </button>
      </div>

      {note.summary && (
        <p className="text-xs leading-relaxed mb-2.5" style={{color: 'var(--text-secondary)'}}>
          {note.summary}
        </p>
      )}

      {note.content && (
        <p
          className={`text-sm leading-relaxed whitespace-pre-wrap break-words ${
            viewMode === 'compact'
              ? 'line-clamp-4'
              : viewMode === 'grid'
                ? 'line-clamp-[10]'
                : ''
          }`}
          style={{color: 'var(--text-primary)'}}
        >
          {note.content}
        </p>
      )}

      {note.checklist.length > 0 && (
        <div className={`space-y-1.5 ${note.content ? 'mt-3' : 'mt-1'}`}>
          {visibleChecklist.map((item) => (
            <label
              key={item.id}
              onClick={(e) => e.stopPropagation()}
              className="flex items-start gap-2.5 text-sm cursor-pointer select-none"
            >
              <input
                type="checkbox"
                checked={item.done}
                onChange={() => onToggleChecklistItem(note.id, item.id)}
                className="mt-0.5 w-3.5 h-3.5 rounded accent-zinc-200 cursor-pointer shrink-0"
              />
              <span
                className={`leading-snug break-words ${item.done ? 'line-through opacity-50' : ''}`}
                style={{color: 'var(--text-primary)'}}
              >
                {item.text}
              </span>
            </label>
          ))}
          {remainingChecklistCount > 0 && (
            <p className="text-xs pt-0.5 tabular-nums" style={{color: 'var(--text-muted)'}}>
              {t.moreItems(remainingChecklistCount)}
            </p>
          )}
        </div>
      )}

      <div
        className="mt-3.5 pt-2.5 border-t flex items-center justify-between gap-2"
        style={{borderColor: 'var(--border-hairline)'}}
      >
        <div
          className="flex items-center flex-wrap gap-x-1.5 gap-y-0.5 text-xs min-w-0"
          style={{color: 'var(--text-muted)'}}
        >
          <span className="font-mono text-[11px] tabular-nums shrink-0">
            {formatShortDate(note.updatedAt)}
          </span>
          {note.tags.length > 0 && <span aria-hidden="true">·</span>}
          {note.tags.slice(0, 3).map((tag, idx) => (
            <React.Fragment key={tag}>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectTag(tag);
                }}
                className="hover:underline truncate max-w-[90px]"
                style={{color: 'var(--text-secondary)'}}
              >
                #{tag}
              </button>
              {idx < Math.min(note.tags.length, 3) - 1 && <span aria-hidden="true">·</span>}
            </React.Fragment>
          ))}
        </div>

        <div
          className={`flex items-center gap-0.5 shrink-0 transition-opacity ${
            isOrganizing ? 'opacity-100' : 'opacity-100 sm:opacity-0 sm:group-hover:opacity-100'
          }`}
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOrganizeAI(note);
            }}
            disabled={isOrganizing}
            title="Auto-tag, summarize, or extract checklist with AI"
            aria-label="Organize with AI"
            className="p-1.5 rounded-md transition-colors hover:bg-black/5 dark:hover:bg-white/5 disabled:opacity-60"
            style={{color: 'var(--text-secondary)'}}
          >
            {isOrganizing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={handleCopy}
            title="Copy note"
            aria-label="Copy note"
            className="p-1.5 rounded-md transition-colors hover:bg-black/5 dark:hover:bg-white/5"
            style={{color: 'var(--text-muted)'}}
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleArchive(note.id);
            }}
            title={note.archived ? 'Unarchive note' : 'Archive note'}
            aria-label={note.archived ? 'Unarchive note' : 'Archive note'}
            className="p-1.5 rounded-md transition-colors hover:bg-black/5 dark:hover:bg-white/5"
            style={{color: 'var(--text-muted)'}}
          >
            {note.archived ? (
              <ArchiveRestore className="w-3.5 h-3.5" />
            ) : (
              <Archive className="w-3.5 h-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDelete(note.id);
            }}
            title="Delete note"
            aria-label="Delete note"
            className="p-1.5 rounded-md transition-colors hover:bg-black/5 dark:hover:bg-white/5 hover:text-red-400"
            style={{color: 'var(--text-muted)'}}
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </article>
  );
}
