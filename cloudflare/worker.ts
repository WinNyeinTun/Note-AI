import {
  handleAskRequest,
  handleHealthRequest,
  handleOrganizeRequest,
  handleTransformRequest,
  type CloudflareEnv,
} from './ai-handlers';

export default {
  async fetch(request: Request, env: CloudflareEnv): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === '/api/health' && request.method === 'GET') {
      return handleHealthRequest();
    }

    if (url.pathname === '/api/ai/organize' && request.method === 'POST') {
      return handleOrganizeRequest(request, env);
    }

    if (url.pathname === '/api/ai/ask' && request.method === 'POST') {
      return handleAskRequest(request, env);
    }

    if (url.pathname === '/api/ai/transform' && request.method === 'POST') {
      return handleTransformRequest(request, env);
    }

    if (url.pathname.startsWith('/api/')) {
      return new Response(JSON.stringify({error: 'API route not found.'}), {
        status: 404,
        headers: {'Content-Type': 'application/json; charset=utf-8'},
      });
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response('Static assets binding (ASSETS) is not configured.', {status: 500});
  },
};
