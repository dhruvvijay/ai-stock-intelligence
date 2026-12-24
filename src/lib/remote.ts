import { EnvHttpProxyAgent, fetch as request } from "undici";
const dispatcher = new EnvHttpProxyAgent();
export async function remote(
  url: string,
  init: Parameters<typeof request>[1] = {},
) {
  return request(url, {
    dispatcher,
    redirect: "error",
    signal: AbortSignal.timeout(15000),
    ...init,
  });
}
