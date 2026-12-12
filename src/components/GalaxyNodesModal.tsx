import React, {useEffect, useMemo, useState} from 'react';
import type {User} from 'firebase/auth';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  ExternalLink,
  History,
  Loader2,
  Plus,
  RefreshCw,
  RotateCcw,
  Send,
  Server,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type {Translations} from '../i18n/translations';
import {
  aiEditGalaxyServers,
  extractNodeUrisFromText,
  fetchGalaxyServers,
  GALAXY_ADMIN_EMAIL,
  parseServerNodes,
  publishGalaxyServers,
} from '../services/galaxyService';
import type {GalaxySyncAction, GalaxySyncLog, Language, Note} from '../types/note';

interface GalaxyNodesModalProps {
  open: boolean;
  onClose: () => void;
  user: User | null;
  onSignIn: () => void;
  galaxyLogs: GalaxySyncLog[];
  onRecordSyncLog: (entry: Omit<GalaxySyncLog, 'createdAt'>) => Promise<void>;
  onDeleteSyncLog: (logId: string) => Promise<void>;
  sourceNote?: Note | null;
  language: Language;
  t: Translations;
}

type ModalTab = 'nodes' | 'raw' | 'memory';

export function GalaxyNodesModal({
  open,
  onClose,
  user,
  onSignIn,
  galaxyLogs,
  onRecordSyncLog,
  onDeleteSyncLog,
  sourceNote = null,
  language,
  t,
}: GalaxyNodesModalProps) {
  const [activeTab, setActiveTab] = useState<ModalTab>('nodes');
  const [loadingLive, setLoadingLive] = useState(false);
  const [liveContent, setLiveContent] = useState('');
  const [draftContent, setDraftContent] = useState('');
  const [liveSha, setLiveSha] = useState('');
  const [repoMeta, setRepoMeta] = useState({
    repo: 'proxzero/galaxy-subdomain',
    branch: 'main',
    path: 'servers.txt',
    htmlUrl: 'https://github.com/proxzero/galaxy-subdomain/blob/main/servers.txt',
    hasGithubToken: true,
  });

  const [aiInstruction, setAiInstruction] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiSummary, setAiSummary] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<GalaxySyncAction>('sync');
  const [commitMessage, setCommitMessage] = useState('');

  const [newUriInput, setNewUriInput] = useState('');
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const isAdminUser = Boolean(
    user?.email && user.email.trim().toLowerCase() === GALAXY_ADMIN_EMAIL.toLowerCase()
  );

  const noteUris = useMemo(() => {
    if (!sourceNote) return [];
    const combined = [
      sourceNote.title,
      sourceNote.content,
      ...sourceNote.checklist.map((c) => c.text),
    ].join('\n');
    return extractNodeUrisFromText(combined);
  }, [sourceNote]);

  const loadLiveServers = async () => {
    if (!user || !isAdminUser) return;
    setLoadingLive(true);
    setError(null);
    try {
      const res = await fetchGalaxyServers();
      setLiveContent(res.content);
      setDraftContent(res.content);
      setLiveSha(res.sha);
      setRepoMeta({
        repo: res.repo,
        branch: res.branch,
        path: res.path,
        htmlUrl: res.htmlUrl,
        hasGithubToken: res.hasGithubToken,
      });
      setAiSummary(null);
      setSuccessMsg(null);
    } catch (err) {
      setError((err as Error).message || 'Failed to load servers.txt.');
    } finally {
      setLoadingLive(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    if (user && isAdminUser) {
      void loadLiveServers();
    }
    setActiveTab('nodes');
    setAiInstruction('');
    setCommitMessage('');
    setAiSummary(null);
    setSuccessMsg(null);
    setError(null);
  }, [open, user?.uid, isAdminUser]);

  const parsedNodes = useMemo(() => parseServerNodes(draftContent), [draftContent]);
  const liveNodeCount = useMemo(() => parseServerNodes(liveContent).length, [liveContent]);
  const isDirty = draftContent.trim() !== liveContent.trim();

  const historySummaryStrings = useMemo(
    () =>
      galaxyLogs.slice(0, 15).map((log) => {
        const dateStr = new Date(log.createdAt).toLocaleString();
        return `[${dateStr}] (${log.action}, ${log.nodeCount} nodes): ${log.summary}`;
      }),
    [galaxyLogs]
  );

  if (!open) return null;

  const handleRunAiAgent = async (overrideNoteText?: string, overridePrompt?: string) => {
    const promptText = (overridePrompt ?? aiInstruction).trim();
    const noteText = overrideNoteText ?? (sourceNote ? `${sourceNote.title}\n${sourceNote.content}` : '');
    if (!promptText && !noteText.trim()) return;

    setAiBusy(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await aiEditGalaxyServers({
        instruction: promptText || 'Merge the provided VPN node URIs cleanly into servers.txt.',
        currentContent: draftContent,
        noteContent: noteText,
        historySummary: historySummaryStrings,
        language,
      });
      setDraftContent(res.updatedContent);
      setAiSummary(res.summary);
      setPendingAction(res.action);
      setCommitMessage(res.commitMessage);
      if (!overridePrompt) setAiInstruction('');
    } catch (err) {
      setError((err as Error).message || 'AI Agent failed.');
    } finally {
      setAiBusy(false);
    }
  };

  const handleAppendFromNote = () => {
    if (noteUris.length === 0) return;
    const existingLines = draftContent
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const merged = Array.from(new Set([...existingLines, ...noteUris]));
    setDraftContent(merged.join('\n') + '\n');
    setPendingAction('add');
    setAiSummary(`Appended ${noteUris.length} node(s) from "${sourceNote?.title || 'Note'}".`);
  };

  const handleAddSingleUri = () => {
    const clean = newUriInput.trim();
    if (!clean) return;
    if (!/^(vless|trojan|vmess|ss):\/\//i.test(clean)) {
      setError('URI must start with vless://, trojan://, vmess://, or ss://');
      return;
    }
    setError(null);
    const lines = draftContent
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    setDraftContent([...lines, clean].join('\n') + '\n');
    setNewUriInput('');
    setPendingAction('add');
    if (!aiSummary) setAiSummary('Added 1 node URI manually.');
  };

  const handleRemoveNode = (index: number) => {
    const lines = draftContent
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const removed = parsedNodes[index]?.label || `Node ${index + 1}`;
    const next = lines.filter((_, idx) => idx !== index);
    setDraftContent(next.join('\n') + (next.length > 0 ? '\n' : ''));
    setPendingAction('remove');
    setAiSummary(`Removed ${removed}.`);
  };

  const handleMoveNode = (index: number, dir: -1 | 1) => {
    const lines = draftContent
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const target = index + dir;
    if (target < 0 || target >= lines.length) return;
    const next = [...lines];
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    setDraftContent(next.join('\n') + '\n');
    setPendingAction('reorder');
  };

  const handleCopyUri = async (raw: string, index: number) => {
    try {
      await navigator.clipboard.writeText(raw);
      setCopiedIndex(index);
      setTimeout(() => setCopiedIndex(null), 1500);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleLoadSnapshot = (log: GalaxySyncLog) => {
    setDraftContent(log.snapshotContent);
    setPendingAction('rollback');
    setAiSummary(`Loaded snapshot from ${new Date(log.createdAt).toLocaleString()} (${log.nodeCount} nodes).`);
    setCommitMessage(`revert(nodes): restore snapshot (${log.nodeCount} nodes)`);
    setActiveTab('nodes');
  };

  const handlePublish = async () => {
    setPublishing(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const result = await publishGalaxyServers({
        content: draftContent,
        sha: liveSha,
        commitMessage: commitMessage.trim() || undefined,
      });

      setLiveContent(result.content);
      setDraftContent(result.content);
      setLiveSha(result.sha);

      const summaryToSave =
        aiSummary?.trim() ||
        commitMessage.trim() ||
        `Updated servers.txt (${liveNodeCount} → ${result.nodeCount} nodes).`;

      await onRecordSyncLog({
        id: `glog-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        action: pendingAction,
        summary: summaryToSave,
        commitSha: result.commitSha,
        nodeCount: result.nodeCount,
        snapshotContent: result.content,
        sourceNoteId: sourceNote?.id,
      });

      setSuccessMsg(t.galaxyPublishedToast(result.nodeCount));
      setAiSummary(null);
      setCommitMessage('');
    } catch (err) {
      setError((err as Error).message || 'Failed to publish servers.txt.');
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/65 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={t.galaxyTitle}
    >
      <div
        className="w-full max-w-4xl max-h-[92vh] rounded-2xl border flex flex-col overflow-hidden shadow-2xl"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border-strong)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="px-5 py-4 border-b flex items-center justify-between gap-3"
          style={{borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)'}}
        >
          <div className="min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <Server className="w-4 h-4 shrink-0" style={{color: 'var(--text-primary)'}} />
              <h2
                className="font-display text-base font-semibold truncate"
                style={{color: 'var(--text-primary)'}}
              >
                {t.galaxyTitle}
              </h2>
              <a
                href={repoMeta.htmlUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[11px] font-mono hover:underline"
                style={{color: 'var(--text-muted)'}}
              >
                <span>
                  {repoMeta.repo} · {repoMeta.branch}
                </span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
            <p className="text-xs mt-0.5 truncate" style={{color: 'var(--text-muted)'}}>
              {t.galaxySubtitle}
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {isAdminUser && (
              <button
                type="button"
                onClick={() => void loadLiveServers()}
                disabled={loadingLive}
                title={t.galaxyRefreshLive}
                className="px-2.5 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors hover:bg-black/5 dark:hover:bg-white/5 disabled:opacity-50"
                style={{borderColor: 'var(--border-hairline)', color: 'var(--text-secondary)'}}
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingLive ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">{t.galaxyRefreshLive}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="p-2 rounded-lg transition-colors hover:bg-black/5 dark:hover:bg-white/5"
              style={{color: 'var(--text-muted)'}}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Auth Gate */}
        {!user ? (
          <div className="p-10 text-center space-y-4">
            <p className="text-sm" style={{color: 'var(--text-secondary)'}}>
              {t.galaxySignInRequired}
            </p>
            <button
              type="button"
              onClick={onSignIn}
              className="px-4 py-2 rounded-lg text-xs font-semibold"
              style={{backgroundColor: 'var(--accent-bg)', color: 'var(--accent-fg)'}}
            >
              {t.signIn}
            </button>
          </div>
        ) : !isAdminUser ? (
          <div className="p-10 text-center">
            <p className="text-sm" style={{color: 'var(--text-secondary)'}}>
              {t.galaxyAdminRestricted(GALAXY_ADMIN_EMAIL)}
            </p>
          </div>
        ) : (
          <>
            {/* Top Controls: Warnings, Note Import, & AI Agent */}
            <div
              className="px-5 py-3.5 border-b space-y-3"
              style={{borderColor: 'var(--border-hairline)'}}
            >
              {!repoMeta.hasGithubToken && (
                <div
                  className="rounded-lg border px-3 py-2 text-xs flex items-start gap-2"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                  <span>{t.galaxyTokenMissing}</span>
                </div>
              )}

              {sourceNote && noteUris.length > 0 && (
                <div
                  className="rounded-lg border px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-strong)',
                  }}
                >
                  <span className="font-medium" style={{color: 'var(--text-primary)'}}>
                    {t.galaxyFromNoteBanner(noteUris.length)}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={aiBusy}
                      onClick={() =>
                        void handleRunAiAgent(
                          noteUris.join('\n'),
                          language === 'my'
                            ? 'Note ထဲမှ node link အသစ်များကို လက်ရှိ servers.txt ထဲ နံပါတ်အစဉ်လိုက် (GT-XX) စီပြီး ပေါင်းထည့်ပေးပါ (duplicate မဖြစ်စေပါနှင့်)။'
                            : 'Merge these node URIs into servers.txt cleanly, avoid duplicates, and continue GT-XX numbering.'
                        )
                      }
                      className="px-2.5 py-1 rounded-md text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-50"
                      style={{backgroundColor: 'var(--accent-bg)', color: 'var(--accent-fg)'}}
                    >
                      <Sparkles className="w-3 h-3" />
                      <span>{t.galaxyMergeWithAi}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleAppendFromNote}
                      className="px-2.5 py-1 rounded-md border text-xs font-medium"
                      style={{
                        borderColor: 'var(--border-hairline)',
                        color: 'var(--text-secondary)',
                      }}
                    >
                      {t.galaxyAppendRaw}
                    </button>
                  </div>
                </div>
              )}

              {/* AI Agent Input Row */}
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={aiInstruction}
                  onChange={(e) => setAiInstruction(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      void handleRunAiAgent();
                    }
                  }}
                  placeholder={t.galaxyAiPlaceholder}
                  className="flex-1 min-w-0 h-9 px-3 rounded-lg border text-xs focus:outline-none placeholder:text-[var(--text-muted)]"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-primary)',
                  }}
                />
                <button
                  type="button"
                  disabled={aiBusy || !aiInstruction.trim()}
                  onClick={() => void handleRunAiAgent()}
                  className="h-9 px-3.5 rounded-lg border text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-45 whitespace-nowrap shrink-0"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-strong)',
                    color: 'var(--text-primary)',
                  }}
                >
                  {aiBusy ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  <span>{aiBusy ? t.galaxyRunningAi : t.galaxyRunAi}</span>
                </button>
              </div>

              {aiSummary && (
                <div
                  className="rounded-lg border px-3 py-2 text-xs flex items-center justify-between gap-2"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <Sparkles className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{aiSummary}</span>
                  </span>
                  <span className="font-mono text-[11px] shrink-0" style={{color: 'var(--text-muted)'}}>
                    {liveNodeCount} → {parsedNodes.length}
                  </span>
                </div>
              )}

              {error && (
                <div className="rounded-lg border border-red-500/35 px-3 py-2 text-xs text-red-400 flex items-center gap-2">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span className="break-words">{error}</span>
                </div>
              )}

              {successMsg && (
                <div
                  className="rounded-lg border px-3 py-2 text-xs flex items-center gap-2"
                  style={{
                    borderColor: 'var(--border-strong)',
                    color: 'var(--text-primary)',
                    backgroundColor: 'var(--bg-surface)',
                  }}
                >
                  <Check className="w-3.5 h-3.5 shrink-0" />
                  <span>{successMsg}</span>
                </div>
              )}
            </div>

            {/* Tabs */}
            <div
              className="px-5 pt-2 border-b flex items-center gap-1"
              style={{borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)'}}
            >
              {(
                [
                  {id: 'nodes', label: `${t.galaxyTabNodes} (${parsedNodes.length})`},
                  {id: 'raw', label: t.galaxyTabRaw},
                  {id: 'memory', label: `${t.galaxyTabMemory} (${galaxyLogs.length})`},
                ] as const
              ).map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className="px-3 py-2 text-xs font-medium border-b-2 transition-colors whitespace-nowrap"
                    style={{
                      borderColor: active ? 'var(--text-primary)' : 'transparent',
                      color: active ? 'var(--text-primary)' : 'var(--text-muted)',
                    }}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-5">
              {loadingLive && !draftContent ? (
                <div className="py-16 flex items-center justify-center gap-2 text-xs" style={{color: 'var(--text-muted)'}}>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Loading servers.txt...</span>
                </div>
              ) : activeTab === 'nodes' ? (
                <div className="space-y-3">
                  {/* Quick add single URI */}
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newUriInput}
                      onChange={(e) => setNewUriInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddSingleUri();
                        }
                      }}
                      placeholder={t.galaxyAddUriPlaceholder}
                      className="flex-1 min-w-0 h-9 px-3 rounded-lg border text-xs font-mono focus:outline-none placeholder:text-[var(--text-muted)]"
                      style={{
                        backgroundColor: 'var(--bg-canvas)',
                        borderColor: 'var(--border-hairline)',
                        color: 'var(--text-primary)',
                      }}
                    />
                    <button
                      type="button"
                      onClick={handleAddSingleUri}
                      disabled={!newUriInput.trim()}
                      className="h-9 px-3 rounded-lg border text-xs font-medium inline-flex items-center gap-1 disabled:opacity-40"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-hairline)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{t.galaxyAddUriButton}</span>
                    </button>
                  </div>

                  {/* Parsed Node Rows */}
                  <div
                    className="rounded-xl border divide-y overflow-hidden"
                    style={{
                      borderColor: 'var(--border-hairline)',
                      backgroundColor: 'var(--bg-canvas)',
                    }}
                  >
                    {parsedNodes.length === 0 ? (
                      <div className="p-6 text-center text-xs" style={{color: 'var(--text-muted)'}}>
                        No valid node URIs in draft.
                      </div>
                    ) : (
                      parsedNodes.map((node, idx) => (
                        <div
                          key={`${idx}-${node.label}`}
                          className="px-3.5 py-2.5 flex items-center justify-between gap-3"
                          style={{borderColor: 'var(--border-hairline)'}}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span
                                className="font-mono text-[11px] tabular-nums w-5 shrink-0"
                                style={{color: 'var(--text-muted)'}}
                              >
                                {String(idx + 1).padStart(2, '0')}
                              </span>
                              <span
                                className="font-mono text-[10px] px-1.5 py-0.5 rounded border shrink-0"
                                style={{
                                  borderColor: 'var(--border-hairline)',
                                  color: 'var(--text-secondary)',
                                }}
                              >
                                {node.protocol}
                              </span>
                              <span
                                className="text-xs font-medium truncate"
                                style={{color: 'var(--text-primary)'}}
                              >
                                {node.label}
                              </span>
                            </div>
                            <p
                              className="font-mono text-[11px] truncate pl-7 mt-0.5"
                              style={{color: 'var(--text-muted)'}}
                            >
                              {node.host}:{node.port}
                            </p>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => void handleCopyUri(node.raw, idx)}
                              title="Copy URI"
                              className="p-1.5 rounded hover:bg-black/5 dark:hover:bg-white/5"
                              style={{color: 'var(--text-muted)'}}
                            >
                              {copiedIndex === idx ? (
                                <Check className="w-3.5 h-3.5" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleMoveNode(idx, -1)}
                              disabled={idx === 0}
                              title="Move up"
                              className="p-1.5 rounded hover:bg-black/5 dark:hover:bg-white/5 disabled:opacity-25"
                              style={{color: 'var(--text-muted)'}}
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleMoveNode(idx, 1)}
                              disabled={idx === parsedNodes.length - 1}
                              title="Move down"
                              className="p-1.5 rounded hover:bg-black/5 dark:hover:bg-white/5 disabled:opacity-25"
                              style={{color: 'var(--text-muted)'}}
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveNode(idx)}
                              title="Remove node"
                              className="p-1.5 rounded hover:bg-black/5 dark:hover:bg-white/5 hover:text-red-400"
                              style={{color: 'var(--text-muted)'}}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              ) : activeTab === 'raw' ? (
                <textarea
                  value={draftContent}
                  onChange={(e) => {
                    setDraftContent(e.target.value);
                    setPendingAction('update');
                  }}
                  rows={16}
                  spellCheck={false}
                  className="w-full rounded-xl border p-3.5 font-mono text-xs leading-relaxed focus:outline-none resize-y"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-primary)',
                  }}
                />
              ) : (
                <div className="space-y-2.5">
                  {galaxyLogs.length === 0 ? (
                    <div
                      className="py-10 px-4 text-center rounded-xl border text-xs"
                      style={{
                        borderColor: 'var(--border-hairline)',
                        color: 'var(--text-muted)',
                        backgroundColor: 'var(--bg-canvas)',
                      }}
                    >
                      <History className="w-5 h-5 mx-auto mb-2 opacity-60" />
                      <p>{t.galaxyEmptyMemory}</p>
                    </div>
                  ) : (
                    galaxyLogs.map((log) => (
                      <div
                        key={log.id}
                        className="rounded-xl border p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        style={{
                          borderColor: 'var(--border-hairline)',
                          backgroundColor: 'var(--bg-canvas)',
                        }}
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span
                              className="font-mono text-[10px] uppercase px-1.5 py-0.5 rounded border"
                              style={{
                                borderColor: 'var(--border-strong)',
                                color: 'var(--text-primary)',
                              }}
                            >
                              {log.action}
                            </span>
                            <span className="font-mono text-[11px]" style={{color: 'var(--text-muted)'}}>
                              {log.nodeCount} nodes
                            </span>
                            {log.commitSha && (
                              <span className="font-mono text-[11px]" style={{color: 'var(--text-muted)'}}>
                                · {log.commitSha.slice(0, 7)}
                              </span>
                            )}
                            <span className="text-[11px]" style={{color: 'var(--text-muted)'}}>
                              · {new Date(log.createdAt).toLocaleString()}
                            </span>
                          </div>
                          <p className="text-xs leading-relaxed" style={{color: 'var(--text-secondary)'}}>
                            {log.summary}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleLoadSnapshot(log)}
                            className="px-2.5 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 hover:bg-black/5 dark:hover:bg-white/5"
                            style={{
                              borderColor: 'var(--border-hairline)',
                              color: 'var(--text-primary)',
                            }}
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>{t.galaxyRestoreSnapshot}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void onDeleteSyncLog(log.id)}
                            title="Delete log"
                            className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/5 hover:text-red-400"
                            style={{color: 'var(--text-muted)'}}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* Footer */}
            <div
              className="px-5 py-3.5 border-t flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
              style={{
                borderColor: 'var(--border-hairline)',
                backgroundColor: 'var(--bg-surface)',
              }}
            >
              <input
                type="text"
                value={commitMessage}
                onChange={(e) => setCommitMessage(e.target.value)}
                placeholder={t.galaxyCommitPlaceholder}
                className="flex-1 min-w-0 h-9 px-3 rounded-lg border text-xs focus:outline-none placeholder:text-[var(--text-muted)]"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-primary)',
                }}
              />
              <div className="flex items-center justify-end gap-2 shrink-0">
                {isDirty && (
                  <button
                    type="button"
                    onClick={() => {
                      setDraftContent(liveContent);
                      setAiSummary(null);
                      setCommitMessage('');
                      setError(null);
                    }}
                    className="h-9 px-3 rounded-lg border text-xs font-medium"
                    style={{
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-secondary)',
                    }}
                  >
                    {t.galaxyResetDraft}
                  </button>
                )}
                <button
                  type="button"
                  disabled={publishing || parsedNodes.length === 0}
                  onClick={() => void handlePublish()}
                  className="h-9 px-4 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-45 whitespace-nowrap"
                  style={{
                    backgroundColor: 'var(--accent-bg)',
                    color: 'var(--accent-fg)',
                  }}
                >
                  {publishing ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Send className="w-3.5 h-3.5" />
                  )}
                  <span>{publishing ? t.galaxyPublishing : t.galaxyPublish}</span>
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
