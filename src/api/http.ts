import type {
  APIRequest,
  APIRequestContext,
  APIResponse,
} from "@playwright/test";

/** Tạo context gọi API Toolshop với cấu hình chung (baseURL + Accept JSON). */
export function newApiContext(
  request: APIRequest,
  baseURL: string,
): Promise<APIRequestContext> {
  return request.newContext({
    baseURL,
    extraHTTPHeaders: {
      Accept: "application/json",
    },
  });
}

export async function ensureOk(response: APIResponse): Promise<void> {
  if (!response.ok()) {
    const body = await response.text();
    throw new Error(
      `Request failed: ${response.url()} → ${response.status()} ${response.statusText()}\n` +
        `Body: ${body.slice(0, 500)}`,
    );
  }
}

export async function parseJson<T>(response: APIResponse): Promise<T> {
  await ensureOk(response);
  return (await response.json()) as T;
}
