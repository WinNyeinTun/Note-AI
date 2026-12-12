export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export interface Note {
  id: string;
  title: string;
  content: string;
  checklist: ChecklistItem[];
  isChecklistMode: boolean;
  tags: string[];
  summary?: string;
  pinned: boolean;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
  aiOrganizedAt?: string;
}

export type ViewMode = 'grid' | 'list' | 'compact';
export type ThemePreset = 'obsidian' | 'graphite' | 'paper';
export type Language = 'en' | 'my';
export type NavFilter = 'all' | 'pinned' | 'checklists' | 'archived';
export type SearchMode = 'search' | 'ask';

export interface AskTurn {
  role: 'user' | 'assistant';
  text: string;
}

export interface OrganizeNoteResponse {
  tags: string[];
  summary: string;
  suggestedChecklist: string[];
}

export interface AskNotesResponse {
  answer: string;
  matchedNoteIds: string[];
}

export interface TransformNoteResponse {
  title: string;
  content: string;
}

export type GalaxySyncAction = 'add' | 'update' | 'remove' | 'reorder' | 'sync' | 'rollback';

export interface GalaxySyncLog {
  id: string;
  action: GalaxySyncAction;
  summary: string;
  commitSha: string;
  nodeCount: number;
  snapshotContent: string;
  sourceNoteId?: string;
  createdAt: string;
}

export interface GalaxyServersResponse {
  content: string;
  sha: string;
  htmlUrl: string;
  repo: string;
  branch: string;
  path: string;
  nodeCount: number;
  hasGithubToken: boolean;
}

export interface GalaxyAiEditResponse {
  updatedContent: string;
  nodeCount: number;
  summary: string;
  action: Exclude<GalaxySyncAction, 'rollback'>;
  commitMessage: string;
}

export interface GalaxyPublishResponse {
  ok: boolean;
  content: string;
  sha: string;
  commitSha: string;
  commitUrl: string;
  nodeCount: number;
}
