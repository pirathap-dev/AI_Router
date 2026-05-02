import * as vscode from 'vscode';

let currentPanel: vscode.WebviewPanel | undefined;
const history: ResponsePanelData[] = [];
let followUpHandler: ((context: string, label: string) => Promise<void>) | undefined;

export function setFollowUpHandler(fn: (context: string, label: string) => Promise<void>) {
  followUpHandler = fn;
}

export interface ResponsePanelData {
  modelLabel: string;
  promptSummary: string;
  responseText: string;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  fromCache?: boolean;
  timestamp: number;
}

export function showResponsePanel(context: vscode.ExtensionContext, data: ResponsePanelData) {
  data.timestamp = Date.now();
  history.unshift(data); // newest at top

  const column = vscode.window.activeTextEditor
    ? vscode.ViewColumn.Beside
    : vscode.ViewColumn.One;

  if (currentPanel) {
    currentPanel.reveal(column, true);
  } else {
    currentPanel = vscode.window.createWebviewPanel(
      'ai-router-response',
      '🤖 AI Router History',
      { viewColumn: column, preserveFocus: true },
      { enableScripts: true, retainContextWhenHidden: true }
    );

    currentPanel.onDidDispose(() => {
      currentPanel = undefined;
    });

    // Handle follow-up messages from webview
    currentPanel.webview.onDidReceiveMessage(async (msg) => {
      if (msg.command === 'followup' && followUpHandler) {
        await followUpHandler(msg.context, msg.label);
      }
    });
  }

  currentPanel.title = `🤖 AI History (${history.length})`;
  currentPanel.webview.html = buildFullHtml();
}

export function clearHistory() {
  history.length = 0;
  if (currentPanel) {
    currentPanel.title = '🤖 AI History (0)';
    currentPanel.webview.html = buildFullHtml();
  }
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function timeAgo(ts: number): string {
  const sec = Math.floor((Date.now() - ts) / 1000);
  if (sec < 60) return 'just now';
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min} min ago`;
  const hr = Math.floor(min / 60);
  return `${hr} hr ago`;
}

function providerColor(label: string): string {
  if (label.includes('GitHub'))     return '#58a6ff';
  if (label.includes('Groq'))       return '#3fb950';
  if (label.includes('OpenRouter')) return '#d2a679';
  return '#8b949e';
}

function providerIcon(label: string): string {
  if (label.includes('GitHub'))     return '🐙';
  if (label.includes('Groq'))       return '⚡';
  if (label.includes('OpenRouter')) return '🌐';
  return '🤖';
}

function markdownToHtml(text: string): string {
  // Fenced code blocks — include Ask button
  text = text.replace(/```(\w*)\n([\s\S]*?)```/g, (_, lang, code) => {
    const l = lang || 'code';
    const escapedCode = escapeHtml(code.trim());
    const jsonCode = JSON.stringify(code.trim());
    return `<div class="code-block">
        <div class="code-header">
          <span class="lang-label">${escapeHtml(l)}</span>
          <div style="display:flex;gap:6px">
            <button class="copy-btn" onclick="copyCode(this)">⎘ Copy</button>
            <button class="ask-btn" onclick="askAboutCode(this, ${jsonCode})">💬 Ask about this</button>
          </div>
        </div>
        <pre><code>${escapedCode}</code></pre>
      </div>`;
  });

  text = text.replace(/`([^`]+)`/g, '<code class="ic">$1</code>');
  text = text.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  text = text.replace(/\*(.+?)\*/g, '<em>$1</em>');
  text = text.replace(/^### (.+)$/gm, '<h3>$1</h3>');
  text = text.replace(/^## (.+)$/gm,  '<h2>$1</h2>');
  text = text.replace(/^# (.+)$/gm,   '<h1>$1</h1>');
  text = text.replace(/^---+$/gm, '<hr>');
  text = text.replace(/^[*\-] (.+)$/gm, '<li>$1</li>');
  text = text.replace(/(<li>.*<\/li>\n?)+/g, m => `<ul>${m}</ul>`);
  text = text.replace(/^\d+\. (.+)$/gm, '<li>$1</li>');
  text = text.replace(/^(?!<[a-z\/]|$)(.+)$/gm, '<p>$1</p>');
  return text;
}

// ─── Full HTML (renders all history) ────────────────────────────────────────

function buildFullHtml(): string {
  const cards = history.map((d, idx) => buildCard(d, idx)).join('');

  const emptyState = history.length === 0 ? `
    <div class="empty-state">
      <div class="empty-icon">🤖</div>
      <div class="empty-title">No responses yet</div>
      <div class="empty-sub">Select text → right-click → Route &amp; Ask AI</div>
    </div>` : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>AI Router History</title>
<style>
  :root {
    --bg:        #0d1117;
    --surface:   #161b22;
    --surface2:  #21262d;
    --border:    #30363d;
    --text:      #e6edf3;
    --muted:     #8b949e;
    --accent:    #58a6ff;
    --green:     #3fb950;
    --orange:    #d2a679;
    --red:       #f85149;
    --code-bg:   #0d1117;
  }

  * { box-sizing: border-box; margin: 0; padding: 0; }

  body {
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    background: var(--bg);
    color: var(--text);
    font-size: 14px;
    line-height: 1.65;
  }

  /* ── Sticky top bar ── */
  .topbar {
    position: sticky;
    top: 0;
    z-index: 100;
    background: var(--surface);
    border-bottom: 1px solid var(--border);
    padding: 10px 18px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }
  .topbar-title {
    font-size: 13px;
    font-weight: 700;
    color: var(--text);
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .count-pill {
    background: var(--accent);
    color: #fff;
    font-size: 11px;
    font-weight: 700;
    padding: 1px 7px;
    border-radius: 10px;
  }
  .clear-btn {
    font-size: 11px;
    background: transparent;
    border: 1px solid var(--border);
    color: var(--muted);
    padding: 4px 10px;
    border-radius: 6px;
    cursor: pointer;
    transition: all .15s;
  }
  .clear-btn:hover { border-color: var(--red); color: var(--red); }

  /* ── Response cards ── */
  .feed { padding: 16px; display: flex; flex-direction: column; gap: 20px; }

  .card {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 12px;
    overflow: hidden;
    transition: border-color .2s;
  }
  .card:hover { border-color: #58a6ff44; }

  /* Card top band (color-coded per provider) */
  .card-band {
    height: 3px;
    width: 100%;
  }

  /* Card header */
  .card-header {
    padding: 12px 16px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    border-bottom: 1px solid var(--border);
    background: var(--surface2);
    flex-wrap: wrap;
  }
  .card-left  { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  .card-right { display: flex; align-items: center; gap: 8px; flex-shrink: 0; }

  .seq-num {
    font-size: 11px;
    font-weight: 700;
    color: #fff;
    background: var(--muted);
    width: 22px;
    height: 22px;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  .provider-icon { font-size: 16px; }

  .model-name {
    font-weight: 700;
    font-size: 13px;
  }

  .badge {
    font-size: 10px;
    font-weight: 600;
    padding: 2px 7px;
    border-radius: 10px;
    letter-spacing: 0.3px;
  }
  .badge-live  { background: rgba(63,185,80,.15);  color: var(--green);  border: 1px solid rgba(63,185,80,.35); }
  .badge-cache { background: rgba(210,166,121,.15); color: var(--orange); border: 1px solid rgba(210,166,121,.35); }

  .time-label { font-size: 11px; color: var(--muted); }

  .tok-row {
    display: flex;
    align-items: center;
    gap: 5px;
    font-size: 11px;
    color: var(--muted);
  }
  .tok-row .total { color: var(--accent); font-weight: 700; }
  .tok-sep { opacity: .4; }

  /* Prompt strip */
  .prompt-strip {
    padding: 8px 16px;
    background: var(--bg);
    border-bottom: 1px solid var(--border);
    font-size: 12px;
    color: var(--muted);
    display: flex;
    gap: 8px;
    align-items: flex-start;
  }
  .prompt-strip strong { color: var(--muted); flex-shrink: 0; }
  .prompt-strip span { color: var(--text); white-space: pre-wrap; word-break: break-word; }

  /* Card toolbar */
  .card-toolbar {
    padding: 8px 16px;
    display: flex;
    justify-content: flex-end;
    gap: 8px;
    border-bottom: 1px solid var(--border);
    background: var(--surface2);
  }
  .action-btn {
    font-size: 11px;
    background: transparent;
    border: 1px solid var(--border);
    color: var(--muted);
    padding: 3px 10px;
    border-radius: 5px;
    cursor: pointer;
    transition: all .15s;
  }
  .action-btn:hover { border-color: var(--accent); color: var(--accent); }
  .action-btn.copied { border-color: var(--green); color: var(--green); }

  /* Response body */
  .card-body { padding: 16px 18px; }

  .card-body h1 { font-size: 20px; font-weight: 700; margin: 16px 0 8px; border-bottom: 1px solid var(--border); padding-bottom: 6px; }
  .card-body h2 { font-size: 16px; font-weight: 600; margin: 14px 0 6px; }
  .card-body h3 { font-size: 14px; font-weight: 600; margin: 12px 0 4px; color: var(--accent); }
  .card-body p  { margin: 6px 0; }
  .card-body ul { padding-left: 20px; margin: 6px 0; }
  .card-body li { margin: 3px 0; }
  .card-body hr { border: none; border-top: 1px solid var(--border); margin: 16px 0; }
  .card-body strong { color: #fff; }
  .card-body em { color: var(--muted); font-style: italic; }

  .ic {
    background: var(--code-bg);
    border: 1px solid var(--border);
    border-radius: 4px;
    padding: 1px 5px;
    font-family: 'Cascadia Code','Fira Code','JetBrains Mono',monospace;
    font-size: 12px;
    color: #e3b341;
  }

  .code-block {
    background: var(--code-bg);
    border: 1px solid var(--border);
    border-radius: 8px;
    margin: 10px 0;
    overflow: hidden;
  }
  .code-header {
    background: var(--surface2);
    border-bottom: 1px solid var(--border);
    padding: 6px 12px;
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  .lang-label { font-size: 10px; font-weight: 700; color: var(--muted); text-transform: uppercase; letter-spacing: .5px; }
  .copy-btn {
    font-size: 10px;
    background: transparent;
    border: 1px solid var(--border);
    color: var(--muted);
    padding: 2px 8px;
    border-radius: 4px;
    cursor: pointer;
    transition: all .15s;
  }
  .copy-btn:hover { border-color: var(--accent); color: var(--accent); }
  .copy-btn.copied { border-color: var(--green); color: var(--green); }

  .ask-btn {
    font-size: 10px;
    background: transparent;
    border: 1px solid rgba(88,166,255,.35);
    color: var(--accent);
    padding: 2px 8px;
    border-radius: 4px;
    cursor: pointer;
    transition: all .15s;
  }
  .ask-btn:hover { background: rgba(88,166,255,.12); }

  pre { padding: 12px; overflow-x: auto; margin: 0; }
  pre code {
    font-family: 'Cascadia Code','Fira Code','JetBrains Mono','Consolas',monospace;
    font-size: 12.5px;
    line-height: 1.55;
    color: #e6edf3;
    white-space: pre;
  }

  /* ── Floating selection ask button ── */
  #float-ask {
    display: none;
    position: fixed;
    z-index: 9999;
    background: var(--accent);
    color: #fff;
    border: none;
    border-radius: 6px;
    padding: 5px 12px;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    box-shadow: 0 4px 14px rgba(0,0,0,.5);
    transition: opacity .15s;
  }
  #float-ask:hover { background: #388bfd; }

  /* Empty state */
  .empty-state {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 80px 20px;
    color: var(--muted);
    gap: 10px;
  }
  .empty-icon  { font-size: 48px; opacity: .4; }
  .empty-title { font-size: 16px; font-weight: 600; }
  .empty-sub   { font-size: 13px; opacity: .7; text-align: center; }
</style>
</head>
<body>

<div class="topbar">
  <div class="topbar-title">
    🤖 AI Response History
    <span class="count-pill">${history.length}</span>
  </div>
  ${history.length > 0 ? `<button class="clear-btn" onclick="clearAll()">🗑 Clear all</button>` : ''}
</div>

<div class="feed">
  ${emptyState}
  ${cards}
</div>

<!-- Floating selection button -->
<button id="float-ask" onclick="askAboutSelection()">💬 Ask about selection</button>

<script>
  const vscode = acquireVsCodeApi();
  const allResponses = ${JSON.stringify(history.map(h => h.responseText))};
  const allModels    = ${JSON.stringify(history.map(h => h.modelLabel))};
  let selectedText = '';

  // ── Floating selection ask button ──
  const floatBtn = document.getElementById('float-ask');
  document.addEventListener('mouseup', () => {
    const sel = window.getSelection();
    const txt = sel ? sel.toString().trim() : '';
    if (txt.length > 5) {
      selectedText = txt;
      const range = sel.getRangeAt(0).getBoundingClientRect();
      floatBtn.style.left = Math.max(0, range.left + range.width / 2 - 90) + 'px';
      floatBtn.style.top  = (range.top - 46 + window.scrollY) + 'px';
      floatBtn.style.display = 'block';
    } else {
      floatBtn.style.display = 'none';
    }
  });
  document.addEventListener('mousedown', (e) => {
    if (e.target !== floatBtn) floatBtn.style.display = 'none';
  });
  function askAboutSelection() {
    floatBtn.style.display = 'none';
    vscode.postMessage({ command: 'followup', context: selectedText, label: 'selected text' });
    window.getSelection()?.removeAllRanges();
  }

  // ── Code block ──
  function copyCode(btn) {
    const code = btn.closest('.code-block').querySelector('pre code').innerText;
    navigator.clipboard.writeText(code).then(() => {
      btn.textContent = '✓ Copied';
      btn.classList.add('copied');
      setTimeout(() => { btn.textContent = '⎘ Copy'; btn.classList.remove('copied'); }, 2000);
    });
  }
  function askAboutCode(btn, codeText) {
    vscode.postMessage({ command: 'followup', context: codeText, label: 'code block' });
  }

  // ── Card actions ──
  function copyResponse(btn, idx) {
    navigator.clipboard.writeText(allResponses[idx]).then(() => {
      btn.textContent = '✓ Copied!';
      btn.classList.add('copied');
      setTimeout(() => { btn.textContent = '⎘ Copy response'; btn.classList.remove('copied'); }, 2000);
    });
  }
  function askFollowUp(idx) {
    vscode.postMessage({ command: 'followup', context: allResponses[idx], label: 'response from ' + allModels[idx] });
  }

  // ── Collapse / expand ──
  function toggleCard(idx) {
    const body    = document.getElementById('body-'    + idx);
    const toolbar = document.getElementById('toolbar-' + idx);
    const arrow   = document.getElementById('arrow-'   + idx);
    const collapsed = body.style.display === 'none';
    body.style.display    = collapsed ? 'block' : 'none';
    toolbar.style.display = collapsed ? 'flex'  : 'none';
    arrow.textContent     = collapsed ? '▾' : '▸';
  }

  // ── Clear all ──
  function clearAll() {
    if (confirm('Clear all response history?')) {
      document.querySelector('.feed').innerHTML = \`
        <div class="empty-state">
          <div class="empty-icon">🤖</div>
          <div class="empty-title">History cleared</div>
          <div class="empty-sub">Ask a new question to get started</div>
        </div>\`;
      document.querySelector('.count-pill').textContent = '0';
      document.querySelector('.clear-btn')?.remove();
    }
  }
</script>
</body>
</html>`;
}

function buildCard(d: ResponsePanelData, idx: number): string {
  const color = providerColor(d.modelLabel);
  const icon  = providerIcon(d.modelLabel);
  const seqNum = history.length - idx; // #1 is oldest, highest is newest
  const badge = d.fromCache
    ? `<span class="badge badge-cache">⚡ Cached</span>`
    : `<span class="badge badge-live">● Live</span>`;

  const tokRow = d.fromCache
    ? `<span class="tok-row">No tokens — cached</span>`
    : `<div class="tok-row">
        <span>↑ ${d.inputTokens}</span>
        <span class="tok-sep">·</span>
        <span>↓ ${d.outputTokens}</span>
        <span class="tok-sep">·</span>
        <span class="total">${d.totalTokens} tokens</span>
       </div>`;

  const rendered = markdownToHtml(d.responseText);

  return `
  <div class="card">
    <div class="card-band" style="background:${color}"></div>

    <div class="card-header" onclick="toggleCard(${idx})" style="cursor:pointer">
      <div class="card-left">
        <span class="seq-num" style="background:${color}">${seqNum}</span>
        <span class="provider-icon">${icon}</span>
        <span class="model-name" style="color:${color}">${escapeHtml(d.modelLabel)}</span>
        ${badge}
      </div>
      <div class="card-right">
        ${tokRow}
        <span class="time-label">${timeAgo(d.timestamp)}</span>
        <span id="arrow-${idx}" style="color:var(--muted);font-size:12px">▾</span>
      </div>
    </div>

    <div class="prompt-strip">
      <strong>📝</strong>
      <span>${escapeHtml(d.promptSummary.slice(0, 200))}${d.promptSummary.length > 200 ? '…' : ''}</span>
    </div>

    <div class="card-toolbar" id="toolbar-${idx}">
      <button class="action-btn" onclick="copyResponse(this, ${idx})">⎘ Copy response</button>
      <button class="action-btn" style="border-color:rgba(88,166,255,.35);color:var(--accent)" onclick="askFollowUp(${idx})">💬 Ask follow-up</button>
    </div>

    <div class="card-body" id="body-${idx}">
      ${rendered}
    </div>
  </div>`;
}
