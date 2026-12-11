import {handleOrganizeRequest, type CloudflareEnv} from '../../../cloudflare/ai-handlers';

export const onRequestPost = async (context: {
  request: Request;
  env: CloudflareEnv;
}): Promise<Response> => {
  return handleOrganizeRequest(context.request, context.env);
};
