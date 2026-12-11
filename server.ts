import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';
import {GoogleGenAI, ThinkingLevel, Type} from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_ID = 'gemini-4-hydrogen';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured. Please check Settings > Secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

interface OrganizeNoteBody {
  title?: string;
  content?: string;
  checklist?: Array<{text: string; done: boolean}>;
  mode?: 'full' | 'checklist' | 'tags_summary';
}

interface AskNotesBody {
  question?: string;
  language?: 'en' | 'my';
  history?: Array<{role: 'user' | 'assistant'; text: string}>;
  notes?: Array<{
    id: string;
    title: string;
    content: string;
    checklist?: Array<{text: string; done: boolean}>;
    tags?: string[];
    summary?: string;
    updatedAt?: string;
  }>;
}

interface TransformNoteBody {
  title?: string;
  content?: string;
  action?: 'polish' | 'translate_my' | 'translate_en';
}

async function createServer() {
  const app = express();
  app.use(express.json({limit: '2mb'}));

  app.get('/api/health', (_req, res) => {
    res.json({ok: true});
  });

  app.post('/api/ai/organize', async (req, res) => {
    try {
      const {title = '', content = '', checklist = [], mode = 'full'} = req.body as OrganizeNoteBody;

      const checklistLines = Array.isArray(checklist)
        ? checklist.map((item) => `- [${item.done ? 'x' : ' '}] ${item.text}`).join('\n')
        : '';

      const combinedText = [
        title.trim() ? `Title: ${title.trim()}` : '',
        content.trim() ? `Body:\n${content.trim()}` : '',
        checklistLines ? `Existing Checklist:\n${checklistLines}` : '',
      ]
        .filter(Boolean)
        .join('\n\n');

      if (!combinedText) {
        res.status(400).json({error: 'Note content is empty.'});
        return;
      }

      const ai = getAiClient();

      const instruction =
        mode === 'checklist'
          ? 'Extract clean, actionable checklist items from this note. Also suggest 1-3 short tags. Keep the same language as the note (e.g., Burmese or English).'
          : mode === 'tags_summary'
            ? 'Generate 2-4 concise lowercase tags and a crisp 1-sentence summary for this note. Leave suggestedChecklist empty. Match the language of the note for summary (keep tags short and clean).'
            : 'Analyze this note and return: (1) 2-4 concise tags (1-2 words each, lowercase if English), (2) a crisp 1-sentence summary (return empty string if the note is already very short under ~60 chars and self-explanatory), and (3) concise actionable checklist items ONLY if the note implies tasks, steps, items to buy, or action items (otherwise return an empty array). Match the language of the note.';

      const response = await ai.models.generateContent({
        model: MODEL_ID,
        contents: combinedText,
        config: {
          systemInstruction: instruction,
          thinkingConfig: {thinkingLevel: ThinkingLevel.LOW},
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              tags: {
                type: Type.ARRAY,
                items: {type: Type.STRING},
                description: '2 to 4 concise tags without leading # symbols.',
              },
              summary: {
                type: Type.STRING,
                description: 'A single concise summary sentence, or empty string if note is already brief.',
              },
              suggestedChecklist: {
                type: Type.ARRAY,
                items: {type: Type.STRING},
                description: 'Actionable checklist items extracted from the note, or empty array.',
              },
            },
            required: ['tags', 'summary', 'suggestedChecklist'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        tags?: string[];
        summary?: string;
        suggestedChecklist?: string[];
      };

      const cleanTags = Array.isArray(parsed.tags)
        ? parsed.tags
            .map((t) => t.replace(/^#+/, '').trim())
            .filter(Boolean)
            .slice(0, 4)
        : [];

      const cleanSummary = typeof parsed.summary === 'string' ? parsed.summary.trim() : '';
      const cleanChecklist = Array.isArray(parsed.suggestedChecklist)
        ? parsed.suggestedChecklist.map((item) => item.trim()).filter(Boolean).slice(0, 10)
        : [];

      res.json({
        tags: cleanTags,
        summary: cleanSummary,
        suggestedChecklist: cleanChecklist,
      });
    } catch (error) {
      const err = error as {message?: string; status?: number};
      console.error('AI organize error:', err);
      const status = typeof err.status === 'number' && err.status >= 400 ? err.status : 500;
      res.status(status).json({
        error: err.message || 'Failed to organize note with Gemini.',
      });
    }
  });

  app.post('/api/ai/ask', async (req, res) => {
    try {
      const {question = '', notes = [], history = [], language = 'en'} = req.body as AskNotesBody;
      const trimmedQuestion = question.trim();

      if (!trimmedQuestion) {
        res.status(400).json({error: 'Please enter a question to ask your notes.'});
        return;
      }

      if (!Array.isArray(notes) || notes.length === 0) {
        res.json({
          answer:
            language === 'my'
              ? 'ရှာဖွေရန် မှတ်စုများ မရှိသေးပါ။'
              : 'You do not have any notes yet to search through.',
          matchedNoteIds: [],
        });
        return;
      }

      const formattedNotes = notes
        .slice(0, 80)
        .map((note) => {
          const parts = [`[ID: ${note.id}]`, `Title: ${note.title || '(Untitled)'}`];
          if (note.tags?.length) parts.push(`Tags: ${note.tags.join(', ')}`);
          if (note.summary) parts.push(`Summary: ${note.summary}`);
          if (note.content) parts.push(`Content: ${note.content}`);
          if (note.checklist?.length) {
            parts.push(
              `Checklist:\n${note.checklist.map((c) => `- [${c.done ? 'done' : 'todo'}] ${c.text}`).join('\n')}`
            );
          }
          return parts.join('\n');
        })
        .join('\n\n---\n\n');

      const formattedHistory = Array.isArray(history) && history.length > 0
        ? `Previous Conversation:\n${history
            .slice(-6)
            .map((t) => `${t.role === 'user' ? 'User' : 'Assistant'}: ${t.text}`)
            .join('\n')}\n\n`
        : '';

      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: MODEL_ID,
        contents: `${formattedHistory}Current Question: ${trimmedQuestion}\n\nSaved Notes:\n${formattedNotes}`,
        config: {
          systemInstruction:
            `You are the Ask Notes assistant for a personal note app. Answer the user question directly and concisely using ONLY the provided Saved Notes and prior conversation context. Match the language of the user question (if ambiguous, prefer ${language === 'my' ? 'Burmese' : 'English'}). Include only the IDs of notes that directly contributed to your answer in matchedNoteIds. If none of the notes answer the question, state that clearly and return an empty matchedNoteIds array.`,
          thinkingConfig: {thinkingLevel: ThinkingLevel.LOW},
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              answer: {
                type: Type.STRING,
                description: 'Direct, clear answer synthesized from the saved notes.',
              },
              matchedNoteIds: {
                type: Type.ARRAY,
                items: {type: Type.STRING},
                description: 'Exact IDs of the notes referenced in the answer.',
              },
            },
            required: ['answer', 'matchedNoteIds'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        answer?: string;
        matchedNoteIds?: string[];
      };

      const validIds = new Set(notes.map((n) => n.id));
      const matchedNoteIds = Array.isArray(parsed.matchedNoteIds)
        ? parsed.matchedNoteIds.filter((id) => validIds.has(id))
        : [];

      res.json({
        answer: (parsed.answer || 'No matching information found in your notes.').trim(),
        matchedNoteIds,
      });
    } catch (error) {
      const err = error as {message?: string; status?: number};
      console.error('AI ask error:', err);
      const status = typeof err.status === 'number' && err.status >= 400 ? err.status : 500;
      res.status(status).json({
        error: err.message || 'Failed to query notes with Gemini.',
      });
    }
  });

  app.post('/api/ai/transform', async (req, res) => {
    try {
      const {title = '', content = '', action = 'polish'} = req.body as TransformNoteBody;
      if (!title.trim() && !content.trim()) {
        res.status(400).json({error: 'Note title and content are empty.'});
        return;
      }

      const instructionMap: Record<'polish' | 'translate_my' | 'translate_en', string> = {
        polish:
          'Polish the note title and content so they are crisp, clear, and well-structured while preserving the original meaning, tone, and language (e.g., Burmese stays Burmese, English stays English). Keep formatting clean.',
        translate_my:
          'Translate the note title and content accurately into natural, clear Burmese (Myanmar language). Preserve formatting and line breaks.',
        translate_en:
          'Translate the note title and content accurately into natural, clear English. Preserve formatting and line breaks.',
      };

      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: MODEL_ID,
        contents: `Title: ${title.trim()}\n\nContent:\n${content.trim()}`,
        config: {
          systemInstruction: instructionMap[action] || instructionMap.polish,
          thinkingConfig: {thinkingLevel: ThinkingLevel.LOW},
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: {
                type: Type.STRING,
                description: 'Transformed note title (empty string if original title was empty).',
              },
              content: {
                type: Type.STRING,
                description: 'Transformed note content.',
              },
            },
            required: ['title', 'content'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        title?: string;
        content?: string;
      };

      res.json({
        title: typeof parsed.title === 'string' ? parsed.title.trim() : title.trim(),
        content: typeof parsed.content === 'string' ? parsed.content.trim() : content.trim(),
      });
    } catch (error) {
      const err = error as {message?: string; status?: number};
      console.error('AI transform error:', err);
      const status = typeof err.status === 'number' && err.status >= 400 ? err.status : 500;
      res.status(status).json({
        error: err.message || 'Failed to transform note with Gemini.',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Mononote server listening on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
