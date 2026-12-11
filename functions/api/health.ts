import {handleHealthRequest} from '../../cloudflare/ai-handlers';

export const onRequestGet = (): Response => {
  return handleHealthRequest();
};
