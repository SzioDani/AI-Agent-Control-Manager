/**
 * Catalogo di partenza dei provider compatibili con l'API OpenAI (endpoint /chat/completions).
 * I prezzi sono indicativi, in USD per milione di token; null significa "sconosciuto".
 * Dalla Fase 2 il catalogo sarà modificabile dal pannello visuale dei modelli.
 */
export interface CatalogModel {
  id: string;
  label: string;
  contextWindow: number;
  inputPricePerM: number | null;
  outputPricePerM: number | null;
}

export interface Provider {
  id: string;
  label: string;
  baseUrl: string;
  docsUrl: string;
  /** Il provider accetta stream_options.include_usage per i token esatti. */
  supportsUsage: boolean;
  models: CatalogModel[];
}

export const CUSTOM_PROVIDER_ID = "custom";

export const PROVIDERS: Provider[] = [
  {
    id: "openai",
    label: "OpenAI",
    baseUrl: "https://api.openai.com/v1",
    docsUrl: "https://platform.openai.com/api-keys",
    supportsUsage: true,
    models: [
      { id: "gpt-4o-mini", label: "GPT-4o mini", contextWindow: 128_000, inputPricePerM: 0.15, outputPricePerM: 0.6 },
      { id: "gpt-4o", label: "GPT-4o", contextWindow: 128_000, inputPricePerM: 2.5, outputPricePerM: 10 },
    ],
  },
  {
    id: "groq",
    label: "Groq",
    baseUrl: "https://api.groq.com/openai/v1",
    docsUrl: "https://console.groq.com/keys",
    supportsUsage: true,
    models: [
      { id: "llama-3.1-8b-instant", label: "Llama 3.1 8B Instant", contextWindow: 128_000, inputPricePerM: 0.05, outputPricePerM: 0.08 },
      { id: "llama-3.3-70b-versatile", label: "Llama 3.3 70B Versatile", contextWindow: 128_000, inputPricePerM: 0.59, outputPricePerM: 0.79 },
    ],
  },
  {
    id: "zai",
    label: "Z.ai (GLM)",
    baseUrl: "https://api.z.ai/api/paas/v4",
    docsUrl: "https://docs.z.ai/guides/overview/quick-start",
    supportsUsage: false,
    models: [
      { id: "glm-4.6", label: "GLM-4.6", contextWindow: 200_000, inputPricePerM: null, outputPricePerM: null },
      { id: "glm-4.5-air", label: "GLM-4.5 Air", contextWindow: 128_000, inputPricePerM: null, outputPricePerM: null },
    ],
  },
  {
    id: "deepseek",
    label: "DeepSeek",
    baseUrl: "https://api.deepseek.com/v1",
    docsUrl: "https://platform.deepseek.com/api_keys",
    supportsUsage: true,
    models: [
      { id: "deepseek-chat", label: "DeepSeek Chat", contextWindow: 128_000, inputPricePerM: null, outputPricePerM: null },
    ],
  },
  {
    id: "openrouter",
    label: "OpenRouter",
    baseUrl: "https://openrouter.ai/api/v1",
    docsUrl: "https://openrouter.ai/settings/keys",
    supportsUsage: true,
    models: [],
  },
  {
    id: CUSTOM_PROVIDER_ID,
    label: "Endpoint personalizzato",
    baseUrl: "",
    docsUrl: "",
    supportsUsage: false,
    models: [],
  },
];

export function findProvider(id: string): Provider {
  return PROVIDERS.find((p) => p.id === id) ?? PROVIDERS[0];
}

export function findModel(providerId: string, modelId: string): CatalogModel | null {
  const provider = findProvider(providerId);
  return provider.models.find((m) => m.id === modelId) ?? null;
}

/** ID del modello da mostrare e inviare al provider. */
export function resolveModelId(providerId: string, modelId: string, customModelId: string): string {
  return providerId === CUSTOM_PROVIDER_ID ? customModelId.trim() : modelId;
}
