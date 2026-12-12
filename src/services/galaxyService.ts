import {auth} from '../lib/firebase';
import type {
  GalaxyAiEditResponse,
  GalaxyPublishResponse,
  GalaxyServersResponse,
  Language,
} from '../types/note';

export const GALAXY_ADMIN_EMAIL = 'saiwinnyeintun2580@gmail.com';

export interface ParsedServerNode {
  index: number;
  protocol: string;
  label: string;
  host: string;
  port: string;
  raw: string;
}

async function getAdminAuthHeaders(): Promise<Record<string, string>> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Please sign in with your Google admin account first.');
  }
  const token = await currentUser.getIdToken();
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

export function extractNodeUrisFromText(text: string): string[] {
  if (!text) return [];
  const matches = text.match(/(?:vless|trojan|vmess|ss):\/\/[^\s]+/gi) ?? [];
  return matches.map((m) => m.trim()).filter(Boolean);
}

export function parseServerNodes(content: string): ParsedServerNode[] {
  const lines = content
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  return lines.map((raw, idx) => {
    const protoMatch = raw.match(/^([a-z0-9]+):\/\//i);
    const protocol = protoMatch ? protoMatch[1].toUpperCase() : 'NODE';

    let label = `Node ${idx + 1}`;
    const hashIdx = raw.indexOf('#');
    if (hashIdx !== -1) {
      const rawFrag = raw.slice(hashIdx + 1).trim();
      if (rawFrag) {
        try {
          label = decodeURIComponent(rawFrag);
        } catch {
          label = rawFrag;
        }
      }
    }

    let host = '';
    let port = '';
    if (protocol === 'VMESS') {
      try {
        const b64 = raw.slice(8).split('#')[0].trim();
        const json = JSON.parse(atob(b64)) as {add?: string; host?: string; port?: string | number; ps?: string};
        host = json.host || json.add || '';
        port = json.port ? String(json.port) : '';
        if (json.ps && hashIdx === -1) label = json.ps;
      } catch {
        // ignore invalid vmess base64
      }
    } else {
      const sniMatch = raw.match(/[?&]sni=([^&#]+)/i);
      const hostMatch = raw.match(/[?&]host=([^&#]+)/i);
      const atHostPort = raw.match(/@([^:/?#]+):(\d+)/);
      host = (sniMatch?.[1] || hostMatch?.[1] || atHostPort?.[1] || '').trim();
      port = atHostPort?.[2] || '443';
      try {
        host = decodeURIComponent(host);
      } catch {
        // keep raw
      }
    }

    return {
      index: idx,
      protocol,
      label,
      host: host || 'unknown',
      port: port || '443',
      raw,
    };
  });
}

export async function fetchGalaxyServers(): Promise<GalaxyServersResponse> {
  const headers = await getAdminAuthHeaders();
  const res = await fetch('/api/galaxy/servers', {
    method: 'GET',
    headers,
  });
  const data = (await res.json()) as GalaxyServersResponse & {error?: string};
  if (!res.ok) {
    throw new Error(data.error || 'Failed to load servers.txt from GitHub.');
  }
  return data;
}

export async function aiEditGalaxyServers(params: {
  instruction: string;
  currentContent: string;
  noteContent?: string;
  historySummary?: string[];
  language?: Language;
}): Promise<GalaxyAiEditResponse> {
  const headers = await getAdminAuthHeaders();
  const res = await fetch('/api/galaxy/ai-edit', {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });
  const data = (await res.json()) as GalaxyAiEditResponse & {error?: string};
  if (!res.ok) {
    throw new Error(data.error || 'AI agent could not process servers.txt.');
  }
  return data;
}

export async function publishGalaxyServers(params: {
  content: string;
  sha?: string;
  commitMessage?: string;
}): Promise<GalaxyPublishResponse> {
  const headers = await getAdminAuthHeaders();
  const res = await fetch('/api/galaxy/servers', {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });
  const data = (await res.json()) as GalaxyPublishResponse & {error?: string};
  if (!res.ok) {
    throw new Error(data.error || 'Failed to publish servers.txt to GitHub.');
  }
  return data;
}
