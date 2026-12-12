import type {CloudflareEnv} from '../../../cloudflare/ai-handlers';
import {handleGalaxyAiEdit} from '../../../cloudflare/galaxy-handlers';

export const onRequestPost = async (context: {
  request: Request;
  env: CloudflareEnv;
}): Promise<Response> => {
  return handleGalaxyAiEdit(context.request, context.env);
};
