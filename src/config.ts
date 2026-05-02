import * as vscode from 'vscode';

export type ProviderType = 'groq' | 'openrouter' | 'github';

export class ConfigManager {
  private configKeyName(provider: ProviderType): string {
    const keys: Record<string, string> = {
      groq: 'groqApiKey',
      openrouter: 'openRouterApiKey',
      github: 'githubApiKey'
    };
    return keys[provider];
  }

  getApiKey(provider: ProviderType): string | undefined {
    return vscode.workspace.getConfiguration('ai-router').get(this.configKeyName(provider));
  }

  setApiKey(provider: ProviderType, apiKey: string): Thenable<void> {
    return vscode.workspace
      .getConfiguration('ai-router')
      .update(this.configKeyName(provider), apiKey, vscode.ConfigurationTarget.Global);
  }

  getCostMode(): 'budget' | 'balanced' | 'premium' {
    return (vscode.workspace.getConfiguration('ai-router').get('costMode') || 'balanced') as 'budget' | 'balanced' | 'premium';
  }

  setCostMode(mode: 'budget' | 'balanced' | 'premium'): Thenable<void> {
    return vscode.workspace
      .getConfiguration('ai-router')
      .update('costMode', mode, vscode.ConfigurationTarget.Global);
  }

  getMaxTokens(): number {
    return (vscode.workspace.getConfiguration('ai-router').get('maxTokens') || 1024) as number;
  }

  setMaxTokens(tokens: number): Thenable<void> {
    return vscode.workspace
      .getConfiguration('ai-router')
      .update('maxTokens', tokens, vscode.ConfigurationTarget.Global);
  }

  isCachingEnabled(): boolean {
    return (vscode.workspace.getConfiguration('ai-router').get('enableCaching') !== false);
  }

  setCachingEnabled(enabled: boolean): Thenable<void> {
    return vscode.workspace
      .getConfiguration('ai-router')
      .update('enableCaching', enabled, vscode.ConfigurationTarget.Global);
  }
}
