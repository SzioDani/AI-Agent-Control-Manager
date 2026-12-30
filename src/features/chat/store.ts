"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import {
  appendMessage,
  createConversation,
  deleteConversation,
  ensureSessionAction,
  forkConversation,
  getConversation,
  listConversations,
  renameConversation,
} from "@/app/actions/conversations";
import type { ChatMessage, ConversationSummary, Role, Usage } from "@/lib/types";
import { CUSTOM_PROVIDER_ID, findModel, findProvider, resolveModelId } from "./catalog";
import { describeLlmError, LlmError, streamDirect, streamViaRelay } from "./llm";
import { toPromptMessage, type PromptMessage } from "./prompt";
import { computeCost, estimatePromptTokens, estimateTokens } from "./tokens";
import { adjacentLeaf, buildPath, latestLeaf } from "./tree";

export type SessionStatus = "idle" | "pending" | "ready" | "local" | "error";
export type Transport = "direct" | "relay";
export type NoticeTone = "info" | "error" | "success";

interface KeyEntry {
  key: string;
  addedAt: number;
}

export interface CustomModel {
  baseUrl: string;
  modelId: string;
  contextWindow: number;
}

export interface TokenState {
  prompt: number;
  completion: number;
  estimated: boolean;
  lastPrompt: number | null;
  cost: number | null;
}

const KEY_TTL_MS = 8 * 60 * 60 * 1000;
const DEFAULT_CUSTOM: CustomModel = { baseUrl: "", modelId: "", contextWindow: 128_000 };
const FLUSH_MS = 48;
const DEFAULT_TITLE = "Nuova conversazione";

function deriveTitle(content: string): string {
  const firstLine = content.trim().split("\n")[0] ?? "";
  return firstLine.length > 60 ? `${firstLine.slice(0, 60)}...` : firstLine || DEFAULT_TITLE;
}

function liveKey(entry: KeyEntry | undefined): KeyEntry | undefined {
  if (!entry) return undefined;
  return Date.now() - entry.addedAt > KEY_TTL_MS ? undefined : entry;
}

export interface ChatState {
  session: { status: SessionStatus; error?: string };
  status: "idle" | "sending";
  notice: { id: number; text: string; tone: NoticeTone } | null;

  conversations: ConversationSummary[];
  activeId: string | null;
  messages: ChatMessage[];
  leafId: string | null;
  streaming: { parentId: string | null; text: string } | null;

  providerId: string;
  modelId: string;
  customModel: CustomModel;
  transport: Transport;
  apiKeys: Record<string, KeyEntry>;
  tokens: TokenState;

  ui: {
    sidebarOpen: boolean;
    paletteOpen: boolean;
    modelOpen: boolean;
    keysOpen: boolean;
    keysProvider: string;
    tokenOpen: boolean;
    confirmDeleteId: string | null;
    renameId: string | null;
  };

  init: () => Promise<void>;
  notify: (text: string, tone?: NoticeTone) => void;
  dismissNotice: (id: number) => void;

  openConversation: (id: string, options?: { silent?: boolean }) => Promise<void>;
  newChat: () => void;
  send: (text: string) => Promise<void>;
  regenerate: (assistantMessageId?: string) => Promise<void>;
  stop: () => void;
  switchSibling: (messageId: string, direction: -1 | 1) => void;
  fork: (messageId: string) => Promise<void>;
  removeConversation: (id: string) => void;
  commitRemove: () => Promise<void>;
  commitRename: (title: string) => Promise<void>;

  selectModel: (providerId: string, modelId: string) => void;
  setCustomModel: (patch: Partial<CustomModel>) => void;
  setApiKey: (providerId: string, key: string) => void;
  clearApiKey: (providerId: string) => void;
  activeKey: (providerId: string) => KeyEntry | undefined;

  toggleSidebar: (open?: boolean) => void;
  openPalette: () => void;
  openModelPicker: () => void;
  openKeys: (providerId?: string) => void;
  toggleTokenPanel: () => void;
  closeDialogs: () => void;
  askDelete: (id: string) => void;
  startRename: (id: string) => void;
}

let abortController: AbortController | null = null;
let noticeCounter = 0;

function aggregateTokens(messages: ChatMessage[], providerId: string, modelId: string, customModel: CustomModel): TokenState {
  let prompt = 0;
  let completion = 0;
  let estimated = false;
  let lastPrompt: number | null = null;
  let cost: number | null = 0;
  for (const message of messages) {
    if (!message.usage) continue;
    prompt += message.usage.promptTokens ?? 0;
    completion += message.usage.completionTokens ?? 0;
    estimated = estimated || message.usage.estimated;
    if (message.role === "assistant") lastPrompt = message.usage.promptTokens;
    const model = findModel(message.provider ?? providerId, message.model ?? modelId);
    const messageCost = computeCost(message.usage, model);
    cost = cost === null || messageCost === null ? null : cost + messageCost;
  }
  return { prompt, completion, estimated, lastPrompt, cost };
}

export const useChatStore = create<ChatState>()(
  persist(
    (set, get) => {
      const persistMessage = async (input: {
        conversationId: string;
        parentId: string | null;
        role: Role;
        content: string;
        provider: string | null;
        model: string | null;
        usage: Usage | null;
      }): Promise<ChatMessage | null> => {
        if (get().session.status === "local") {
          return { id: crypto.randomUUID(), createdAt: new Date().toISOString(), ...input };
        }
        const result = await appendMessage(input);
        if (!result.ok) {
          get().notify(result.error, "error");
          return null;
        }
        return result.data;
      };

      const createIfNeeded = async (): Promise<string | null> => {
        const state = get();
        if (state.activeId) return state.activeId;
        const model = resolveModelId(state.providerId, state.modelId, state.customModel.modelId);
        if (state.session.status === "local") {
          const conversation: ConversationSummary = {
            id: crypto.randomUUID(),
            title: DEFAULT_TITLE,
            provider: state.providerId,
            model,
            forkedFromId: null,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          };
          set({ activeId: conversation.id, conversations: [conversation, ...state.conversations], messages: [], leafId: null });
          return conversation.id;
        }
        const result = await createConversation({ provider: state.providerId, model });
        if (!result.ok) {
          get().notify(result.error, "error");
          return null;
        }
        set({ activeId: result.data.id, conversations: [result.data, ...state.conversations], messages: [], leafId: null });
        return result.data.id;
      };

      const runCompletion = async (conversationId: string, parentId: string | null, payload: PromptMessage[]) => {
        const state = get();
        const provider = findProvider(state.providerId);
        const modelId = resolveModelId(state.providerId, state.modelId, state.customModel.modelId);
        const keyEntry = liveKey(state.apiKeys[state.providerId]);
        const baseUrl = state.providerId === CUSTOM_PROVIDER_ID ? state.customModel.baseUrl : provider.baseUrl;

        if (!keyEntry) {
          set((s) => ({ status: "idle", ui: { ...s.ui, keysOpen: true, keysProvider: state.providerId } }));
          return;
        }
        if (!modelId) {
          set({ status: "idle" });
          get().notify("Seleziona un modello prima di inviare.", "error");
          return;
        }
        if (!baseUrl.trim()) {
          set({ status: "idle" });
          get().openModelPicker();
          get().notify("Configura l'indirizzo dell'endpoint personalizzato.", "error");
          return;
        }

        abortController = new AbortController();
        set({ status: "sending", streaming: { parentId, text: "" } });

        let buffer = "";
        let flushTimer: ReturnType<typeof setTimeout> | null = null;
        const flush = () => {
          flushTimer = null;
          if (!buffer) return;
          const chunk = buffer;
          buffer = "";
          set((s) => ({ streaming: s.streaming ? { ...s.streaming, text: s.streaming.text + chunk } : s.streaming }));
        };
        const onDelta = (text: string) => {
          buffer += text;
          if (!flushTimer) flushTimer = setTimeout(flush, FLUSH_MS);
        };

        let usage: Usage | null = null;
        const includeUsage = state.providerId !== CUSTOM_PROVIDER_ID && provider.supportsUsage;
        const options = {
          baseUrl: baseUrl.trim(),
          apiKey: keyEntry.key,
          model: modelId,
          messages: payload,
          includeUsage,
          signal: abortController.signal,
          onDelta,
          onUsage: (value: Usage) => {
            usage = value;
          },
        };

        let outcome: "done" | "error" | "aborted" = "done";
        let errorMessage = "";
        try {
          if (state.transport === "direct") {
            try {
              await streamDirect(options);
            } catch (error) {
              if (error instanceof LlmError && error.kind === "network") {
                set({ transport: "relay" });
                await streamViaRelay(options);
              } else {
                throw error;
              }
            }
          } else {
            await streamViaRelay(options);
          }
        } catch (error) {
          if (error instanceof LlmError && error.kind === "aborted") outcome = "aborted";
          else {
            outcome = "error";
            errorMessage = describeLlmError(error);
          }
        }

        if (flushTimer) {
          clearTimeout(flushTimer);
          flushTimer = null;
        }
        flush();
        abortController = null;

        const finalText = get().streaming?.text ?? "";
        if (!finalText.trim()) {
          set({ status: "idle", streaming: null });
          if (outcome === "error") get().notify(errorMessage, "error");
          return;
        }

        let finalUsage: Usage | null = null;
        if (outcome === "done") {
          finalUsage = usage ?? {
            promptTokens: estimatePromptTokens(payload),
            completionTokens: estimateTokens(finalText),
            estimated: true,
          };
        }

        const saved = await persistMessage({
          conversationId,
          parentId,
          role: "assistant",
          content: finalText,
          provider: state.providerId,
          model: modelId,
          usage: finalUsage,
        });

        set((s) => {
          const messages = saved ? [...s.messages, saved] : s.messages;
          return {
            messages,
            leafId: saved ? saved.id : parentId,
            streaming: null,
            status: "idle",
            tokens: aggregateTokens(messages, s.providerId, s.modelId, s.customModel),
          };
        });

        if (outcome === "error") get().notify(`${errorMessage} La risposta parziale è stata conservata.`, "error");
        if (outcome === "aborted") get().notify("Generazione interrotta: il testo prodotto finora è stato conservato.", "info");
      };

      return {
        session: { status: "idle" },
        status: "idle",
        notice: null,
        conversations: [],
        activeId: null,
        messages: [],
        leafId: null,
        streaming: null,
        providerId: "groq",
        modelId: "llama-3.1-8b-instant",
        customModel: DEFAULT_CUSTOM,
        transport: "direct",
        apiKeys: {},
        tokens: { prompt: 0, completion: 0, estimated: false, lastPrompt: null, cost: null },
        ui: {
          sidebarOpen: false,
          paletteOpen: false,
          modelOpen: false,
          keysOpen: false,
          keysProvider: "groq",
          tokenOpen: false,
          confirmDeleteId: null,
          renameId: null,
        },

        async init() {
          if (get().session.status !== "idle") return;
          set({ session: { status: "pending" } });

          const session = await ensureSessionAction();
          if (!session.ok) {
            const local = session.error.startsWith("Supabase non configurato");
            set({ session: { status: local ? "local" : "error", error: session.error } });
            return;
          }
          set({ session: { status: "ready" } });

          const list = await listConversations();
          if (list.ok) set({ conversations: list.data });

          const activeId = get().activeId;
          if (activeId && list.ok && list.data.some((c) => c.id === activeId)) {
            await get().openConversation(activeId, { silent: true });
          } else {
            set({ activeId: null, messages: [], leafId: null });
          }
        },

        notify(text, tone = "info") {
          noticeCounter += 1;
          set({ notice: { id: noticeCounter, text, tone } });
        },

        dismissNotice(id) {
          if (get().notice?.id === id) set({ notice: null });
        },

        async openConversation(id, options) {
          if (get().status === "sending") get().stop();
          if (get().session.status === "local") {
            const existing = get().conversations.find((c) => c.id === id);
            set({ activeId: existing ? id : null, messages: [], leafId: null });
            return;
          }
          if (!options?.silent) set({ messages: [], leafId: null, activeId: id, tokens: { prompt: 0, completion: 0, estimated: false, lastPrompt: null, cost: null } });
          const result = await getConversation(id);
          if (!result.ok) {
            if (!options?.silent) get().notify(result.error, "error");
            set({ activeId: null, messages: [], leafId: null });
            return;
          }
          if (get().activeId !== id && get().activeId !== null && !options?.silent) return;
          const leaf = latestLeaf(result.data.messages);
          set({
            activeId: id,
            messages: result.data.messages,
            leafId: leaf?.id ?? null,
            tokens: aggregateTokens(result.data.messages, get().providerId, get().modelId, get().customModel),
          });
        },

        newChat() {
          if (get().status === "sending") get().stop();
          set({ activeId: null, messages: [], leafId: null, streaming: null, tokens: { prompt: 0, completion: 0, estimated: false, lastPrompt: null, cost: null } });
          set((s) => ({ ui: { ...s.ui, sidebarOpen: false } }));
        },

        async send(text) {
          const content = text.trim();
          if (!content || get().status === "sending") return;

          const conversationId = await createIfNeeded();
          if (!conversationId) return;

          const parentId = get().leafId;
          const state = get();
          const modelId = resolveModelId(state.providerId, state.modelId, state.customModel.modelId);

          const saved = await persistMessage({
            conversationId,
            parentId,
            role: "user",
            content,
            provider: state.providerId,
            model: modelId,
            usage: null,
          });
          if (!saved) return;

          const messages = [...state.messages, saved];
          set((s) => ({
            messages,
            leafId: saved.id,
            conversations: s.conversations.map((c) =>
              c.id === conversationId && c.title === DEFAULT_TITLE ? { ...c, title: deriveTitle(content) } : c,
            ),
          }));

          const path = buildPath(messages, saved.id);
          await runCompletion(conversationId, saved.id, toPromptMessage(path));
        },

        async regenerate(assistantMessageId) {
          if (get().status === "sending") return;
          const state = get();
          const target = assistantMessageId
            ? state.messages.find((m) => m.id === assistantMessageId)
            : [...state.messages].reverse().find((m) => m.role === "assistant" && m.id === state.leafId);
          if (!target) return;

          const path = buildPath(state.messages, target.parentId);
          await runCompletion(target.conversationId, target.parentId, toPromptMessage(path));
        },

        stop() {
          abortController?.abort();
        },

        switchSibling(messageId, direction) {
          const state = get();
          if (state.status === "sending") return;
          const next = adjacentLeaf(state.messages, messageId, direction);
          if (!next) return;
          set({ leafId: next.id });
        },

        async fork(messageId) {
          const state = get();
          if (state.session.status === "local") {
            get().notify("I rami richiedono Supabase: in modalità locale i messaggi non vengono salvati.", "error");
            return;
          }
          if (!state.activeId) return;
          const result = await forkConversation(state.activeId, messageId);
          if (!result.ok) {
            get().notify(result.error, "error");
            return;
          }
          set((s) => ({ conversations: [result.data, ...s.conversations.filter((c) => c.id !== result.data.id)] }));
          await get().openConversation(result.data.id);
          get().notify("Ramo creato: la conversazione originale resta invariata.", "success");
        },

        removeConversation(id) {
          if (get().status === "sending") get().stop();
          set((s) => {
            const conversations = s.conversations.filter((c) => c.id !== id);
            const wasActive = s.activeId === id;
            return {
              conversations,
              activeId: wasActive ? null : s.activeId,
              messages: wasActive ? [] : s.messages,
              leafId: wasActive ? null : s.leafId,
            };
          });
        },

        async commitRemove() {
          const id = get().ui.confirmDeleteId;
          set((s) => ({ ui: { ...s.ui, confirmDeleteId: null } }));
          if (!id) return;
          if (get().session.status !== "local") {
            const result = await deleteConversation(id);
            if (!result.ok) get().notify(result.error, "error");
          }
          get().removeConversation(id);
        },

        async commitRename(title) {
          const id = get().ui.renameId;
          set((s) => ({ ui: { ...s.ui, renameId: null } }));
          if (!id) return;
          const clean = title.trim().slice(0, 60) || DEFAULT_TITLE;
          if (get().session.status === "local") {
            set((s) => ({ conversations: s.conversations.map((c) => (c.id === id ? { ...c, title: clean } : c)) }));
            return;
          }
          const result = await renameConversation(id, clean);
          if (!result.ok) {
            get().notify(result.error, "error");
            return;
          }
          set((s) => ({ conversations: s.conversations.map((c) => (c.id === id ? result.data : c)) }));
        },

        selectModel(providerId, modelId) {
          const provider = findProvider(providerId);
          const nextModelId = modelId || provider.models[0]?.id || "";
          set({ providerId, modelId: nextModelId });
          set((s) => ({ ui: { ...s.ui, keysProvider: providerId } }));
        },

        setCustomModel(patch) {
          set((s) => ({ customModel: { ...s.customModel, ...patch } }));
        },

        setApiKey(providerId, key) {
          const clean = key.trim();
          if (!clean) return;
          const entry: KeyEntry = { key: clean, addedAt: Date.now() };
          const next = { ...get().apiKeys, [providerId]: entry };
          set({ apiKeys: next });
          if (get().ui.keysOpen) set((s) => ({ ui: { ...s.ui, keysProvider: providerId } }));
        },

        clearApiKey(providerId) {
          const next = { ...get().apiKeys };
          delete next[providerId];
          set({ apiKeys: next });
        },

        activeKey(providerId) {
          return liveKey(get().apiKeys[providerId]);
        },

        toggleSidebar(open) {
          set((s) => ({ ui: { ...s.ui, sidebarOpen: open ?? !s.ui.sidebarOpen } }));
        },

        openPalette() {
          set((s) => ({ ui: { ...s.ui, paletteOpen: true, sidebarOpen: false } }));
        },

        openModelPicker() {
          set((s) => ({ ui: { ...s.ui, modelOpen: true, sidebarOpen: false, paletteOpen: false } }));
        },

        openKeys(providerId) {
          set((s) => ({ ui: { ...s.ui, keysOpen: true, keysProvider: providerId ?? s.providerId, sidebarOpen: false } }));
        },

        toggleTokenPanel() {
          set((s) => ({ ui: { ...s.ui, tokenOpen: !s.ui.tokenOpen } }));
        },

        closeDialogs() {
          set((s) => ({
            ui: { ...s.ui, paletteOpen: false, modelOpen: false, keysOpen: false, tokenOpen: false, confirmDeleteId: null, renameId: null, sidebarOpen: false },
          }));
        },

        askDelete(id) {
          set((s) => ({ ui: { ...s.ui, confirmDeleteId: id, sidebarOpen: false } }));
        },

        startRename(id) {
          set((s) => ({ ui: { ...s.ui, renameId: id, sidebarOpen: false } }));
        },
      };
    },
    {
      name: "acm.chat.v1",
      storage: createJSONStorage(() => localStorage),
      // Solo preferenze non sensibili: le chiavi API restano in memoria e non vengono mai persistite.
      partialize: (state) => ({
        providerId: state.providerId,
        modelId: state.modelId,
        customModel: { ...state.customModel },
        transport: state.transport,
        activeId: state.activeId,
      }),
    },
  ),
);

export function estimateTextTokens(text: string): number {
  return estimateTokens(text);
}
