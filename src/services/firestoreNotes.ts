import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import {db, handleFirestoreError, OperationType} from '../lib/firebase';
import type {
  ChecklistItem,
  GalaxySyncAction,
  GalaxySyncLog,
  Language,
  Note,
  ThemePreset,
  ViewMode,
} from '../types/note';

export function sanitizeDocId(rawId: string): string {
  const cleaned = rawId.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  return cleaned || `note-${Date.now()}`;
}

function sanitizeChecklist(items: ChecklistItem[]): ChecklistItem[] {
  return items.slice(0, 100).map((item, index) => ({
    id: sanitizeDocId(item.id || `item-${index}`),
    text: String(item.text ?? '').slice(0, 500),
    done: Boolean(item.done),
  }));
}

function sanitizeTags(tags: string[]): string[] {
  const unique: string[] = [];
  for (const raw of tags) {
    const cleaned = String(raw ?? '')
      .replace(/^#+/, '')
      .trim()
      .slice(0, 48);
    if (cleaned && !unique.includes(cleaned)) {
      unique.push(cleaned);
    }
    if (unique.length >= 10) break;
  }
  return unique;
}

function timestampToIso(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string' && value.trim()) {
    return value;
  }
  return new Date().toISOString();
}

export interface SyncedUserPrefs {
  themePreset: ThemePreset;
  viewMode: ViewMode;
  language: Language;
}

export async function ensureUserPreferences(
  userId: string,
  fallback: SyncedUserPrefs
): Promise<SyncedUserPrefs> {
  const userPath = `users/${userId}`;
  const userRef = doc(db, 'users', userId);
  let snap;
  try {
    snap = await getDoc(userRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  if (snap.exists()) {
    const data = snap.data();
    const themePreset =
      data.themePreset === 'obsidian' ||
      data.themePreset === 'graphite' ||
      data.themePreset === 'paper'
        ? (data.themePreset as ThemePreset)
        : fallback.themePreset;
    const viewMode =
      data.viewMode === 'grid' || data.viewMode === 'list' || data.viewMode === 'compact'
        ? (data.viewMode as ViewMode)
        : fallback.viewMode;
    const language =
      data.language === 'en' || data.language === 'my'
        ? (data.language as Language)
        : fallback.language;
    return {themePreset, viewMode, language};
  }

  try {
    await setDoc(userRef, {
      ownerId: userId,
      themePreset: fallback.themePreset,
      viewMode: fallback.viewMode,
      language: fallback.language,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return fallback;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, userPath);
  }
}

export async function saveUserPreferences(
  userId: string,
  prefs: SyncedUserPrefs
): Promise<void> {
  const userPath = `users/${userId}`;
  const userRef = doc(db, 'users', userId);
  try {
    await updateDoc(userRef, {
      themePreset: prefs.themePreset,
      viewMode: prefs.viewMode,
      language: prefs.language,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }
}

export function subscribeUserNotes(
  userId: string,
  onNotes: (notes: Note[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const notesPath = `users/${userId}/notes`;
  const q = query(collection(db, 'users', userId, 'notes'), where('ownerId', '==', userId));

  return onSnapshot(
    q,
    (snapshot) => {
      const loaded: Note[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        const checklist = Array.isArray(d.checklist)
          ? d.checklist.map((c: Record<string, unknown>, idx: number) => ({
              id: typeof c.id === 'string' ? c.id : `item-${idx}`,
              text: typeof c.text === 'string' ? c.text : '',
              done: Boolean(c.done),
            }))
          : [];
        const tags = Array.isArray(d.tags)
          ? d.tags.filter((t): t is string => typeof t === 'string')
          : [];

        return {
          id: docSnap.id,
          title: typeof d.title === 'string' ? d.title : '',
          content: typeof d.content === 'string' ? d.content : '',
          checklist,
          isChecklistMode: Boolean(d.isChecklistMode),
          tags,
          summary: typeof d.summary === 'string' && d.summary.trim() ? d.summary : undefined,
          pinned: Boolean(d.pinned),
          archived: Boolean(d.archived),
          createdAt: timestampToIso(d.createdAt),
          updatedAt: timestampToIso(d.updatedAt),
          aiOrganizedAt:
            typeof d.aiOrganizedAt === 'string' && d.aiOrganizedAt ? d.aiOrganizedAt : undefined,
        };
      });

      loaded.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
      onNotes(loaded);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, notesPath);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export async function createCloudNote(
  userId: string,
  note: Note,
  fallbackPrefs: SyncedUserPrefs
): Promise<void> {
  const safeId = sanitizeDocId(note.id);
  const notePath = `users/${userId}/notes/${safeId}`;
  try {
    await ensureUserPreferences(userId, fallbackPrefs);
    const payload: Record<string, unknown> = {
      id: safeId,
      ownerId: userId,
      title: note.title.slice(0, 300),
      content: note.content.slice(0, 20000),
      checklist: sanitizeChecklist(note.checklist),
      isChecklistMode: Boolean(note.isChecklistMode),
      tags: sanitizeTags(note.tags),
      pinned: Boolean(note.pinned),
      archived: Boolean(note.archived),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (note.summary && note.summary.trim()) {
      payload.summary = note.summary.trim().slice(0, 1000);
    }
    if (note.aiOrganizedAt) {
      payload.aiOrganizedAt = note.aiOrganizedAt.slice(0, 64);
    }
    await setDoc(doc(db, 'users', userId, 'notes', safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, notePath);
  }
}

export async function updateCloudNote(userId: string, note: Note): Promise<void> {
  const safeId = sanitizeDocId(note.id);
  const notePath = `users/${userId}/notes/${safeId}`;
  try {
    const payload: Record<string, unknown> = {
      title: note.title.slice(0, 300),
      content: note.content.slice(0, 20000),
      checklist: sanitizeChecklist(note.checklist),
      isChecklistMode: Boolean(note.isChecklistMode),
      tags: sanitizeTags(note.tags),
      summary: (note.summary ?? '').trim().slice(0, 1000),
      pinned: Boolean(note.pinned),
      archived: Boolean(note.archived),
      updatedAt: serverTimestamp(),
    };
    if (note.aiOrganizedAt) {
      payload.aiOrganizedAt = note.aiOrganizedAt.slice(0, 64);
    }
    await updateDoc(doc(db, 'users', userId, 'notes', safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, notePath);
  }
}

export async function toggleCloudNotePinArchive(
  userId: string,
  noteId: string,
  patch: {pinned: boolean; archived: boolean}
): Promise<void> {
  const safeId = sanitizeDocId(noteId);
  const notePath = `users/${userId}/notes/${safeId}`;
  try {
    await updateDoc(doc(db, 'users', userId, 'notes', safeId), {
      pinned: Boolean(patch.pinned),
      archived: Boolean(patch.archived),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, notePath);
  }
}

export async function toggleCloudNoteChecklist(
  userId: string,
  noteId: string,
  checklist: ChecklistItem[]
): Promise<void> {
  const safeId = sanitizeDocId(noteId);
  const notePath = `users/${userId}/notes/${safeId}`;
  try {
    await updateDoc(doc(db, 'users', userId, 'notes', safeId), {
      checklist: sanitizeChecklist(checklist),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, notePath);
  }
}

export async function updateCloudNoteAI(
  userId: string,
  noteId: string,
  patch: {
    tags: string[];
    summary: string;
    checklist: ChecklistItem[];
    isChecklistMode: boolean;
    aiOrganizedAt: string;
  }
): Promise<void> {
  const safeId = sanitizeDocId(noteId);
  const notePath = `users/${userId}/notes/${safeId}`;
  try {
    await updateDoc(doc(db, 'users', userId, 'notes', safeId), {
      tags: sanitizeTags(patch.tags),
      summary: patch.summary.trim().slice(0, 1000),
      checklist: sanitizeChecklist(patch.checklist),
      isChecklistMode: Boolean(patch.isChecklistMode),
      aiOrganizedAt: patch.aiOrganizedAt.slice(0, 64),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, notePath);
  }
}

export async function deleteCloudNote(userId: string, noteId: string): Promise<void> {
  const safeId = sanitizeDocId(noteId);
  const notePath = `users/${userId}/notes/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'notes', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, notePath);
  }
}

export async function migrateNotesBatchToCloud(
  userId: string,
  notesToMigrate: Note[],
  prefs: SyncedUserPrefs
): Promise<number> {
  if (notesToMigrate.length === 0) return 0;
  const userPath = `users/${userId}`;
  try {
    const userRef = doc(db, 'users', userId);
    const userSnap = await getDoc(userRef);

    const batch = writeBatch(db);
    if (!userSnap.exists()) {
      batch.set(userRef, {
        ownerId: userId,
        themePreset: prefs.themePreset,
        viewMode: prefs.viewMode,
        language: prefs.language,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    let count = 0;
    for (const note of notesToMigrate.slice(0, 50)) {
      const safeId = sanitizeDocId(note.id);
      const noteRef = doc(db, 'users', userId, 'notes', safeId);
      const payload: Record<string, unknown> = {
        id: safeId,
        ownerId: userId,
        title: note.title.slice(0, 300),
        content: note.content.slice(0, 20000),
        checklist: sanitizeChecklist(note.checklist),
        isChecklistMode: Boolean(note.isChecklistMode),
        tags: sanitizeTags(note.tags),
        pinned: Boolean(note.pinned),
        archived: Boolean(note.archived),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (note.summary && note.summary.trim()) {
        payload.summary = note.summary.trim().slice(0, 1000);
      }
      if (note.aiOrganizedAt) {
        payload.aiOrganizedAt = note.aiOrganizedAt.slice(0, 64);
      }
      batch.set(noteRef, payload);
      count += 1;
    }

    await batch.commit();
    return count;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export function subscribeGalaxyLogs(
  userId: string,
  onLogs: (logs: GalaxySyncLog[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const logsPath = `users/${userId}/galaxyLogs`;
  const q = query(
    collection(db, 'users', userId, 'galaxyLogs'),
    where('ownerId', '==', userId),
    limit(25)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const loaded: GalaxySyncLog[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        const rawAction = String(d.action || 'sync');
        const action: GalaxySyncAction =
          rawAction === 'add' ||
          rawAction === 'update' ||
          rawAction === 'remove' ||
          rawAction === 'reorder' ||
          rawAction === 'sync' ||
          rawAction === 'rollback'
            ? rawAction
            : 'sync';
        return {
          id: docSnap.id,
          action,
          summary: typeof d.summary === 'string' ? d.summary : '',
          commitSha: typeof d.commitSha === 'string' ? d.commitSha : '',
          nodeCount: typeof d.nodeCount === 'number' ? d.nodeCount : 0,
          snapshotContent: typeof d.snapshotContent === 'string' ? d.snapshotContent : '',
          sourceNoteId:
            typeof d.sourceNoteId === 'string' && d.sourceNoteId ? d.sourceNoteId : undefined,
          createdAt: timestampToIso(d.createdAt),
        };
      });

      loaded.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      onLogs(loaded);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, logsPath);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export async function createGalaxySyncLog(
  userId: string,
  entry: Omit<GalaxySyncLog, 'createdAt'>,
  fallbackPrefs: SyncedUserPrefs
): Promise<void> {
  const safeId = sanitizeDocId(entry.id);
  const logPath = `users/${userId}/galaxyLogs/${safeId}`;
  try {
    await ensureUserPreferences(userId, fallbackPrefs);
    const payload: Record<string, unknown> = {
      id: safeId,
      ownerId: userId,
      action: entry.action,
      summary: (entry.summary || 'Updated servers.txt').trim().slice(0, 1000),
      commitSha: (entry.commitSha || '').trim().slice(0, 64),
      nodeCount: Math.max(0, Math.min(500, Math.trunc(entry.nodeCount))),
      snapshotContent: (entry.snapshotContent || '').slice(0, 50000),
      createdAt: serverTimestamp(),
    };
    if (entry.sourceNoteId && entry.sourceNoteId.trim()) {
      payload.sourceNoteId = sanitizeDocId(entry.sourceNoteId.trim());
    }
    await setDoc(doc(db, 'users', userId, 'galaxyLogs', safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, logPath);
  }
}

export async function deleteGalaxySyncLog(userId: string, logId: string): Promise<void> {
  const safeId = sanitizeDocId(logId);
  const logPath = `users/${userId}/galaxyLogs/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'galaxyLogs', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, logPath);
  }
}

