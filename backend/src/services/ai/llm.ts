import OpenAI from 'openai';
import { config } from '../../config.js';

let client: OpenAI | null = null;

function getClient(): OpenAI {
  if (!client) {
    client = new OpenAI({
      apiKey: config.doubao.apiKey || 'dummy',
      baseURL: config.doubao.baseUrl,
    });
  }
  return client;
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export async function chat(
  messages: ChatMessage[],
  options?: { temperature?: number; maxTokens?: number; model?: string }
): Promise<string> {
  const llm = getClient();
  const response = await llm.chat.completions.create({
    model: options?.model || config.doubao.model,
    messages,
    temperature: options?.temperature ?? 0.3,
    max_tokens: options?.maxTokens ?? 4096,
  });
  return response.choices[0]?.message?.content || '';
}

export async function chatJSON(
  messages: ChatMessage[],
  options?: { temperature?: number; maxTokens?: number }
): Promise<unknown> {
  const content = await chat(messages, { ...options, temperature: options?.temperature ?? 0.1 });
  // Extract JSON from response (may be wrapped in markdown code blocks)
  const jsonMatch = content.match(/```(?:json)?\s*([\s\S]*?)```/) || [null, content];
  return JSON.parse(jsonMatch[1].trim());
}
