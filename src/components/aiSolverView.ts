import { AI_PROVIDERS, AI_SOLVER_EXAMPLES, APEXNOVA_AI_URL, APEXNOVA_APPS } from '../constants';
import type {
  AIChatMessage,
  AISolverMode,
  AISolverOutput,
  AppSettings,
  CalcResult,
  ServerPublicConfig,
} from '../types';
import { escapeHtml, formatDigitCount } from '../utils/format';
import { sound } from '../utils/audio';
import { icons } from './icons';

export interface AISolverViewState {
  mode: AISolverMode;
  prompt: string;
  loading: boolean;
  output: AISolverOutput | null;
  error: string | null;
  chatMessages: AIChatMessage[];
  chatDraft: string;
  chatLoading: boolean;
  lastCalc: CalcResult | null;
  serverConfig: ServerPublicConfig | null;
  isFounder: boolean;
  listening: boolean;
  settings: AppSettings;
}

export interface AISolverViewActions {
  onModeChange: (mode: AISolverMode) => void;
  onPromptChange: (val: string) => void;
  onSolve: (prompt: string) => void;
  onSolveOffline: (prompt: string) => void;
  onChatDraftChange: (val: string) => void;
  onSendChat: (text: string) => void;
  onClearChat: () => void;
  onExplainLastResult: () => void;
  onToggleVoice: () => void;
  onSendFormula: (formula: string) => void;
  onCopyText: (text: string, label: string) => void;
  onOpenSettingsBYOK: () => void;
  onOpenUpgrade: () => void;
}

const CHAT_SUGGESTIONS = [
  'Why does 100,000! end in so many zeros?',
  'Explain Benford’s Law with 2^1000000',
  'Give me a crazy giant formula to try!',
  'How does Chudnovsky compute Pi so fast?',
];

export function renderAISolverView(
  container: HTMLElement,
  state: AISolverViewState,
  actions: AISolverViewActions,
): void {
  const providerId = state.settings.byok.activeProvider;
  const providerCfg = AI_PROVIDERS.find((p) => p.id === providerId) ?? AI_PROVIDERS[0];
  const savedKey = state.settings.byok.keys[providerId]?.trim() ?? '';
  const model = state.settings.byok.models[providerId] || providerCfg.defaultModel;
  const hasKey = savedKey.length > 0;
  const hasServerAI = Boolean(state.serverConfig?.serverAI?.available);
  const aiStatusLabel = hasKey
    ? `BYOK · ${providerCfg.name} (${model})`
    : hasServerAI
      ? `${state.serverConfig!.serverAI.label}${state.isFounder ? ' · Founder Priority' : ' · Free Guest'}`
      : 'Offline Guest Parser';

  const modeTabsHtml = `
    <div class="inline-flex p-1 rounded-xl bg-[var(--bg)] border border-[var(--border)] gap-1">
      ${(
        [
          ['translate', 'Formula Translator'],
          ['chat', 'ApexNova AI Chat'],
          ['explain', 'Explain Result'],
        ] as Array<[AISolverMode, string]>
      )
        .map(
          ([id, label]) => `
          <button
            type="button"
            data-ai-mode="${id}"
            class="px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
              state.mode === id ? 'bg-[var(--accent)] text-[var(--accent-fg)]' : 'text-[var(--text-muted)] hover:text-[var(--text)]'
            }"
          >${label}</button>`,
        )
        .join('')}
    </div>
  `;

  const apexBannerHtml = `
    <div class="surface-card p-4 flex flex-wrap items-center justify-between gap-3 border-[var(--border-strong)]">
      <div class="flex flex-col gap-0.5 min-w-[220px] flex-1">
        <div class="text-sm font-semibold flex items-center gap-2">
          ${icons.sparkles}<span>Powered by ApexNova AI</span>
          <span class="px-2 py-0.5 rounded-full text-[10px] font-mono bg-[var(--accent-soft)]" style="color:var(--accent)">${escapeHtml(aiStatusLabel)}</span>
        </div>
        <p class="text-xs text-[var(--text-muted)]">
          Chat, translate word problems into giant formulas, use voice input, or launch the full standalone ApexNova AI app.
        </p>
      </div>
      <div class="flex flex-wrap items-center gap-2 shrink-0">
        <a
          href="${APEXNOVA_AI_URL}"
          target="_blank"
          rel="noopener noreferrer"
          class="btn-accent px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 min-h-[40px] whitespace-nowrap"
        >
          <span>Open ApexNova AI</span>${icons.externalLink}
        </a>
        <button type="button" data-ai-open-settings class="btn-secondary px-3 py-2 rounded-xl text-xs font-semibold min-h-[40px]">
          ${hasKey ? 'BYOK Key' : 'Add BYOK'}
        </button>
      </div>
    </div>
    <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5" aria-label="ApexNova ecosystem apps">
      ${APEXNOVA_APPS.map(
        (app) => `
        <a
          href="${escapeHtml(app.url)}"
          target="_blank"
          rel="noopener noreferrer"
          class="surface-card p-3.5 flex items-center justify-between gap-3 hover:border-[var(--accent)] transition-colors"
        >
          <div class="min-w-0">
            <div class="flex items-center gap-2">
              <span class="text-xs font-semibold truncate">${escapeHtml(app.name)}</span>
              <span class="text-[9px] font-mono px-1.5 py-0.5 rounded bg-[var(--accent-soft)] shrink-0" style="color:var(--accent)">${escapeHtml(app.badge)}</span>
            </div>
            <p class="text-[11px] text-[var(--text-muted)] truncate mt-0.5">${escapeHtml(app.subtitle)}</p>
          </div>
          <span class="text-[var(--text-muted)] shrink-0">${icons.externalLink}</span>
        </a>`,
      ).join('')}
    </div>
  `;

  let bodyHtml = '';

  if (state.mode === 'chat') {
    bodyHtml = `
      <div class="surface-card p-4 sm:p-5 flex flex-col gap-4">
        <div class="flex items-center justify-between gap-2">
          <h3 class="text-sm font-semibold">Interactive ApexNova AI Math Tutor</h3>
          <button type="button" data-ai-clear-chat class="text-xs text-[var(--text-muted)] hover:text-[var(--text)]">Clear Chat</button>
        </div>

        <div class="flex flex-col gap-3 max-h-[380px] min-h-[220px] overflow-y-auto digits-scroll pr-1" data-ai-chat-scroll>
          ${
            state.chatMessages.length === 0
              ? `<div class="py-8 flex flex-col items-center gap-3 text-center">
                  <p class="text-xs text-[var(--text-muted)] max-w-md">Ask anything about giant numbers, primes, Pi, combinatorics, or math history — any formula in backticks becomes a one-tap Calculator button!</p>
                  <div class="flex flex-wrap justify-center gap-2">
                    ${CHAT_SUGGESTIONS.map(
                      (s) =>
                        `<button type="button" data-ai-chat-chip="${escapeHtml(s)}" class="btn-secondary px-3 py-1.5 rounded-lg text-[11px]">${escapeHtml(s)}</button>`,
                    ).join('')}
                  </div>
                </div>`
              : state.chatMessages
                  .map(
                    (m) => `
                  <div class="flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'} gap-1">
                    <div class="max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
                      m.role === 'user'
                        ? 'bg-[var(--accent)] text-[var(--accent-fg)] rounded-br-sm'
                        : 'bg-[var(--bg)] border border-[var(--border)] rounded-bl-sm'
                    }">${
                      m.role === 'assistant'
                        ? `<div class="text-[9px] font-mono uppercase tracking-wider text-amber-300/90 mb-1">AI-Generated Explanation — verify numeric claims in Calculator</div>`
                        : ''
                    }${escapeHtml(m.content)}</div>
                    ${
                      m.role === 'assistant'
                        ? `<div class="flex flex-wrap items-center gap-1.5 px-1">
                            ${(m.suggestedFormulas ?? [])
                              .map(
                                (f) =>
                                  `<button type="button" data-ai-send="${escapeHtml(f)}" class="px-2 py-0.5 rounded bg-[var(--accent-soft)] border border-[var(--accent)]/30 font-mono text-[10px]" style="color:var(--accent)">Compute ${escapeHtml(f)} →</button>`,
                              )
                              .join('')}
                            <button type="button" data-ai-copy="${escapeHtml(m.content)}" class="text-[10px] text-[var(--text-muted)] hover:text-[var(--text)]">Copy</button>
                          </div>`
                        : ''
                    }
                  </div>`,
                  )
                  .join('')
          }
          ${state.chatLoading ? `<p class="text-xs font-mono text-[var(--text-muted)]">ApexNova AI is thinking...</p>` : ''}
        </div>

        ${state.error ? `<div class="p-3 rounded-xl bg-[var(--key-danger)] text-[var(--key-danger-fg)] text-xs">${escapeHtml(state.error)}</div>` : ''}

        <form data-ai-chat-form class="flex items-center gap-2">
          <button
            type="button"
            data-ai-voice
            title="Voice input"
            aria-label="Voice input"
            class="btn-secondary p-2.5 rounded-xl shrink-0 min-h-[42px] ${state.listening ? 'border-red-400 text-red-400' : ''}"
          >${icons.mic}</button>
          <input
            type="text"
            data-ai-chat-input
            value="${escapeHtml(state.chatDraft)}"
            placeholder="Ask ApexNova AI anything about math or big numbers..."
            class="flex-1 px-3 py-2.5 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-xs outline-none focus:border-[var(--accent)] min-h-[42px]"
          />
          <button type="submit" class="btn-accent px-4 py-2.5 rounded-xl text-xs font-semibold min-h-[42px] flex items-center gap-1.5" ${state.chatLoading ? 'disabled' : ''}>
            ${icons.send}<span>Send</span>
          </button>
        </form>
      </div>
    `;
  } else if (state.mode === 'explain') {
    bodyHtml = `
      <div class="surface-card p-5 flex flex-col gap-4">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 class="text-sm font-semibold">Explain My Latest Giant Result</h3>
            <p class="text-xs text-[var(--text-muted)]">
              ${
                state.lastCalc
                  ? `Latest result: <code class="font-mono text-[var(--text)]">${escapeHtml(state.lastCalc.expression)}</code> (${formatDigitCount(state.lastCalc.totalDigits)} digits)`
                  : 'Run any calculation in the Calculator tab first, then explain it here!'
              }
            </p>
          </div>
          <button
            type="button"
            data-ai-explain-btn
            class="btn-accent px-4 py-2.5 rounded-xl text-xs font-semibold min-h-[42px]"
            ${!state.lastCalc || state.chatLoading ? 'disabled' : ''}
          >${state.chatLoading ? 'Explaining...' : 'Explain with ApexNova AI'}</button>
        </div>
        ${state.error ? `<div class="p-3 rounded-xl bg-[var(--key-danger)] text-[var(--key-danger-fg)] text-xs">${escapeHtml(state.error)}</div>` : ''}
        ${
          state.chatMessages.length > 0
            ? `<div class="lcd-screen p-4 text-xs leading-relaxed whitespace-pre-wrap">${escapeHtml(state.chatMessages[state.chatMessages.length - 1].content)}</div>`
            : `<p class="text-xs text-[var(--text-muted)]">Get a clear, mind-blowing cosmic &amp; mathematical breakdown of the scale, digit count, and properties of your exact calculated number.</p>`
        }
      </div>
    `;
  } else {
    bodyHtml = `
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <section class="lg:col-span-7 flex flex-col gap-4">
          <div class="surface-card p-4 flex flex-col gap-3">
            <div class="flex items-center justify-between gap-2">
              <label for="ai-word-problem" class="text-xs font-medium text-[var(--text-muted)]">Describe your math problem in plain English</label>
              <button type="button" data-ai-voice class="btn-secondary px-2.5 py-1 rounded-lg text-[11px] flex items-center gap-1 ${state.listening ? 'border-red-400 text-red-400' : ''}">
                ${icons.mic}<span>${state.listening ? 'Listening...' : 'Voice'}</span>
              </button>
            </div>
            <textarea
              id="ai-word-problem"
              data-ai-input
              rows="4"
              placeholder="e.g., How many ways can you choose 500 items from 1,000? Or compute 2 raised to 262,144."
              class="w-full p-3 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-sm outline-none focus:border-[var(--accent)] resize-none"
            >${escapeHtml(state.prompt)}</textarea>

            <div class="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                data-ai-solve-offline
                class="btn-secondary px-4 py-2.5 rounded-xl text-xs font-semibold min-h-[44px] whitespace-nowrap"
              >
                Translate Offline
              </button>
              <button
                type="button"
                data-ai-solve
                class="btn-accent px-5 py-2.5 rounded-xl text-xs font-semibold min-h-[44px] flex items-center gap-2 disabled:opacity-50 whitespace-nowrap"
                ${state.loading ? 'disabled' : ''}
              >
                ${icons.sparkles}<span>${state.loading ? 'Translating...' : hasKey ? `Ask ${escapeHtml(providerCfg.name)}` : hasServerAI ? 'Translate with ApexNova AI' : 'Upgrade / Add Key'}</span>
              </button>
            </div>
          </div>

          <div class="flex flex-col gap-2">
            <p class="text-xs font-medium text-[var(--text-muted)]">Example prompts (click to translate instantaneously)</p>
            <div class="flex flex-wrap gap-2">
              ${AI_SOLVER_EXAMPLES.map(
                (ex) => `
                <button
                  type="button"
                  data-ai-example="${escapeHtml(ex)}"
                  class="btn-secondary px-3 py-2 rounded-lg text-xs text-left"
                >${escapeHtml(ex)}</button>`,
              ).join('')}
            </div>
          </div>
        </section>

        <section class="lg:col-span-5 flex flex-col gap-4" aria-label="AI translation output">
          <div class="surface-card p-5 min-h-[260px] flex flex-col gap-4">
            <div class="flex items-center justify-between gap-2">
              <h3 class="text-sm font-semibold">Translated Formula &amp; Steps</h3>
              ${state.output ? `<span class="text-[10px] font-mono text-[var(--text-muted)]">${escapeHtml(state.output.provider)}</span>` : ''}
            </div>
            ${
              state.loading
                ? `<p class="text-xs text-[var(--text-muted)] font-mono py-8 text-center">Translating with ${escapeHtml(aiStatusLabel)}...</p>`
                : state.error
                  ? `<div class="p-3.5 rounded-xl bg-[var(--key-danger)] text-[var(--key-danger-fg)] text-xs break-words overflow-hidden" role="alert">${escapeHtml(state.error)}</div>`
                  : state.output
                    ? `
                  <div class="flex flex-col gap-4">
                    <div class="lcd-screen p-3.5 flex flex-col gap-2">
                      <div class="flex items-center justify-between gap-2 text-[10px] font-mono">
                        <span class="opacity-75">Suggested Formula</span>
                        <span class="text-amber-300">AI Suggestion · Verify in Engine</span>
                      </div>
                      <code class="font-mono text-base font-semibold break-all" data-testid="ai-formula">${escapeHtml(state.output.formula)}</code>
                    </div>
                    <p class="text-xs text-[var(--text)] leading-relaxed">${escapeHtml(state.output.explanation)}</p>
                    ${
                      state.output.steps.length > 0
                        ? `<ol class="list-decimal list-inside text-xs text-[var(--text-muted)] flex flex-col gap-1.5">
                            ${state.output.steps.map((s) => `<li>${escapeHtml(s)}</li>`).join('')}
                          </ol>`
                        : ''
                    }
                    <p class="text-[11px] text-[var(--text-muted)]">${escapeHtml(state.output.summary)}</p>
                    <button
                      type="button"
                      data-ai-send="${escapeHtml(state.output.formula)}"
                      class="btn-accent w-full py-3 rounded-xl text-xs font-semibold min-h-[46px] flex items-center justify-center gap-2"
                    >
                      <span>Send Formula to Calculator</span>${icons.arrowRight}
                    </button>
                  </div>`
                    : `<p class="text-xs text-[var(--text-muted)] leading-relaxed py-6">
                        Submit a word problem to see its exact formula, step-by-step derivation, and a one-tap button to compute every single digit locally with zero timeouts.
                      </p>`
            }
          </div>
        </section>
      </div>
    `;
  }

  container.innerHTML = `
    <div class="flex flex-col gap-4 max-w-6xl mx-auto">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 class="font-display text-2xl font-bold tracking-tight">AI Assistant &amp; Math Solver</h2>
          <p class="text-xs text-[var(--text-muted)]">Translate English to exact formulas, chat with the AI math tutor, or explain giant calculated numbers.</p>
        </div>
        ${modeTabsHtml}
      </div>
      ${apexBannerHtml}
      ${bodyHtml}
    </div>
  `;

  container.querySelectorAll<HTMLButtonElement>('[data-ai-mode]').forEach((b) => {
    b.addEventListener('click', () => {
      sound.click();
      actions.onModeChange(b.dataset.aiMode as AISolverMode);
    });
  });

  container.querySelector('[data-ai-open-settings]')?.addEventListener('click', () => actions.onOpenSettingsBYOK());
  container.querySelector('[data-ai-open-upgrade]')?.addEventListener('click', () => actions.onOpenUpgrade());
  container.querySelector('[data-ai-voice]')?.addEventListener('click', () => actions.onToggleVoice());
  container.querySelector('[data-ai-clear-chat]')?.addEventListener('click', () => actions.onClearChat());
  container.querySelector('[data-ai-explain-btn]')?.addEventListener('click', () => actions.onExplainLastResult());

  const inp = container.querySelector<HTMLTextAreaElement>('[data-ai-input]');
  if (inp) {
    inp.addEventListener('input', () => actions.onPromptChange(inp.value));
    container.querySelector('[data-ai-solve-offline]')?.addEventListener('click', () => {
      sound.click();
      actions.onSolveOffline(inp.value);
    });
    container.querySelector('[data-ai-solve]')?.addEventListener('click', () => {
      sound.click();
      actions.onSolve(inp.value);
    });
    container.querySelectorAll<HTMLButtonElement>('[data-ai-example]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sound.click();
        const val = btn.dataset.aiExample || '';
        inp.value = val;
        actions.onPromptChange(val);
        actions.onSolveOffline(val);
      });
    });
  }

  const chatInp = container.querySelector<HTMLInputElement>('[data-ai-chat-input]');
  if (chatInp) {
    chatInp.addEventListener('input', () => actions.onChatDraftChange(chatInp.value));
    container.querySelector<HTMLFormElement>('[data-ai-chat-form]')?.addEventListener('submit', (e) => {
      e.preventDefault();
      sound.click();
      actions.onSendChat(chatInp.value);
    });
  }

  container.querySelectorAll<HTMLButtonElement>('[data-ai-chat-chip]').forEach((btn) => {
    btn.addEventListener('click', () => {
      sound.click();
      actions.onSendChat(btn.dataset.aiChatChip || '');
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-ai-send]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const f = btn.dataset.aiSend || '';
      if (f) actions.onSendFormula(f);
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-ai-copy]').forEach((btn) => {
    btn.addEventListener('click', () => {
      actions.onCopyText(btn.dataset.aiCopy || '', 'Copied AI reply');
    });
  });

  const scrollBox = container.querySelector<HTMLElement>('[data-ai-chat-scroll]');
  if (scrollBox) scrollBox.scrollTop = scrollBox.scrollHeight;
}
