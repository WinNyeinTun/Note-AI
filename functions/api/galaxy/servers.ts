import type {CloudflareEnv} from '../../../cloudflare/ai-handlers';
import {
  handleGalaxyGetServers,
  handleGalaxyPublishServers,
} from '../../../cloudflare/galaxy-handlers';

export const onRequestGet = async (context: {
  request: Request;
  env: CloudflareEnv;
}): Promise<Response> => {
  return handleGalaxyGetServers(context.request, context.env);
};

export const onRequestPost = async (context: {
  request: Request;
  env: CloudflareEnv;
}): Promise<Response> => {
  return handleGalaxyPublishServers(context.request, context.env);
};
