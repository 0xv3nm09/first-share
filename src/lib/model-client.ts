// The model client — ONE file owns it (workbook §20 module rule).
// Vultr Serverless Inference, OpenAI-compatible chat completions over fetch
// (the `openai` package is deliberately not installed: fewer deps, fewer failure
// surfaces). This file must never be imported by core/** (FR-12, ESLint-enforced).

export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

export type ModelClientConfig = {
  baseUrl: string;
  apiKey: string;
  timeoutMs: number;
};

export function modelClientConfig(): ModelClientConfig | null {
  const apiKey = process.env.VULTR_API_KEY;
  if (!apiKey) return null;
  return {
    baseUrl: process.env.VULTR_BASE_URL ?? "https://api.vultrinference.com/v1",
    apiKey,
    timeoutMs: Number(process.env.MODEL_TIMEOUT_MS ?? "6000"),
  };
}

export class ModelUnavailableError extends Error {
  constructor(cause: unknown) {
    super("model client unavailable");
    this.name = "ModelUnavailableError";
    this.cause = cause;
  }
}

/** One chat completion. Throws ModelUnavailableError on any failure — the caller decides the fallback. */
export async function chat(
  cfg: ModelClientConfig,
  model: string,
  messages: ChatMessage[],
  opts: { temperature?: number; maxTokens?: number; fetcher?: typeof fetch } = {},
): Promise<string> {
  const doFetch = opts.fetcher ?? fetch;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), cfg.timeoutMs);
  try {
    const res = await doFetch(`${cfg.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${cfg.apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages,
        temperature: opts.temperature ?? 0.3,
        max_tokens: opts.maxTokens ?? 600,
      }),
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`model HTTP ${res.status}`);
    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const text = json.choices?.[0]?.message?.content;
    if (!text) throw new Error("model returned no content");
    return text;
  } catch (err) {
    throw new ModelUnavailableError(err);
  } finally {
    clearTimeout(timer);
  }
}
