const MODEL_ID = 'gemini-4-hydrogen';
const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

export interface CloudflareEnv {
  GEMINI_API_KEY?: string;
  GITHUB_TOKEN?: string;
  GALAXY_GITHUB_REPO?: string;
  GALAXY_GITHUB_BRANCH?: string;
  GALAXY_GITHUB_PATH?: string;
  ADMIN_EMAIL?: string;
  ASSETS?: {
    fetch: (input: Request | URL | string, init?: RequestInit) => Promise<Response>;
  };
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
  galaxyMemory?: string[];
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

interface GeminiRestResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{text?: string}>;
    };
  }>;
  error?: {
    code?: number;
    message?: string;
    status?: string;
  };
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
    },
  });
}

async function callGeminiGenerateContent(params: {
  apiKey: string;
  prompt: string;
  systemInstruction: string;
  responseSchema: Record<string, unknown>;
}): Promise<string> {
  const endpoint = `${GEMINI_API_BASE}/${MODEL_ID}:generateContent`;

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': params.apiKey,
      'User-Agent': 'aistudio-build',
    },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{text: params.systemInstruction}],
      },
      contents: [
        {
          role: 'user',
          parts: [{text: params.prompt}],
        },
      ],
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: params.responseSchema,
        thinkingConfig: {
          thinkingLevel: 'LOW',
        },
      },
    }),
  });

  const rawResponseText = await response.text();
  let data: GeminiRestResponse = {};
  try {
    data = JSON.parse(rawResponseText) as GeminiRestResponse;
  } catch {
    if (!response.ok) {
      const err = new Error(
        `Gemini API request failed (${response.status}): ${rawResponseText.slice(0, 200)}`
      );
      (err as Error & {status?: number}).status = response.status;
      throw err;
    }
    throw new Error('Invalid JSON response returned by Gemini API.');
  }

  if (!response.ok) {
    const err = new Error(data.error?.message || `Gemini API request failed (${response.status}).`);
    (err as Error & {status?: number}).status = response.status;
    throw err;
  }

  const text = data.candidates?.[0]?.content?.parts?.[0]?.text ?? '{}';
  return text.trim();
}

export function handleHealthRequest(): Response {
  return jsonResponse({ok: true});
}

export async function handleOrganizeRequest(
  request: Request,
  env: CloudflareEnv
): Promise<Response> {
  try {
    if (!env?.GEMINI_API_KEY) {
      return jsonResponse({error: 'GEMINI_API_KEY is not configured in Cloudflare secrets.'}, 500);
    }

    const {title = '', content = '', checklist = [], mode = 'full'} =
      (await request.json()) as OrganizeNoteBody;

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
      return jsonResponse({error: 'Note content is empty.'}, 400);
    }

    const instruction =
      mode === 'checklist'
        ? 'Extract clean, actionable checklist items from this note. Also suggest 1-3 short tags. Keep the same language as the note (e.g., Burmese or English).'
        : mode === 'tags_summary'
          ? 'Generate 2-4 concise lowercase tags and a crisp 1-sentence summary for this note. Leave suggestedChecklist empty. Match the language of the note for summary (keep tags short and clean).'
          : 'Analyze this note and return: (1) 2-4 concise tags (1-2 words each, lowercase if English), (2) a crisp 1-sentence summary (return empty string if the note is already very short under ~60 chars and self-explanatory), and (3) concise actionable checklist items ONLY if the note implies tasks, steps, items to buy, or action items (otherwise return an empty array). Match the language of the note.';

    const rawText = await callGeminiGenerateContent({
      apiKey: env.GEMINI_API_KEY,
      prompt: combinedText,
      systemInstruction: instruction,
      responseSchema: {
        type: 'OBJECT',
        properties: {
          tags: {
            type: 'ARRAY',
            items: {type: 'STRING'},
            description: '2 to 4 concise tags without leading # symbols.',
          },
          summary: {
            type: 'STRING',
            description: 'A single concise summary sentence, or empty string if note is already brief.',
          },
          suggestedChecklist: {
            type: 'ARRAY',
            items: {type: 'STRING'},
            description: 'Actionable checklist items extracted from the note, or empty array.',
          },
        },
        required: ['tags', 'summary', 'suggestedChecklist'],
      },
    });

    const parsed = JSON.parse(rawText) as {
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

    return jsonResponse({
      tags: cleanTags,
      summary: cleanSummary,
      suggestedChecklist: cleanChecklist,
    });
  } catch (error) {
    const err = error as {message?: string; status?: number};
    const status = typeof err.status === 'number' && err.status >= 400 ? err.status : 500;
    return jsonResponse({error: err.message || 'Failed to organize note with Gemini.'}, status);
  }
}

export async function handleAskRequest(request: Request, env: CloudflareEnv): Promise<Response> {
  try {
    if (!env?.GEMINI_API_KEY) {
      return jsonResponse({error: 'GEMINI_API_KEY is not configured in Cloudflare secrets.'}, 500);
    }

    const {question = '', notes = [], history = [], galaxyMemory = [], language = 'en'} =
      (await request.json()) as AskNotesBody;
    const trimmedQuestion = question.trim();

    if (!trimmedQuestion) {
      return jsonResponse({error: 'Please enter a question to ask your notes.'}, 400);
    }

    const validNotes = Array.isArray(notes) ? notes : [];
    const validMemory = Array.isArray(galaxyMemory)
      ? galaxyMemory.map((m) => String(m).trim()).filter(Boolean).slice(0, 20)
      : [];

    if (validNotes.length === 0 && validMemory.length === 0) {
      return jsonResponse({
        answer:
          language === 'my'
            ? 'ရှာဖွေရန် မှတ်စုများ မရှိသေးပါ။'
            : 'You do not have any notes yet to search through.',
        matchedNoteIds: [],
      });
    }

    const formattedNotes = validNotes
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

    const formattedGalaxyMemory =
      validMemory.length > 0
        ? `\n\nGalaxy Tunnel Config Change Memory (servers.txt updates):\n${validMemory
            .map((entry) => `- ${entry}`)
            .join('\n')}`
        : '';

    const formattedHistory =
      Array.isArray(history) && history.length > 0
        ? `Previous Conversation:\n${history
            .slice(-6)
            .map((t) => `${t.role === 'user' ? 'User' : 'Assistant'}: ${t.text}`)
            .join('\n')}\n\n`
        : '';

    const rawText = await callGeminiGenerateContent({
      apiKey: env.GEMINI_API_KEY,
      prompt: `${formattedHistory}Current Question: ${trimmedQuestion}\n\nSaved Notes:\n${formattedNotes || '(No text notes)'}${formattedGalaxyMemory}`,
      systemInstruction: `You are the Ask Notes assistant for a personal note app. Answer the user question directly and concisely using ONLY the provided Saved Notes, Galaxy Tunnel Config Change Memory, and prior conversation context. Match the language of the user question (if ambiguous, prefer ${language === 'my' ? 'Burmese' : 'English'}). Include only the IDs of notes that directly contributed to your answer in matchedNoteIds. If none of the notes or logs answer the question, state that clearly and return an empty matchedNoteIds array.`,
      responseSchema: {
        type: 'OBJECT',
        properties: {
          answer: {
            type: 'STRING',
            description: 'Direct, clear answer synthesized from the saved notes.',
          },
          matchedNoteIds: {
            type: 'ARRAY',
            items: {type: 'STRING'},
            description: 'Exact IDs of the notes referenced in the answer.',
          },
        },
        required: ['answer', 'matchedNoteIds'],
      },
    });

    const parsed = JSON.parse(rawText) as {
      answer?: string;
      matchedNoteIds?: string[];
    };

    const validIds = new Set(validNotes.map((n) => n.id));
    const matchedNoteIds = Array.isArray(parsed.matchedNoteIds)
      ? parsed.matchedNoteIds.filter((id) => validIds.has(id))
      : [];

    return jsonResponse({
      answer: (parsed.answer || 'No matching information found in your notes.').trim(),
      matchedNoteIds,
    });
  } catch (error) {
    const err = error as {message?: string; status?: number};
    const status = typeof err.status === 'number' && err.status >= 400 ? err.status : 500;
    return jsonResponse({error: err.message || 'Failed to query notes with Gemini.'}, status);
  }
}

export async function handleTransformRequest(
  request: Request,
  env: CloudflareEnv
): Promise<Response> {
  try {
    if (!env?.GEMINI_API_KEY) {
      return jsonResponse({error: 'GEMINI_API_KEY is not configured in Cloudflare secrets.'}, 500);
    }

    const {title = '', content = '', action = 'polish'} =
      (await request.json()) as TransformNoteBody;
    if (!title.trim() && !content.trim()) {
      return jsonResponse({error: 'Note title and content are empty.'}, 400);
    }

    const instructionMap: Record<'polish' | 'translate_my' | 'translate_en', string> = {
      polish:
        'Polish the note title and content so they are crisp, clear, and well-structured while preserving the original meaning, tone, and language (e.g., Burmese stays Burmese, English stays English). Keep formatting clean.',
      translate_my:
        'Translate the note title and content accurately into natural, clear Burmese (Myanmar language). Preserve formatting and line breaks.',
      translate_en:
        'Translate the note title and content accurately into natural, clear English. Preserve formatting and line breaks.',
    };

    const rawText = await callGeminiGenerateContent({
      apiKey: env.GEMINI_API_KEY,
      prompt: `Title: ${title.trim()}\n\nContent:\n${content.trim()}`,
      systemInstruction: instructionMap[action] || instructionMap.polish,
      responseSchema: {
        type: 'OBJECT',
        properties: {
          title: {
            type: 'STRING',
            description: 'Transformed note title (empty string if original title was empty).',
          },
          content: {
            type: 'STRING',
            description: 'Transformed note content.',
          },
        },
        required: ['title', 'content'],
      },
    });

    const parsed = JSON.parse(rawText) as {
      title?: string;
      content?: string;
    };

    return jsonResponse({
      title: typeof parsed.title === 'string' ? parsed.title.trim() : title.trim(),
      content: typeof parsed.content === 'string' ? parsed.content.trim() : content.trim(),
    });
  } catch (error) {
    const err = error as {message?: string; status?: number};
    const status = typeof err.status === 'number' && err.status >= 400 ? err.status : 500;
    return jsonResponse({error: err.message || 'Failed to transform note with Gemini.'}, status);
  }
}
