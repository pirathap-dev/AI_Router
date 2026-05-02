import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';

export interface ProviderStats {
  requestsUsed: number;
  tokensUsed: number;
  dailyLimitRequests: number;
}

export interface TokenStats {
  providers: {
    groq: ProviderStats;
    openrouter: ProviderStats;
    github: ProviderStats;
  };
  totalCalls: number;
  cachedResponses: number;
  totalTokensUsed: number;
  estimatedCostIfPaid: number;
  lastReset: number;
  sessionEmail?: string;
}

export class TokenTracker {
  private storageUri: vscode.Uri;
  private statsFile: string;
  private stats: any;
  private sessionEmail: string = 'local_user';

  // Real free-tier daily request limits
  private dailyLimits = {
    groq:       14400,  // ~14,400 req/day across free models
    openrouter:  1000,  // varies by model; conservative estimate
    github:       150   // 150 requests/day for GPT-4o-mini
  };

  constructor(storageUri: vscode.Uri) {
    this.storageUri = storageUri;
    this.statsFile = path.join(storageUri.fsPath, 'token-stats.json');
    
    if (!fs.existsSync(this.storageUri.fsPath)) {
      fs.mkdirSync(this.storageUri.fsPath, { recursive: true });
    }

    this.loadStats();
  }

  setSessionEmail(email: string) {
    this.sessionEmail = email;
    this.statsFile = path.join(this.storageUri.fsPath, `token-stats-${email.replace(/[^a-zA-Z0-9]/g, '_')}.json`);
    this.loadStats();
  }

  private loadStats() {
    if (fs.existsSync(this.statsFile)) {
      try {
        const data = fs.readFileSync(this.statsFile, 'utf-8');
        this.stats = JSON.parse(data);
        
        // Reset if it's a new day
        const lastReset = new Date(this.stats.lastReset);
        const now = new Date();
        if (lastReset.getDate() !== now.getDate() || lastReset.getMonth() !== now.getMonth()) {
          this.resetDailyStats();
        }
      } catch (e) {
        this.initializeStats();
      }
    } else {
      this.initializeStats();
    }
  }

  private initializeStats() {
    this.stats = {
      providers: {
        groq:       { requestsUsed: 0, tokensUsed: 0, dailyLimitRequests: this.dailyLimits.groq },
        openrouter: { requestsUsed: 0, tokensUsed: 0, dailyLimitRequests: this.dailyLimits.openrouter },
        github:     { requestsUsed: 0, tokensUsed: 0, dailyLimitRequests: this.dailyLimits.github }
      },
      totalCalls: 0,
      cachedResponses: 0,
      totalTokensUsed: 0,
      estimatedCostIfPaid: 0,
      lastReset: Date.now()
    };
    this.saveStats();
  }

  private resetDailyStats() {
    this.stats.providers.groq.requestsUsed = 0;
    this.stats.providers.openrouter.requestsUsed = 0;
    this.stats.providers.github.requestsUsed = 0;
    this.stats.lastReset = Date.now();
    this.saveStats();
  }

  private saveStats() {
    fs.writeFileSync(
      this.statsFile,
      JSON.stringify(this.stats, null, 2)
    );
  }

  recordUsage(provider: 'groq' | 'openrouter' | 'github', tokens: number) {
    if (!this.stats.providers[provider]) {
      this.stats.providers[provider] = {
        requestsUsed: 0, tokensUsed: 0,
        dailyLimitRequests: this.dailyLimits[provider as keyof typeof this.dailyLimits] ?? 1000
      };
    }
    this.stats.providers[provider].requestsUsed++;
    this.stats.providers[provider].tokensUsed += tokens;
    this.stats.totalCalls++;
    this.stats.totalTokensUsed += tokens;
    // Equivalent paid cost for context (~$0.01/1K tokens average)
    this.stats.estimatedCostIfPaid += (tokens / 1000) * 0.01;
    this.saveStats();
  }

  recordCachedResponse() {
    this.stats.cachedResponses++;
    this.saveStats();
  }

  getStats(): TokenStats {
    return {
      providers: this.stats.providers,
      totalCalls: this.stats.totalCalls,
      cachedResponses: this.stats.cachedResponses,
      totalTokensUsed: this.stats.totalTokensUsed,
      estimatedCostIfPaid: this.stats.estimatedCostIfPaid,
      lastReset: this.stats.lastReset,
      sessionEmail: this.sessionEmail
    };
  }

  resetCounters() {
    this.initializeStats();
  }
}
