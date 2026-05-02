# AI Router

**Route your AI prompts intelligently across 20+ free models — zero payment required.**

AI Router automatically analyzes your prompt's complexity and picks the best free AI model for the job. If one provider hits a rate limit, it seamlessly falls back to the next available free model — so you never get stuck.

---

## Installation

> **Note:** This extension is not yet on the VS Code Marketplace. Install it manually using the `.vsix` file.

1. Download the latest **`ai-router-x.x.x.vsix`** file from the [Releases](https://github.com/pirathap-dev/AI_Router/releases) page
2. Open VS Code
3. Press `Ctrl+Shift+P` → type **Install from VSIX** → select it
4. Browse to and select the downloaded `.vsix` file
5. VS Code will install and reload automatically
6. You will see the **AI Router icon** appear in the Activity Bar on the left

After installation, proceed to [Setup](#setup) to configure your free API keys.

## Features

- 🔀 **Smart Routing** — Analyzes complexity (1–10) and picks the right model tier automatically
- 🆓 **100% Free** — Only uses Groq, GitHub Models, and OpenRouter free tiers. No paid APIs.
- 🔄 **Auto Fallback** — If a model is rate-limited, tries the next free model automatically
- 💬 **Code + Comment** — Select code → add your question → get a targeted answer
- 🖼️ **Response Panel** — Every response opens in a beautiful formatted panel with syntax-highlighted code blocks
- 📜 **Response History** — All responses stay as collapsible, color-coded cards in a single panel
- 🔁 **Follow-up Questions** — Ask follow-ups directly from the panel (whole response, code block, or selected text)
- 📦 **Caching** — Exact same prompt twice? Returns cached result instantly (0 tokens used)
- 📊 **Live Dashboard** — Sidebar tracks daily free tier limits + tokens used per provider

---

## Free Model Pool (20+ Models)

All models below are **completely free** — no credit card needed.

### 🟢 Simple Tasks (Complexity 1–3)
*Quick questions, explanations, summaries, translations*

| Priority | Provider | Model |
|---|---|---|
| 1st | GitHub | `gpt-4o-mini` |
| 2nd | Groq | `llama-3.1-8b-instant` ⚡ fastest |
| 3rd | OpenRouter | `meta-llama/llama-3.2-3b-instruct:free` |
| 4th | OpenRouter | `microsoft/phi-3-mini-128k-instruct:free` |
| 5th | OpenRouter | `meta-llama/llama-3.1-8b-instruct:free` |

### 🟡 Medium Tasks (Complexity 4–6)
*Debugging, refactoring, implementing features, code improvement*

| Priority | Provider | Model |
|---|---|---|
| 1st | GitHub | `gpt-4o` |
| 2nd | Groq | `llama-3.3-70b-versatile` |
| 3rd | OpenRouter | `cognitivecomputations/dolphin3.0-mistral-24b:free` |
| 4th | OpenRouter | `qwen/qwen-2-7b-instruct:free` |
| 5th | OpenRouter | `meta-llama/llama-3.1-8b-instruct:free` |
| Fallback | Groq | `llama-3.1-8b-instant` |

### 🔴 Complex Tasks (Complexity 7–10)
*Architecture design, system design, performance analysis, security review*

| Priority | Provider | Model |
|---|---|---|
| 1st | GitHub | `gpt-4o` |
| 2nd | Groq | `llama-3.3-70b-versatile` |
| 3rd | OpenRouter | `deepseek/deepseek-r1:free` 🧠 reasoning |
| 4th | OpenRouter | `cognitivecomputations/dolphin3.0-r1-mistral-24b:free` 🧠 reasoning |
| 5th | OpenRouter | `meta-llama/llama-3.3-70b-instruct:free` |
| 6th | Groq | `deepseek-r1-distill-llama-70b` |
| 7th | OpenRouter | `nousresearch/hermes-3-llama-3.1-405b:free` |
| 8th | OpenRouter | `nvidia/llama-3.1-nemotron-70b-instruct:free` |
| Last resort | Groq | `llama-3.1-8b-instant` |

---

## How Fallback Works

```
You ask a question
        ↓
AI Router analyzes complexity (1-10) & picks best model tier
        ↓
Try Model #1 → Rate limited or unavailable?
        ↓ YES
Try Model #2 → Rate limited?
        ↓ YES
Try Model #3 → ✅ Success!
        ↓
Response opens in formatted panel
```

The Output panel log shows exactly what's happening at every step:
- `⏳ [1/9] Requesting from GitHub · GPT-4o…`
- `⚠ Rate limit on GitHub · GPT-4o — trying next free model…`
- `✅ Response from Groq · Llama 3.3 70B (1,707 tokens)`

---

## Response Panel

Every response opens in a **dedicated panel** to the right of your editor — no more reading raw text in the Output terminal.

### Features of the Response Panel
- 🎨 **Rendered Markdown** — Headers, bold, lists, and code all formatted properly
- 🖌️ **Syntax-highlighted code blocks** with individual **⎘ Copy** buttons
- 📜 **Full history** — All responses stacked as color-coded cards (newest at top)
- 🔢 **Numbered & color-coded** — Each card has a sequence number and a provider color band:
  - 🔵 Blue = GitHub Models
  - 🟢 Green = Groq
  - 🟠 Orange = OpenRouter
- ⏱️ **Time ago** — See when each response was generated
- 📊 **Token counts** — `↑ in · ↓ out · total` displayed per card
- ▾ **Collapse/Expand** — Click any card header to fold old responses
- 🗑️ **Clear all** — Wipe history with one button

---

## Follow-up Questions

You can ask follow-up questions **directly from the response panel** in three ways:

| Method | How to use | Sends as context |
|---|---|---|
| **💬 Ask follow-up** button | Click on any card's toolbar | The entire response |
| **💬 Ask about this** button | Click on any code block header | Just that code block |
| **💬 Ask about selection** popup | Highlight any text in the panel | Only the highlighted text |

In all cases, a VS Code input box opens — type your question, press Enter, and the routing loop fires automatically with your question + context included.

---

## Daily Free Tier Limits

| Provider | Free Requests/Day | Notes |
|---|---|---|
| **Groq** | ~14,400 req/day | Fastest inference, multiple models |
| **GitHub Models** | 50-150 req/day | High-quality (GPT-4o) via Personal Access Token |
| **OpenRouter** | ~1,000 req/day | Many models with `:free` suffix |

> **Tip:** Configure all 3 providers to maximize your combined free quota and fallback coverage.

---

## Setup

### Step 1: Get free API keys (no credit card required)

| Provider | Sign-up Link | Free Tier |
|---|---|---|
| **Groq** | https://console.groq.com/keys | 14,400 req/day |
| **GitHub Models** | https://github.com/settings/tokens (classic token, no scopes needed) | 50-150 req/day (GPT-4o) |
| **OpenRouter** | https://openrouter.ai/keys | Free models always available |

### Step 2: Configure in VS Code
```
Ctrl+Shift+P → AI Router: Configure API Keys
```
Select a provider, paste your key. Repeat for all 3.

### Step 3: Use it
1. Select any text or code in the editor
2. Right-click → **Route & Ask AI**
3. Type your question (or press Enter to use selection as-is)
4. Response opens in the panel on the right side of your editor

---

## Commands

| Command | How to trigger |
|---|---|
| **Route & Ask AI** | Right-click on selected text |
| **Configure API Keys** | `Ctrl+Shift+P` → AI Router: Configure API Keys |
| **Show Token Dashboard** | Click the AI Router icon in the Activity Bar |
| **Reset Token Counter** | `Ctrl+Shift+P` → AI Router: Reset Token Counter |

---

## Cost Modes

Go to **Settings** → search `ai-router.costMode`:

| Mode | Behaviour |
|---|---|
| `budget` | Always starts with the lightest/fastest free model |
| `balanced` *(default)* | Picks model tier by complexity score |
| `premium` | Starts with the most capable free models first |

---

## Caching

If you ask the **exact same prompt** twice:
- The second request is **instant** — served from local cache
- **Zero tokens** consumed
- Cache entries expire after **30 days**

---

## Troubleshooting

| Problem | Solution |
|---|---|
| `No API keys configured` | Run `AI Router: Configure API Keys` |
| `All models rate-limited` | Wait a few minutes, or add more provider keys |
| Extension not in right-click menu | Make sure you have text selected first |
| Sidebar not showing | Click the AI Router icon in the Activity Bar |
| Response panel not opening | Check Output panel for errors; try reloading VS Code window |
| Response cut off | Increase `ai-router.maxTokens` in Settings (try 4096 or 8192) |
