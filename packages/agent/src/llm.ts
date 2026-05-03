export type LlmMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

/**
 * Minimal interface that every LLM provider must satisfy.
 * Only chat-style text completion is required for the MVP.
 */
export type LlmProvider = {
  complete(messages: LlmMessage[]): Promise<string>;
};

export type OpenAiProviderOptions = {
  /** OpenAI-compatible base URL. Defaults to https://api.openai.com/v1 */
  baseUrl?: string;
  apiKey: string;
  /** Model name. Defaults to gpt-4o-mini */
  model?: string;
};

/**
 * OpenAI-compatible provider. Works with OpenAI, Azure OpenAI,
 * Anthropic (via compatibility layer), Ollama, and any other
 * service that implements the /chat/completions endpoint.
 */
export function createOpenAiProvider(options: OpenAiProviderOptions): LlmProvider {
  const baseUrl = (options.baseUrl ?? "https://api.openai.com/v1").replace(/\/$/, "");
  const model = options.model ?? "gpt-4o-mini";

  return {
    async complete(messages) {
      const response = await fetch(`${baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${options.apiKey}`
        },
        body: JSON.stringify({ model, messages, temperature: 0.2 })
      });

      if (!response.ok) {
        const text = await response.text().catch(() => "");
        throw new Error(`LLM provider ${response.status}: ${text}`);
      }

      type ChatResponse = {
        choices: { message: { content: string } }[];
      };
      const data = (await response.json()) as ChatResponse;
      return data.choices[0]?.message?.content ?? "";
    }
  };
}

/**
 * Build an LlmProvider from environment variables, or return undefined
 * if LLM_API_KEY is not set. The agent will fall back to rule-based
 * conclusions when no provider is configured.
 *
 * Environment variables:
 *   LLM_API_KEY   — required to enable LLM
 *   LLM_BASE_URL  — OpenAI-compatible base URL (default: https://api.openai.com/v1)
 *   LLM_MODEL     — model name (default: gpt-4o-mini)
 */
export function createProviderFromEnv(): LlmProvider | undefined {
  const apiKey = process.env.LLM_API_KEY;
  if (!apiKey) return undefined;

  return createOpenAiProvider({
    apiKey,
    baseUrl: process.env.LLM_BASE_URL,
    model: process.env.LLM_MODEL
  });
}
