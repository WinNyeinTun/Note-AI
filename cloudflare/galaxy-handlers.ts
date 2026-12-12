import firebaseConfig from '../firebase-applet-config.json';
import type {CloudflareEnv} from './ai-handlers';

const MODEL_ID = 'gemini-4-hydrogen';
const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
const DEFAULT_ADMIN_EMAIL = 'saiwinnyeintun2580@gmail.com';
const DEFAULT_REPO = 'proxzero/galaxy-subdomain';
const DEFAULT_BRANCH = 'main';
const DEFAULT_FILE_PATH = 'servers.txt';
const ALLOWED_PROTOCOLS = /^(vless|trojan|vmess|ss):\/\//i;

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

function decodeBase64Utf8(base64: string): string {
  const clean = base64.replace(/\s+/g, '');
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

function encodeBase64Utf8(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function decodeJwtPayload(token: string): {aud?: string} | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const pad = base64.length % 4 === 0 ? '' : '='.repeat(4 - (base64.length % 4));
    const json = decodeBase64Utf8(base64 + pad);
    return JSON.parse(json) as {aud?: string};
  } catch {
    return null;
  }
}

export async function verifyAdminToken(
  request: Request,
  env: CloudflareEnv
): Promise<{ok: true; email: string; uid: string} | {ok: false; response: Response}> {
  const authHeader = request.headers.get('Authorization') || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match || !match[1]) {
    return {
      ok: false,
      response: jsonResponse({error: 'Sign in with your Google admin account to manage nodes.'}, 401),
    };
  }

  const idToken = match[1].trim();
  const payload = decodeJwtPayload(idToken);
  if (!payload || payload.aud !== firebaseConfig.projectId) {
    return {
      ok: false,
      response: jsonResponse({error: 'Invalid Firebase authentication token.'}, 401),
    };
  }

  const verifyUrl = `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(
    firebaseConfig.apiKey
  )}`;
  const verifyRes = await fetch(verifyUrl, {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({idToken}),
  });

  if (!verifyRes.ok) {
    return {
      ok: false,
      response: jsonResponse({error: 'Authentication session expired. Please sign in again.'}, 401),
    };
  }

  const data = (await verifyRes.json()) as {
    users?: Array<{localId?: string; email?: string; emailVerified?: boolean}>;
  };
  const user = data.users?.[0];
  if (!user || !user.email || !user.emailVerified) {
    return {
      ok: false,
      response: jsonResponse({error: 'Verified Google account required.'}, 403),
    };
  }

  const allowedEmail = (env?.ADMIN_EMAIL || DEFAULT_ADMIN_EMAIL).trim().toLowerCase();
  if (user.email.trim().toLowerCase() !== allowedEmail) {
    return {
      ok: false,
      response: jsonResponse(
        {error: `Access restricted to admin account (${allowedEmail}).`},
        403
      ),
    };
  }

  return {ok: true, email: user.email, uid: user.localId || ''};
}

function getRepoConfig(env: CloudflareEnv) {
  const rawRepo = (env?.GALAXY_GITHUB_REPO || DEFAULT_REPO).trim();
  const rawBranch = (env?.GALAXY_GITHUB_BRANCH || DEFAULT_BRANCH).trim();
  const rawPath = (env?.GALAXY_GITHUB_PATH || DEFAULT_FILE_PATH).trim().replace(/^\/+/, '');

  if (!/^[a-zA-Z0-9._-]+\/[a-zA-Z0-9._-]+$/.test(rawRepo)) {
    throw new Error('Invalid GALAXY_GITHUB_REPO format. Expected owner/repo.');
  }
  if (!/^[a-zA-Z0-9._/-]+$/.test(rawBranch) || rawBranch.includes('..')) {
    throw new Error('Invalid GALAXY_GITHUB_BRANCH format.');
  }
  if (!/^[a-zA-Z0-9._/-]+$/.test(rawPath) || rawPath.includes('..')) {
    throw new Error('Invalid GALAXY_GITHUB_PATH format.');
  }

  return {repo: rawRepo, branch: rawBranch, path: rawPath};
}

export function normalizeAndValidateServersContent(rawContent: string): {
  ok: true;
  content: string;
  nodeCount: number;
} | {
  ok: false;
  error: string;
} {
  if (typeof rawContent !== 'string') {
    return {ok: false, error: 'servers.txt content must be a string.'};
  }
  if (rawContent.length > 50000) {
    return {ok: false, error: 'servers.txt content exceeds 50,000 character limit.'};
  }

  const lines = rawContent
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    return {ok: false, error: 'servers.txt must contain at least one valid node URI.'};
  }
  if (lines.length > 300) {
    return {ok: false, error: 'Too many nodes (maximum 300 entries).'};
  }

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (!ALLOWED_PROTOCOLS.test(line)) {
      return {
        ok: false,
        error: `Line ${i + 1} is not a valid vless://, trojan://, vmess://, or ss:// URI.`,
      };
    }
  }

  return {
    ok: true,
    content: lines.join('\n') + '\n',
    nodeCount: lines.length,
  };
}

async function fetchGithubServersFile(
  repo: string,
  branch: string,
  filePath: string,
  token?: string
): Promise<{content: string; sha: string; htmlUrl: string}> {
  const apiUrl = `https://api.github.com/repos/${repo}/contents/${filePath}?ref=${encodeURIComponent(
    branch
  )}`;
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'Mononote-Galaxy-Admin',
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(apiUrl, {headers});
  const text = await res.text();
  let parsed: {content?: string; sha?: string; html_url?: string; message?: string} = {};
  try {
    parsed = JSON.parse(text) as typeof parsed;
  } catch {
    throw new Error(`GitHub API error (${res.status}): ${text.slice(0, 180)}`);
  }

  if (!res.ok) {
    throw new Error(parsed.message || `Failed to read ${filePath} from GitHub (${res.status}).`);
  }

  const decoded = typeof parsed.content === 'string' ? decodeBase64Utf8(parsed.content) : '';
  return {
    content: decoded,
    sha: parsed.sha || '',
    htmlUrl: parsed.html_url || `https://github.com/${repo}/blob/${branch}/${filePath}`,
  };
}

export async function handleGalaxyGetServers(
  request: Request,
  env: CloudflareEnv
): Promise<Response> {
  try {
    const authResult = await verifyAdminToken(request, env);
    if (!authResult.ok) return authResult.response;

    const {repo, branch, path} = getRepoConfig(env);
    const token = env?.GITHUB_TOKEN?.trim();
    const file = await fetchGithubServersFile(repo, branch, path, token);
    const lines = file.content
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    return jsonResponse({
      content: file.content,
      sha: file.sha,
      htmlUrl: file.htmlUrl,
      repo,
      branch,
      path,
      nodeCount: lines.length,
      hasGithubToken: Boolean(token),
    });
  } catch (error) {
    const err = error as {message?: string};
    return jsonResponse({error: err.message || 'Failed to load servers.txt.'}, 500);
  }
}

export async function handleGalaxyPublishServers(
  request: Request,
  env: CloudflareEnv
): Promise<Response> {
  try {
    const authResult = await verifyAdminToken(request, env);
    if (!authResult.ok) return authResult.response;

    const token = env?.GITHUB_TOKEN?.trim();
    if (!token) {
      return jsonResponse(
        {
          error:
            'GITHUB_TOKEN is not configured in server secrets yet. Add a Fine-grained GitHub token with Contents read/write access to publish servers.txt.',
        },
        500
      );
    }

    const body = (await request.json()) as {
      content?: string;
      sha?: string;
      commitMessage?: string;
    };

    const validated = normalizeAndValidateServersContent(body.content ?? '');
    if (!validated.ok) {
      return jsonResponse({error: validated.error}, 400);
    }

    const {repo, branch, path} = getRepoConfig(env);
    let currentSha = typeof body.sha === 'string' ? body.sha.trim() : '';
    if (!currentSha) {
      const latest = await fetchGithubServersFile(repo, branch, path, token);
      currentSha = latest.sha;
    }

    const message =
      typeof body.commitMessage === 'string' && body.commitMessage.trim()
        ? body.commitMessage.trim().slice(0, 140)
        : `chore(nodes): update ${path} (${validated.nodeCount} nodes) via Mononote`;

    const putUrl = `https://api.github.com/repos/${repo}/contents/${path}`;
    const putRes = await fetch(putUrl, {
      method: 'PUT',
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        'User-Agent': 'Mononote-Galaxy-Admin',
      },
      body: JSON.stringify({
        message,
        content: encodeBase64Utf8(validated.content),
        sha: currentSha,
        branch,
      }),
    });

    const rawText = await putRes.text();
    let putData: {
      content?: {sha?: string; html_url?: string};
      commit?: {sha?: string; html_url?: string};
      message?: string;
    } = {};
    try {
      putData = JSON.parse(rawText) as typeof putData;
    } catch {
      return jsonResponse(
        {error: `GitHub publish failed (${putRes.status}): ${rawText.slice(0, 180)}`},
        putRes.status >= 400 ? putRes.status : 500
      );
    }

    if (!putRes.ok) {
      return jsonResponse(
        {error: putData.message || `GitHub publish failed (${putRes.status}).`},
        putRes.status >= 400 ? putRes.status : 500
      );
    }

    return jsonResponse({
      ok: true,
      content: validated.content,
      sha: putData.content?.sha || '',
      commitSha: putData.commit?.sha || '',
      commitUrl: putData.commit?.html_url || '',
      nodeCount: validated.nodeCount,
    });
  } catch (error) {
    const err = error as {message?: string};
    return jsonResponse({error: err.message || 'Failed to publish servers.txt to GitHub.'}, 500);
  }
}

export async function handleGalaxyAiEdit(
  request: Request,
  env: CloudflareEnv
): Promise<Response> {
  try {
    const authResult = await verifyAdminToken(request, env);
    if (!authResult.ok) return authResult.response;

    if (!env?.GEMINI_API_KEY) {
      return jsonResponse({error: 'GEMINI_API_KEY is not configured in secrets.'}, 500);
    }

    const body = (await request.json()) as {
      instruction?: string;
      currentContent?: string;
      noteContent?: string;
      historySummary?: string[];
      language?: 'en' | 'my';
    };

    const instruction = (body.instruction || '').trim();
    const currentContent = (body.currentContent || '').trim();
    const noteContent = (body.noteContent || '').trim();
    const historySummary = Array.isArray(body.historySummary)
      ? body.historySummary.map((s) => String(s).trim()).filter(Boolean).slice(0, 15)
      : [];
    const language = body.language === 'my' ? 'my' : 'en';

    if (!instruction && !noteContent) {
      return jsonResponse({error: 'Please enter an instruction or select note configs.'}, 400);
    }

    const memoryBlock =
      historySummary.length > 0
        ? `Previous servers.txt Change Memory (newest first):\n${historySummary
            .map((item) => `- ${item}`)
            .join('\n')}`
        : 'Previous Change Memory: (none recorded yet)';

    const prompt = [
      `User Instruction:\n${instruction || 'Merge or update servers.txt using the provided note configs cleanly.'}`,
      noteContent ? `Note Content / Config Snippets:\n${noteContent}` : '',
      memoryBlock,
      `Current Live servers.txt:\n${currentContent || '(empty)'}`,
    ]
      .filter(Boolean)
      .join('\n\n---\n\n');

    const endpoint = `${GEMINI_API_BASE}/${MODEL_ID}:generateContent`;
    const geminiRes = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': env.GEMINI_API_KEY,
        'User-Agent': 'aistudio-build',
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [
            {
              text: `You are the Galaxy Tunnel Config Agent managing proxzero/galaxy-subdomain/servers.txt.
Each non-empty line in updatedContent MUST be a valid VPN URI starting with vless://, trojan://, vmess://, or ss://.
Rules:
1. Never alter existing working UUIDs, hosts, ports, SNIs, or paths unless the user explicitly asks to change or remove them.
2. Keep the clean "#GT-XX · Protocol TLS" label convention when numbering or adding nodes unless specified otherwise.
3. For safety on VLESS/Trojan links, keep allowInsecure=0 and insecure=0 unless explicitly requested otherwise.
4. Use the Previous Change Memory to stay consistent with prior edits (e.g., if the user says "undo last remove" or "continue numbering").
5. Write summary in ${language === 'my' ? 'natural Burmese (concise 1 sentence)' : 'concise English (1 sentence)'}.`,
            },
          ],
        },
        contents: [{role: 'user', parts: [{text: prompt}]}],
        generationConfig: {
          responseMimeType: 'application/json',
          thinkingConfig: {thinkingLevel: 'LOW'},
          responseSchema: {
            type: 'OBJECT',
            properties: {
              updatedContent: {
                type: 'STRING',
                description: 'Complete updated servers.txt content, one URI per line.',
              },
              summary: {
                type: 'STRING',
                description: 'Concise 1-sentence summary of the changes made.',
              },
              action: {
                type: 'STRING',
                enum: ['add', 'update', 'remove', 'reorder', 'sync'],
              },
              commitMessage: {
                type: 'STRING',
                description: 'Short git commit message under 80 characters.',
              },
            },
            required: ['updatedContent', 'summary', 'action', 'commitMessage'],
          },
        },
      }),
    });

    const rawText = await geminiRes.text();
    let geminiData: {
      candidates?: Array<{content?: {parts?: Array<{text?: string}>}}>;
      error?: {message?: string};
    } = {};
    try {
      geminiData = JSON.parse(rawText) as typeof geminiData;
    } catch {
      return jsonResponse(
        {error: `Gemini API failed (${geminiRes.status}): ${rawText.slice(0, 180)}`},
        geminiRes.status >= 400 ? geminiRes.status : 500
      );
    }

    if (!geminiRes.ok) {
      return jsonResponse(
        {error: geminiData.error?.message || `Gemini API failed (${geminiRes.status}).`},
        geminiRes.status >= 400 ? geminiRes.status : 500
      );
    }

    const answerJson = geminiData.candidates?.[0]?.content?.parts?.[0]?.text ?? '{}';
    const parsed = JSON.parse(answerJson.trim()) as {
      updatedContent?: string;
      summary?: string;
      action?: 'add' | 'update' | 'remove' | 'reorder' | 'sync';
      commitMessage?: string;
    };

    const validated = normalizeAndValidateServersContent(parsed.updatedContent ?? '');
    if (!validated.ok) {
      return jsonResponse(
        {error: `AI generated invalid node lines: ${validated.error}`},
        422
      );
    }

    return jsonResponse({
      updatedContent: validated.content,
      nodeCount: validated.nodeCount,
      summary: (parsed.summary || 'Updated servers.txt configuration.').trim().slice(0, 900),
      action: parsed.action || 'update',
      commitMessage: (parsed.commitMessage || 'chore(nodes): update servers.txt via AI Agent')
        .trim()
        .slice(0, 120),
    });
  } catch (error) {
    const err = error as {message?: string};
    return jsonResponse({error: err.message || 'AI agent failed to edit servers.txt.'}, 500);
  }
}
