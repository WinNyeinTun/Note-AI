import type {
  AskNotesResponse,
  AskTurn,
  ChecklistItem,
  Language,
  Note,
  OrganizeNoteResponse,
  TransformNoteResponse,
} from '../types/note';

export async function organizeNoteWithAI(params: {
  title: string;
  content: string;
  checklist: ChecklistItem[];
  mode?: 'full' | 'checklist' | 'tags_summary';
}): Promise<OrganizeNoteResponse> {
  const response = await fetch('/api/ai/organize', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify(params),
  });

  const data = (await response.json()) as OrganizeNoteResponse & {error?: string};
  if (!response.ok) {
    throw new Error(data.error || 'Failed to organize note.');
  }
  return data;
}

export async function askNotesWithAI(params: {
  question: string;
  notes: Note[];
  history?: AskTurn[];
  galaxyMemory?: string[];
  language?: Language;
}): Promise<AskNotesResponse> {
  const response = await fetch('/api/ai/ask', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({
      question: params.question,
      history: params.history ?? [],
      galaxyMemory: params.galaxyMemory ?? [],
      language: params.language ?? 'en',
      notes: params.notes.map((n) => ({
        id: n.id,
        title: n.title,
        content: n.content,
        checklist: n.checklist,
        tags: n.tags,
        summary: n.summary,
        updatedAt: n.updatedAt,
      })),
    }),
  });

  const data = (await response.json()) as AskNotesResponse & {error?: string};
  if (!response.ok) {
    throw new Error(data.error || 'Failed to query notes.');
  }
  return data;
}

export async function transformNoteWithAI(params: {
  title: string;
  content: string;
  action: 'polish' | 'translate_my' | 'translate_en';
}): Promise<TransformNoteResponse> {
  const response = await fetch('/api/ai/transform', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify(params),
  });

  const data = (await response.json()) as TransformNoteResponse & {error?: string};
  if (!response.ok) {
    throw new Error(data.error || 'Failed to transform note.');
  }
  return data;
}
