export interface PromptAnalysis {
  taskType: 'code' | 'text' | 'creative' | 'analysis';
  complexity: number; // 1-10
  estimatedTokens: number;
  hasCode: boolean;
  hasImages: boolean;
  instructionCount: number;
  keywords: string[];
}

export interface SelectedModel {
  provider: 'groq' | 'openrouter' | 'github';
  modelId: string;
  label: string; // human-readable name shown in logs
}

// ─── FREE MODEL POOL ────────────────────────────────────────────────────────
// All models here are 100% free with no payment required.
// Ordered within each tier by speed → capability → availability.
const FREE_MODELS: { simple: SelectedModel[]; medium: SelectedModel[]; complex: SelectedModel[] } = {

  // Tier 1 – Simple / Quick (complexity 1-3)
  simple: [
    { provider: 'github',      modelId: 'gpt-4o-mini',                             label: 'GitHub · GPT-4o-mini' },
    { provider: 'groq',        modelId: 'llama-3.1-8b-instant',                    label: 'Groq · Llama 3.1 8B' },
    { provider: 'openrouter',  modelId: 'meta-llama/llama-3.2-3b-instruct:free',   label: 'OpenRouter · Llama 3.2 3B' },
    { provider: 'openrouter',  modelId: 'microsoft/phi-3-mini-128k-instruct:free', label: 'OpenRouter · Phi-3 Mini' },
    { provider: 'openrouter',  modelId: 'meta-llama/llama-3.1-8b-instruct:free',   label: 'OpenRouter · Llama 3.1 8B' }
  ],

  // Tier 2 – Medium (complexity 4-6)
  medium: [
    { provider: 'github',      modelId: 'gpt-4o',                                  label: 'GitHub · GPT-4o' },
    { provider: 'groq',        modelId: 'llama-3.3-70b-versatile',                 label: 'Groq · Llama 3.3 70B' },
    { provider: 'openrouter',  modelId: 'cognitivecomputations/dolphin3.0-mistral-24b:free', label: 'OpenRouter · Dolphin 3.0' },
    { provider: 'openrouter',  modelId: 'qwen/qwen-2-7b-instruct:free',            label: 'OpenRouter · Qwen 2 7B' },
    { provider: 'openrouter',  modelId: 'meta-llama/llama-3.1-8b-instruct:free',   label: 'OpenRouter · Llama 3.1 8B' },
    { provider: 'groq',        modelId: 'llama-3.1-8b-instant',                    label: 'Groq · Llama 3.1 8B (fallback)' }
  ],

  // Tier 3 – Complex / Heavy (complexity 7-10)
  complex: [
    { provider: 'github',      modelId: 'gpt-4o',                                  label: 'GitHub · GPT-4o' },
    { provider: 'groq',        modelId: 'llama-3.3-70b-versatile',                 label: 'Groq · Llama 3.3 70B' },
    { provider: 'openrouter',  modelId: 'deepseek/deepseek-r1:free',               label: 'OpenRouter · DeepSeek R1 (reasoning)' },
    { provider: 'openrouter',  modelId: 'cognitivecomputations/dolphin3.0-r1-mistral-24b:free', label: 'OpenRouter · Dolphin 3.0 R1' },
    { provider: 'openrouter',  modelId: 'meta-llama/llama-3.3-70b-instruct:free',  label: 'OpenRouter · Llama 3.3 70B' },
    { provider: 'groq',        modelId: 'deepseek-r1-distill-llama-70b',           label: 'Groq · DeepSeek R1 (Llama 70B)' },
    { provider: 'openrouter',  modelId: 'nousresearch/hermes-3-llama-3.1-405b:free',label: 'OpenRouter · Hermes 3 405B' },
    { provider: 'openrouter',  modelId: 'nvidia/llama-3.1-nemotron-70b-instruct:free', label: 'OpenRouter · Nemotron 70B' },
    { provider: 'groq',        modelId: 'llama-3.1-8b-instant',                    label: 'Groq · Llama 3.1 8B (last resort)' }
  ]
};

export class PromptRouter {
  private complexityKeywords = {
    simple: [
      'explain', 'what is', 'summarize', 'rewrite',
      'translate', 'fix typo', 'format', 'clean up', 'define', 'list'
    ],
    medium: [
      'implement', 'debug', 'refactor', 'optimize',
      'improve', 'modify', 'enhance', 'extend', 'fix', 'write'
    ],
    complex: [
      'architecture', 'design pattern', 'algorithm',
      'performance analysis', 'scalability', 'security',
      'microservices', 'system design', 'benchmark', 'analyze', 'evaluate'
    ]
  };

  analyzePrompt(prompt: string): PromptAnalysis {
    const estimatedTokens = this.estimateTokens(prompt);
    const hasCode = prompt.includes('```') || prompt.match(/<code>|<\/code>/) !== null;
    const hasImages = prompt.includes('![') || prompt.includes('[image');
    const instructionCount = (prompt.match(/[.?!]/g) || []).length;
    const keywords = this.extractKeywords(prompt);
    const taskType = this.determineTaskType(prompt, hasCode);

    let complexity = 1;
    if (taskType === 'code') complexity += 3;
    if (taskType === 'analysis') complexity += 2;
    if (taskType === 'creative') complexity += 1;

    if (keywords.some(k => this.complexityKeywords.complex.includes(k))) complexity += 4;
    else if (keywords.some(k => this.complexityKeywords.medium.includes(k))) complexity += 2;

    if (estimatedTokens > 500) complexity += 2;
    if (estimatedTokens > 1000) complexity += 1;
    if (instructionCount > 5) complexity += 2;

    complexity = Math.min(complexity, 10);

    return { taskType, complexity, estimatedTokens, hasCode, hasImages, instructionCount, keywords };
  }

  /**
   * Returns an ordered fallback list of free models to try.
   * The caller should attempt them in order, skipping unavailable providers
   * or providers that return rate-limit errors.
   */
  selectModels(
    analysis: PromptAnalysis,
    costMode: 'budget' | 'balanced' | 'premium',
    availableProviders: string[]
  ): SelectedModel[] {
    let tier: SelectedModel[];

    if (costMode === 'budget') {
      // budget: always start cheap, upgrade only if >7
      tier = analysis.complexity > 7
        ? [...FREE_MODELS.medium, ...FREE_MODELS.simple]
        : [...FREE_MODELS.simple, ...FREE_MODELS.medium];
    } else if (costMode === 'premium') {
      // premium: start with best free models first
      tier = [...FREE_MODELS.complex, ...FREE_MODELS.medium, ...FREE_MODELS.simple];
    } else {
      // balanced: pick tier by complexity, then cascade down
      if (analysis.complexity <= 3) {
        tier = [...FREE_MODELS.simple, ...FREE_MODELS.medium, ...FREE_MODELS.complex];
      } else if (analysis.complexity <= 6) {
        tier = [...FREE_MODELS.medium, ...FREE_MODELS.simple, ...FREE_MODELS.complex];
      } else {
        tier = [...FREE_MODELS.complex, ...FREE_MODELS.medium, ...FREE_MODELS.simple];
      }
    }

    // Filter to only providers the user has configured, preserving order
    const filtered = tier.filter(m => availableProviders.includes(m.provider));

    // Deduplicate by modelId (keep first occurrence)
    const seen = new Set<string>();
    return filtered.filter(m => {
      if (seen.has(m.modelId)) return false;
      seen.add(m.modelId);
      return true;
    });
  }

  private estimateTokens(text: string): number {
    return Math.ceil(text.split(/\s+/).length * 1.3);
  }

  private extractKeywords(prompt: string): string[] {
    const words = prompt.toLowerCase().split(/\W+/);
    const allKeywords = [
      ...this.complexityKeywords.simple,
      ...this.complexityKeywords.medium,
      ...this.complexityKeywords.complex
    ];
    return allKeywords.filter(k => words.includes(k));
  }

  private determineTaskType(prompt: string, hasCode: boolean): 'code' | 'text' | 'creative' | 'analysis' {
    const lower = prompt.toLowerCase();
    if (hasCode || lower.includes('code') || lower.includes('function') || lower.includes('class')) return 'code';
    if (lower.includes('write') && (lower.includes('story') || lower.includes('poem') || lower.includes('creative'))) return 'creative';
    if (lower.includes('analyze') || lower.includes('evaluate')) return 'analysis';
    return 'text';
  }
}
