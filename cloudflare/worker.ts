import {
  handleAskRequest,
  handleHealthRequest,
  handleOrganizeRequest,
  handleTransformRequest,
  type CloudflareEnv,
} from './ai-handlers';
import {
  handleGalaxyAiEdit,
  handleGalaxyGetServers,
  handleGalaxyPublishServers,
} from './galaxy-handlers';

export default {
  async fetch(request: Request, env: CloudflareEnv): Promise<Response> {
    try {
      const url = new URL(request.url);

      if (url.pathname === '/api/health' && request.method === 'GET') {
        return handleHealthRequest();
      }

      if (url.pathname === '/api/ai/organize' && request.method === 'POST') {
        return await handleOrganizeRequest(request, env);
      }

      if (url.pathname === '/api/ai/ask' && request.method === 'POST') {
        return await handleAskRequest(request, env);
      }

      if (url.pathname === '/api/ai/transform' && request.method === 'POST') {
        return await handleTransformRequest(request, env);
      }

      if (url.pathname === '/api/galaxy/servers' && request.method === 'GET') {
        return await handleGalaxyGetServers(request, env);
      }

      if (url.pathname === '/api/galaxy/servers' && request.method === 'POST') {
        return await handleGalaxyPublishServers(request, env);
      }

      if (url.pathname === '/api/galaxy/ai-edit' && request.method === 'POST') {
        return await handleGalaxyAiEdit(request, env);
      }

      if (url.pathname.startsWith('/api/')) {
        return new Response(JSON.stringify({error: 'API route not found.'}), {
          status: 404,
          headers: {'Content-Type': 'application/json; charset=utf-8'},
        });
      }

      if (env && env.ASSETS) {
        return await env.ASSETS.fetch(request);
      }

      return new Response(
        'Static assets binding (ASSETS) is not configured. Deploy using `npm run deploy:worker` (`wrangler.worker.toml`).',
        {status: 500}
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return new Response(JSON.stringify({error: `Worker runtime error: ${message}`}), {
        status: 500,
        headers: {'Content-Type': 'application/json; charset=utf-8'},
      });
    }
  },
};
