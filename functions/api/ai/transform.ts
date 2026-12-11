import {handleTransformRequest, type CloudflareEnv} from '../../../cloudflare/ai-handlers';

export const onRequestPost = async (context: {
  request: Request;
  env: CloudflareEnv;
}): Promise<Response> => {
  return handleTransformRequest(context.request, context.env);
};
