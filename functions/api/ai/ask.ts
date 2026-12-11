import {handleAskRequest, type CloudflareEnv} from '../../../cloudflare/ai-handlers';

export const onRequestPost = async (context: {
  request: Request;
  env: CloudflareEnv;
}): Promise<Response> => {
  return handleAskRequest(context.request, context.env);
};
