import Anthropic from '@anthropic-ai/sdk';
import Groq from 'groq-sdk';
import OpenAI from 'openai';

export interface APIResponse {
  text: string;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  model: string;
  provider: string;
}

export interface AIProvider {
  callModel(model: string, prompt: string, maxTokens?: number): Promise<APIResponse>;
}

export class AnthropicProvider implements AIProvider {
  private client: Anthropic;

  constructor(apiKey: string) {
    this.client = new Anthropic({ apiKey });
  }

  async callModel(model: string, prompt: string, maxTokens: number = 1024): Promise<APIResponse> {
    const response = await this.client.messages.create({
      model,
      max_tokens: maxTokens,
      messages: [{ role: 'user', content: prompt }]
    });

    let responseText = '';
    for (const block of response.content) {
      if (block.type === 'text') {
        responseText += block.text;
      }
    }

    return {
      text: responseText,
      inputTokens: response.usage.input_tokens,
      outputTokens: response.usage.output_tokens,
      totalTokens: response.usage.input_tokens + response.usage.output_tokens,
      model: response.model,
      provider: 'anthropic'
    };
  }
}

export class GroqProvider implements AIProvider {
  private client: Groq;

  constructor(apiKey: string) {
    this.client = new Groq({ apiKey });
  }

  async callModel(model: string, prompt: string, maxTokens: number = 1024): Promise<APIResponse> {
    const response = await this.client.chat.completions.create({
      messages: [{ role: 'user', content: prompt }],
      model: model,
      max_tokens: maxTokens
    });

    return {
      text: response.choices[0]?.message?.content || '',
      inputTokens: response.usage?.prompt_tokens || 0,
      outputTokens: response.usage?.completion_tokens || 0,
      totalTokens: response.usage?.total_tokens || 0,
      model: response.model,
      provider: 'groq'
    };
  }
}

export class OpenRouterProvider implements AIProvider {
  private client: OpenAI;

  constructor(apiKey: string) {
    this.client = new OpenAI({
      baseURL: 'https://openrouter.ai/api/v1',
      apiKey: apiKey,
      defaultHeaders: {
        'HTTP-Referer': 'https://vscode-ai-router.local',
        'X-Title': 'AI Router VS Code Extension',
      }
    });
  }

  async callModel(model: string, prompt: string, maxTokens: number = 1024): Promise<APIResponse> {
    const response = await this.client.chat.completions.create({
      messages: [{ role: 'user', content: prompt }],
      model: model,
      max_tokens: maxTokens
    });

    return {
      text: response.choices[0]?.message?.content || '',
      inputTokens: response.usage?.prompt_tokens || 0,
      outputTokens: response.usage?.completion_tokens || 0,
      totalTokens: response.usage?.total_tokens || 0,
      model: response.model,
      provider: 'openrouter'
    };
  }
}

export class GitHubProvider implements AIProvider {
  private client: OpenAI;

  constructor(apiKey: string) {
    this.client = new OpenAI({
      baseURL: 'https://models.inference.ai.azure.com',
      apiKey: apiKey
    });
  }

  async callModel(model: string, prompt: string, maxTokens: number = 1024): Promise<APIResponse> {
    const response = await this.client.chat.completions.create({
      messages: [{ role: 'user', content: prompt }],
      model: model,
      max_tokens: maxTokens
    });

    return {
      text: response.choices[0]?.message?.content || '',
      inputTokens: response.usage?.prompt_tokens || 0,
      outputTokens: response.usage?.completion_tokens || 0,
      totalTokens: response.usage?.total_tokens || 0,
      model: response.model,
      provider: 'github'
    };
  }
}
