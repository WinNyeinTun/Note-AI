import React, {useState} from 'react';
import {
  AlertCircle,
  ArrowRight,
  BookmarkPlus,
  Check,
  FileText,
  Loader2,
  Sparkles,
  X,
} from 'lucide-react';
import type {Translations} from '../i18n/translations';
import type {AskTurn, Note} from '../types/note';

interface AskAnswerPanelProps {
  turns: AskTurn[];
  matchedNotes: Note[];
  isLoading: boolean;
  error: string | null;
  onFollowUp: (question: string) => void;
  onSaveAsNote: (title: string, content: string) => void;
  onOpenNote: (note: Note) => void;
  onDismiss: () => void;
  t: Translations;
}

export function AskAnswerPanel({
  turns,
  matchedNotes,
  isLoading,
  error,
  onFollowUp,
  onSaveAsNote,
  onOpenNote,
  onDismiss,
  t,
}: AskAnswerPanelProps) {
  const [followUp, setFollowUp] = useState('');
  const [savedIndex, setSavedIndex] = useState<number | null>(null);

  if (!isLoading && turns.length === 0 && !error) return null;

  const latestUserQuestion =
    [...turns].reverse().find((turn) => turn.role === 'user')?.text || 'Ask Notes';

  const handleFollowUpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = followUp.trim();
    if (!trimmed || isLoading) return;
    setFollowUp('');
    onFollowUp(trimmed);
  };

  return (
    <section
      aria-live="polite"
      className="max-w-2xl mx-auto mb-6 rounded-xl border p-4 sm:p-5 transition-all"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-strong)',
      }}
    >
      <div className="flex items-start justify-between gap-4 mb-3">
        <div className="flex items-center gap-2 min-w-0">
          <Sparkles className="w-4 h-4 shrink-0" style={{color: 'var(--text-secondary)'}} />
          <p className="text-xs font-medium truncate" style={{color: 'var(--text-secondary)'}}>
            {latestUserQuestion}
          </p>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Close answer"
          className="p-1 rounded-md transition-colors hover:bg-black/5 dark:hover:bg-white/5 shrink-0"
          style={{color: 'var(--text-muted)'}}
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Conversation Turns */}
      <div className="space-y-3">
        {turns.map((turn, idx) => {
          if (turn.role === 'user') {
            if (idx === 0) return null;
            return (
              <div
                key={idx}
                className="pt-2.5 border-t text-xs font-medium"
                style={{borderColor: 'var(--border-hairline)', color: 'var(--text-secondary)'}}
              >
                {turn.text}
              </div>
            );
          }

          const precedingUser =
            turns
              .slice(0, idx)
              .reverse()
              .find((x) => x.role === 'user')?.text || 'AI Notes Digest';
          const isSaved = savedIndex === idx;

          return (
            <div key={idx} className="space-y-2">
              <p
                className="text-sm leading-relaxed whitespace-pre-wrap"
                style={{color: 'var(--text-primary)'}}
              >
                {turn.text}
              </p>
              <div className="flex items-center justify-end">
                <button
                  type="button"
                  onClick={() => {
                    onSaveAsNote(precedingUser.slice(0, 120), turn.text);
                    setSavedIndex(idx);
                    setTimeout(() => setSavedIndex(null), 2000);
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-md border transition-colors hover:border-[var(--border-strong)]"
                  style={{
                    borderColor: 'var(--border-hairline)',
                    color: isSaved ? 'var(--text-primary)' : 'var(--text-secondary)',
                  }}
                >
                  {isSaved ? (
                    <>
                      <Check className="w-3 h-3" />
                      <span>{t.savedAsNote}</span>
                    </>
                  ) : (
                    <>
                      <BookmarkPlus className="w-3 h-3" />
                      <span>{t.saveAsNote}</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          );
        })}

        {isLoading && (
          <div
            className="flex items-center gap-2.5 py-1.5 text-sm"
            style={{color: 'var(--text-secondary)'}}
          >
            <Loader2 className="w-4 h-4 animate-spin shrink-0" />
            <span>{t.askReading}</span>
          </div>
        )}

        {error && (
          <div className="flex items-start gap-2.5 py-1 text-sm text-red-400">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {/* Referenced Notes */}
      {!isLoading && !error && matchedNotes.length > 0 && (
        <div
          className="mt-3 pt-3 border-t flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs"
          style={{borderColor: 'var(--border-hairline)', color: 'var(--text-muted)'}}
        >
          <span>{t.referencedNotes}</span>
          {matchedNotes.map((note) => (
            <button
              key={note.id}
              type="button"
              onClick={() => onOpenNote(note)}
              className="inline-flex items-center gap-1.5 hover:underline font-medium transition-colors"
              style={{color: 'var(--text-primary)'}}
            >
              <FileText className="w-3 h-3" style={{color: 'var(--text-muted)'}} />
              <span className="truncate max-w-[180px]">{note.title || t.untitled}</span>
            </button>
          ))}
        </div>
      )}

      {/* Compact Inline Follow-Up Input */}
      {turns.some((turn) => turn.role === 'assistant') && (
        <form
          onSubmit={handleFollowUpSubmit}
          className="mt-3 pt-3 border-t flex items-center gap-2"
          style={{borderColor: 'var(--border-hairline)'}}
        >
          <input
            type="text"
            value={followUp}
            onChange={(e) => setFollowUp(e.target.value)}
            placeholder={t.followUpPlaceholder}
            className="flex-1 min-w-0 bg-transparent text-xs px-2 py-1.5 rounded-md border focus:outline-none focus:border-[var(--border-strong)] placeholder:text-[var(--text-muted)]"
            style={{
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-primary)',
            }}
          />
          <button
            type="submit"
            disabled={isLoading || !followUp.trim()}
            className="h-7 px-3 rounded-md text-xs font-medium inline-flex items-center gap-1 transition-opacity disabled:opacity-40 whitespace-nowrap shrink-0"
            style={{
              backgroundColor: 'var(--accent-bg)',
              color: 'var(--accent-fg)',
            }}
          >
            <span>{t.sendFollowUp}</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </form>
      )}
    </section>
  );
}
