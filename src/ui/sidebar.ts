import * as vscode from 'vscode';
import { TokenTracker } from '../tracker';

export class SidebarProvider implements vscode.WebviewViewProvider {
  public static readonly viewType = 'ai-router-sidebar';

  private _view?: vscode.WebviewView;

  constructor(
    private readonly _extensionUri: vscode.Uri,
    private readonly tracker: TokenTracker
  ) {}

  public resolveWebviewView(
    webviewView: vscode.WebviewView,
    context: vscode.WebviewViewResolveContext,
    _token: vscode.CancellationToken,
  ) {
    this._view = webviewView;

    webviewView.webview.options = {
      enableScripts: true,
      localResourceRoots: [
        vscode.Uri.joinPath(this._extensionUri, 'media')
      ]
    };

    webviewView.webview.html = this._getHtmlForWebview(webviewView.webview);

    webviewView.webview.onDidReceiveMessage(
      message => {
        switch (message.command) {
          case 'configure':
            vscode.commands.executeCommand('ai-router.openSettings');
            break;
          case 'reset':
            vscode.commands.executeCommand('ai-router.resetTokens');
            break;
        }
      }
    );

    setInterval(() => {
      if (this._view) {
        const stats = this.tracker.getStats();
        this._view.webview.postMessage({
          type: 'update',
          stats
        });
      }
    }, 2000);
  }

  private _getHtmlForWebview(webview: vscode.Webview) {
    const stats = this.tracker.getStats();
    
    const renderProviderLimit = (name: string, key: string, stat: any) => {
        stat = stat || { dailyLimitRequests: 150, requestsUsed: 0, tokensUsed: 0 };
        const remaining = Math.max(0, stat.dailyLimitRequests - stat.requestsUsed);
        const percentage = Math.round((remaining / stat.dailyLimitRequests) * 100);
        const tokensK = (stat.tokensUsed / 1000).toFixed(1);
        return `
            <div class="stat-row" style="margin-top: 12px;">
                <span class="stat-label">${name}</span>
                <span class="highlight" id="req-${key}">${remaining} / ${stat.dailyLimitRequests} req</span>
            </div>
            <div class="progress-bar">
                <div class="progress-fill" id="bar-${key}" style="width: ${percentage}%"></div>
            </div>
            <div class="stat-row tokens-sub">
                <span class="stat-label">Tokens used</span>
                <span id="tok-${key}">${tokensK}K</span>
            </div>
        `;
    };

    return `<!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>AI Router Dashboard</title>
        <style>
            * { margin: 0; padding: 0; box-sizing: border-box; }
            body {
                font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
                color: var(--vscode-foreground);
                background-color: var(--vscode-editor-background);
                padding: 16px;
            }
            .container { max-width: 400px; }
            h2 {
                font-size: 14px; font-weight: 600;
                margin-top: 16px; margin-bottom: 8px;
                color: var(--vscode-foreground);
            }
            .stat-group {
                background-color: var(--vscode-editor-lineHighlightBackgroundColor);
                border-radius: 6px; padding: 12px; margin-bottom: 12px;
            }
            .stat-row {
                display: flex; justify-content: space-between;
                align-items: center; margin-bottom: 8px; font-size: 12px;
            }
            .stat-label { color: var(--vscode-descriptionForeground); }
            .progress-bar {
                width: 100%; height: 6px; background-color: var(--vscode-editor-background);
                border-radius: 3px; overflow: hidden; margin-top: 4px;
            }
            .progress-fill {
                height: 100%; background: linear-gradient(90deg, #4ec9b0, #569cd6);
                border-radius: 3px; transition: width 0.3s ease;
            }
            .highlight { color: var(--vscode-testing-iconPassed); font-weight: 500; }
            .button {
                width: 100%; padding: 8px 12px; background-color: var(--vscode-button-background);
                color: var(--vscode-button-foreground); border: none; border-radius: 4px;
                cursor: pointer; font-size: 12px; margin-top: 8px;
            }
            .button:hover { background-color: var(--vscode-button-hoverBackground); }
            .savings-box {
                background: linear-gradient(135deg, rgba(76, 201, 176, 0.1), rgba(86, 156, 214, 0.1));
                border-left: 3px solid #4ec9b0; padding: 12px; border-radius: 4px; margin-top: 12px;
            }
            .savings-number { font-size: 20px; font-weight: 700; color: #4ec9b0; }
            .savings-label { font-size: 11px; color: var(--vscode-descriptionForeground); margin-top: 4px; }
            .session-info { font-size: 11px; color: var(--vscode-descriptionForeground); margin-bottom: 12px; font-style: italic; }
            .tokens-sub { margin-top: 2px; font-size: 11px; color: var(--vscode-descriptionForeground); padding-left: 4px; }
        </style>
    </head>
    <body>
        <div class="container">
            <div class="session-info">Account: ${stats.sessionEmail || 'Local User'}</div>
            <h2>📊 Daily Free Tier Limits</h2>
            <div class="stat-group">
                ${renderProviderLimit('Groq', 'groq', stats.providers.groq)}
                ${renderProviderLimit('OpenRouter', 'openrouter', stats.providers.openrouter)}
                ${renderProviderLimit('GitHub Models', 'github', stats.providers.github)}
            </div>

            <h2>📈 Today's Usage</h2>
            <div class="stat-group">
                <div class="stat-row">
                    <span class="stat-label">Total Requests</span>
                    <span id="total-calls">${stats.totalCalls}</span>
                </div>
                <div class="stat-row">
                    <span class="stat-label">Cached Responses</span>
                    <span id="total-cached">${stats.cachedResponses}</span>
                </div>
                <div class="stat-row">
                    <span class="stat-label">Total Tokens Used</span>
                    <span id="total-tokens"><strong>${stats.totalTokensUsed.toLocaleString()}</strong> (${(stats.totalTokensUsed / 1000).toFixed(1)}K)</span>
                </div>
            </div>

            <h2>💰 Value Generated</h2>
            <div class="savings-box">
                <div class="savings-number" id="cost-value">$${stats.estimatedCostIfPaid.toFixed(4)}</div>
                <div class="savings-label">estimated value of free tokens consumed</div>
            </div>

            <button class="button" onclick="sendCommand('reset')">Reset Counters</button>
            <button class="button" onclick="sendCommand('configure')">Configure APIs</button>
        </div>

        <script>
            const vscode = acquireVsCodeApi();

            function patchDOM(stats) {
                const providers = ['groq', 'openrouter', 'github'];
                providers.forEach(key => {
                    const s = stats.providers[key];
                    if (!s) return;
                    const remaining = Math.max(0, s.dailyLimitRequests - s.requestsUsed);
                    const pct = Math.round((remaining / s.dailyLimitRequests) * 100);
                    const reqEl = document.getElementById('req-' + key);
                    const barEl = document.getElementById('bar-' + key);
                    const tokEl = document.getElementById('tok-' + key);
                    if (reqEl) reqEl.textContent = remaining + ' / ' + s.dailyLimitRequests + ' req';
                    if (barEl) barEl.style.width = pct + '%';
                    if (tokEl) tokEl.textContent = (s.tokensUsed / 1000).toFixed(1) + 'K';
                });
                const tc = document.getElementById('total-calls');
                const tca = document.getElementById('total-cached');
                const tt = document.getElementById('total-tokens');
                const cv = document.getElementById('cost-value');
                if (tc) tc.textContent = stats.totalCalls;
                if (tca) tca.textContent = stats.cachedResponses;
                if (tt) tt.innerHTML = '<strong>' + stats.totalTokensUsed.toLocaleString() + '</strong> (' + (stats.totalTokensUsed / 1000).toFixed(1) + 'K)';
                if (cv) cv.textContent = '$' + stats.estimatedCostIfPaid.toFixed(4);
            }

            window.addEventListener('message', event => {
                const message = event.data;
                if (message.type === 'update') {
                    patchDOM(message.stats);
                }
            });

            function sendCommand(command) {
                vscode.postMessage({ command });
            }
        </script>
    </body>
    </html>`;
  }
}
