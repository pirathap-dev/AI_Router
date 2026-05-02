import * as vscode from 'vscode';
import { PromptRouter, SelectedModel } from './router';
import { GroqProvider, OpenRouterProvider, GitHubProvider, AIProvider } from './providers';
import { TokenTracker } from './tracker';
import { CacheManager } from './cache';
import { ConfigManager } from './config';
import { SidebarProvider } from './ui/sidebar';
import { showResponsePanel, setFollowUpHandler } from './ui/responsePanel';

let router: PromptRouter;
let tracker: TokenTracker;
let cache: CacheManager;
let config: ConfigManager;
let outputChannel: vscode.OutputChannel;

export async function activate(context: vscode.ExtensionContext) {
  console.log('AI Router extension activating...');

  outputChannel = vscode.window.createOutputChannel('AI Router');
  config = new ConfigManager();
  tracker = new TokenTracker(context.globalStorageUri);
  cache = new CacheManager(context.globalStorageUri);
  router = new PromptRouter();

  // Try to link session to GitHub account for per-account tracking
  try {
    const session = await vscode.authentication.getSession('github', ['user:email'], { createIfNone: false });
    if (session?.account?.label) {
      tracker.setSessionEmail(session.account.label);
      outputChannel.appendLine(`✓ Session linked to: ${session.account.label}`);
    }
  } catch {
    outputChannel.appendLine('ℹ Using local token tracking (no GitHub session).');
  }

  context.subscriptions.push(
    vscode.commands.registerCommand('ai-router.routePrompt', () => routePromptCommand(context)),
    vscode.commands.registerCommand('ai-router.showDashboard', () =>
      vscode.commands.executeCommand('ai-router-sidebar.focus')
    ),
    vscode.commands.registerCommand('ai-router.resetTokens', resetTokens),
    vscode.commands.registerCommand('ai-router.openSettings', configureApiKeys),
  );

  // Register the follow-up handler so the response panel can trigger routing
  setFollowUpHandler(async (contextText: string, label: string) => {
    await handleFollowUp(context, contextText, label);
  });

  const sidebarProvider = new SidebarProvider(context.extensionUri, tracker);
  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider('ai-router-sidebar', sidebarProvider)
  );

  outputChannel.appendLine('✓ AI Router activated — 100% free tier, multi-provider routing ready.');
}

// ─── Provider Factory ────────────────────────────────────────────────────────
function getAvailableProviders(): string[] {
  const available: string[] = [];
  if (config.getApiKey('groq'))        available.push('groq');
  if (config.getApiKey('openrouter'))  available.push('openrouter');
  if (config.getApiKey('github'))      available.push('github');
  return available;
}

function buildProvider(selected: SelectedModel): AIProvider {
  const key = config.getApiKey(selected.provider);
  if (!key) throw new Error(`No API key configured for ${selected.provider}`);
  switch (selected.provider) {
    case 'groq':       return new GroqProvider(key);
    case 'openrouter': return new OpenRouterProvider(key);
    case 'github':     return new GitHubProvider(key);
    default:           throw new Error(`Unknown provider: ${selected.provider}`);
  }
}

function isRateLimitError(err: any): boolean {
  const msg = err?.message || '';
  return err?.status === 429 ||
    msg.includes('429') ||
    msg.includes('rate limit') ||
    msg.includes('rate_limit') ||
    msg.includes('quota') ||
    msg.includes('too many requests') ||
    msg.includes('resource_exhausted');
}

function isTokenLimitError(err: any): boolean {
  const msg = (err?.message || '').toLowerCase();
  return msg.includes('token') && (msg.includes('limit') || msg.includes('exceed') || msg.includes('maximum'));
}

// ─── Main Command ─────────────────────────────────────────────────────────────
async function routePromptCommand(context: vscode.ExtensionContext) {
  const editor = vscode.window.activeTextEditor;
  if (!editor) {
    vscode.window.showErrorMessage('AI Router: Please open a file first.');
    return;
  }

  const selectedText = editor.document.getText(editor.selection);
  if (!selectedText.trim()) {
    vscode.window.showErrorMessage('AI Router: Please select some text or code first.');
    return;
  }

  const availableProviders = getAvailableProviders();
  if (availableProviders.length === 0) {
    const picked = await vscode.window.showErrorMessage(
      'AI Router: No API keys configured. Set up at least one free provider to get started.',
      'Configure Now'
    );
    if (picked === 'Configure Now') await configureApiKeys();
    return;
  }

  // ── Always ask for a question/context every single invocation ──
  const fileExt = editor.document.fileName.split('.').pop() || 'text';
  const looksLikeCode =
    selectedText.includes('\n') || selectedText.includes('{') ||
    selectedText.includes('(')  || selectedText.includes(';') ||
    selectedText.includes('def ') || selectedText.includes('function ') ||
    selectedText.includes('class ') || selectedText.includes('import ');

  const inputPrompt = looksLikeCode
    ? '💬 What do you want to ask about this code? (press Enter to use selection as-is)'
    : '💬 Add context or a question for your selection (press Enter to use as-is)';

  const inputPlaceholder = looksLikeCode
    ? 'e.g. "Why is this not working?" or "Refactor this to be more readable"'
    : 'e.g. "Summarize this" or "Translate to French"';

  const userComment = await vscode.window.showInputBox({
    prompt: inputPrompt,
    placeHolder: inputPlaceholder,
    ignoreFocusOut: true
  });

  if (userComment === undefined) return; // Escape = cancel entirely

  // Build the final prompt — wrap code in fences, plain text stays as-is
  let finalPrompt: string;
  if (userComment.trim()) {
    finalPrompt = looksLikeCode
      ? `${userComment.trim()}\n\n\`\`\`${fileExt}\n${selectedText}\n\`\`\``
      : `${userComment.trim()}\n\n${selectedText}`;
  } else {
    finalPrompt = looksLikeCode
      ? `Explain the following ${fileExt} code:\n\n\`\`\`${fileExt}\n${selectedText}\n\`\`\``
      : selectedText;
  }

  await runRoutingLoop(context, finalPrompt, availableProviders);
}

// ─── Follow-up from panel ─────────────────────────────────────────────────────
async function handleFollowUp(context: vscode.ExtensionContext, contextText: string, sourceLabel: string) {
  const availableProviders = getAvailableProviders();
  if (availableProviders.length === 0) {
    const picked = await vscode.window.showErrorMessage(
      'AI Router: No API keys configured.',
      'Configure Now'
    );
    if (picked === 'Configure Now') await configureApiKeys();
    return;
  }

  const question = await vscode.window.showInputBox({
    prompt: `💬 Ask a follow-up about this ${sourceLabel}`,
    placeHolder: 'e.g. "Explain this in simpler terms" or "What does line 5 do?"',
    ignoreFocusOut: true
  });

  if (!question?.trim()) return;

  const finalPrompt = `${question.trim()}

Context:
${contextText}`;

  await runRoutingLoop(context, finalPrompt, availableProviders);
}

// ─── Shared routing loop ──────────────────────────────────────────────────────
async function runRoutingLoop(
  context: vscode.ExtensionContext,
  finalPrompt: string,
  availableProviders: string[]
) {
  await vscode.window.withProgress(
    { location: vscode.ProgressLocation.Notification, title: 'AI Router', cancellable: true },
    async (progress, cancelToken) => {
      try {
        if (config.isCachingEnabled()) {
          const hit = cache.get(finalPrompt);
          if (hit) {
            outputChannel.appendLine(`\n📦 CACHED  [${hit.provider} · ${hit.model}]`);
            tracker.recordCachedResponse();
            showResponsePanel(context, {
              modelLabel: `${hit.provider} · ${hit.model}`,
              promptSummary: finalPrompt.slice(0, 120),
              responseText: hit.response,
              inputTokens: 0, outputTokens: 0,
              totalTokens: hit.tokens,
              fromCache: true, timestamp: Date.now()
            });
            return;
          }
        }

        const analysis  = router.analyzePrompt(finalPrompt);
        const candidates = router.selectModels(analysis, config.getCostMode(), availableProviders);

        outputChannel.appendLine(`\n📊 Complexity: ${analysis.complexity}/10 | Task: ${analysis.taskType}`);
        outputChannel.appendLine(`🔀 ${candidates.length} models available`);

        if (candidates.length === 0) {
          vscode.window.showErrorMessage('AI Router: No models available. Configure API keys.');
          return;
        }

        let lastError: Error | null = null;
        let succeeded = false;

        for (let i = 0; i < candidates.length; i++) {
          if (cancelToken.isCancellationRequested) return;

          const model   = candidates[i];
          const attempt = `[${i + 1}/${candidates.length}]`;

          progress.report({ message: `${attempt} Trying ${model.label}…` });
          outputChannel.appendLine(`\n⏳ ${attempt} Requesting from ${model.label}…`);

          try {
            const provider = buildProvider(model);
            const response = await provider.callModel(model.modelId, finalPrompt, config.getMaxTokens());

            tracker.recordUsage(model.provider, response.totalTokens);
            if (config.isCachingEnabled()) {
              cache.set(finalPrompt, {
                model: model.modelId, provider: model.provider,
                response: response.text, tokens: response.totalTokens,
                timestamp: Date.now()
              });
            }

            outputChannel.appendLine(`\n✅ Response from ${model.label} (${response.totalTokens} tokens)`);
            showResponsePanel(context, {
              modelLabel: model.label,
              promptSummary: finalPrompt.slice(0, 120),
              responseText: response.text,
              inputTokens: response.inputTokens,
              outputTokens: response.outputTokens,
              totalTokens: response.totalTokens,
              fromCache: false, timestamp: Date.now()
            });
            succeeded = true;
            break;

          } catch (err: any) {
            lastError = err;
            if (isRateLimitError(err)) {
              outputChannel.appendLine(`   ⚠ Rate limit on ${model.label} — trying next…`);
              continue;
            }
            if (isTokenLimitError(err)) {
              outputChannel.appendLine(`   ⚠ Token limit on ${model.label} — trying next…`);
              continue;
            }
            outputChannel.appendLine(`   ❌ Error on ${model.label}: ${err.message}`);
            continue;
          }
        }

        if (!succeeded) {
          const action = await vscode.window.showErrorMessage(
            `AI Router: All free models failed. Last: ${lastError?.message}`,
            'Configure API Keys', 'See Log'
          );
          if (action === 'Configure API Keys') await configureApiKeys();
          if (action === 'See Log') outputChannel.show();
        }

      } catch (err: any) {
        outputChannel.appendLine(`\n❌ Unexpected error: ${err.message}`);
        vscode.window.showErrorMessage(`AI Router: ${err.message}`);
      }
    }
  );
}
// ─── Reset Counters ───────────────────────────────────────────────────────────
async function resetTokens() {
  const confirm = await vscode.window.showWarningMessage(
    'Reset today\'s token counters?', 'Reset', 'Cancel'
  );
  if (confirm === 'Reset') {
    tracker.resetCounters();
    vscode.window.showInformationMessage('AI Router: Daily counters reset.');
  }
}

// ─── Configure API Keys ───────────────────────────────────────────────────────
async function configureApiKeys() {
  const provider = await vscode.window.showQuickPick(
    [
      { label: '$(rocket) Groq',        description: 'Free · console.groq.com/keys',       value: 'groq' },
      { label: '$(globe) OpenRouter',   description: 'Free models · openrouter.ai/keys',    value: 'openrouter' },
      { label: '$(github-inverted) GitHub Models', description: 'Free GPT-4o · github.com/settings/tokens', value: 'github' }
    ],
    { placeHolder: 'Select provider to configure (all are 100% free)' }
  );

  if (!provider) return;

  const key = await vscode.window.showInputBox({
    prompt: `Enter API key for ${provider.label.replace(/\$\(\w+\)\s/, '')}`,
    password: true,
    placeHolder: 'Paste your key here…'
  });

  if (key?.trim()) {
    await config.setApiKey(provider.value as any, key.trim());
    vscode.window.showInformationMessage(
      `AI Router: ${provider.label.replace(/\$\(\w+\)\s/, '')} key saved! ✓`
    );
  }
}

export function deactivate() {
  console.log('AI Router deactivating.');
}
