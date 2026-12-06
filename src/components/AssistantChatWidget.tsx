import { FormEvent, useEffect, useRef, useState } from 'react';
import { WHATSAPP_URL } from '../data/academyData';
import { createTrialBooking } from '../lib/firestoreService';
import {
  AssistantChatMessage,
  BOOKING_CONFIRMED_REPLY,
  checkClientBookingCooldown,
  detectVisitorLanguage,
  getGreetingMessage,
  getNextMissingStep,
  getStepPrompt,
  INITIAL_BOOKING_DRAFT,
  isDraftComplete,
  processFallbackTurn,
  recordClientBookingSubmission,
  TrialBookingDraft,
} from '../lib/trialBookingChat';

interface ServerChatResponse {
  reply?: string;
  draft?: Partial<TrialBookingDraft>;
  readyToConfirm?: boolean;
  shouldSubmit?: boolean;
  offerWhatsApp?: boolean;
  fallbackRequired?: boolean;
  error?: string;
}

function getAssistantEndpoint(): string | null {
  const configured = (import.meta.env.VITE_ASSISTANT_FUNCTION_URL as string | undefined)?.trim();
  if (configured) return configured;
  if (typeof window !== 'undefined' && window.location.hostname.endsWith('github.io')) {
    return null;
  }
  return '/api/assistant/chat';
}

export function AssistantChatWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<AssistantChatMessage[]>(() => [getGreetingMessage()]);
  const [draft, setDraft] = useState<TrialBookingDraft>({ ...INITIAL_BOOKING_DRAFT });
  const [inBookingFlow, setInBookingFlow] = useState(false);
  const [awaitingConfirmation, setAwaitingConfirmation] = useState(false);
  const [fallbackMode, setFallbackMode] = useState(() => getAssistantEndpoint() === null);
  const [inputText, setInputText] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [busy, setBusy] = useState(false);
  const [submittingBooking, setSubmittingBooking] = useState(false);
  const [bookingCompleted, setBookingCompleted] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const lastSentAtRef = useRef<number>(0);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen, busy]);

  useEffect(() => {
    if (isOpen) {
      const timer = window.setTimeout(() => inputRef.current?.focus(), 120);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [isOpen]);

  const appendMessage = (msg: Omit<AssistantChatMessage, 'id'>) => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    setMessages((prev) => [...prev, { ...msg, id }]);
  };

  const handleResetChat = () => {
    setMessages([getGreetingMessage()]);
    setDraft({ ...INITIAL_BOOKING_DRAFT });
    setInBookingFlow(false);
    setAwaitingConfirmation(false);
    setBookingCompleted(false);
    setBusy(false);
    setInputText('');
  };

  const submitConfirmedDraft = async (finalDraft: TrialBookingDraft) => {
    if (!checkClientBookingCooldown()) {
      appendMessage({
        role: 'assistant',
        text: 'Several free trial requests were already submitted from this device recently. Please message us on WhatsApp if you need urgent assistance.',
        offerWhatsApp: true,
      });
      return;
    }

    setSubmittingBooking(true);
    try {
      await createTrialBooking({
        name: finalDraft.name,
        phone: finalDraft.phone,
        email: finalDraft.email,
        country: finalDraft.country,
        city: finalDraft.city,
        studentAge: finalDraft.studentAge,
        course: finalDraft.course,
        platform: finalDraft.platform,
        preferredTime: finalDraft.preferredTime,
        timezone: finalDraft.timezone,
        honeypot,
      });
      recordClientBookingSubmission();
      setBookingCompleted(true);
      setInBookingFlow(false);
      setAwaitingConfirmation(false);
      setDraft({ ...INITIAL_BOOKING_DRAFT });
      appendMessage({
        role: 'assistant',
        text: BOOKING_CONFIRMED_REPLY,
        offerWhatsApp: true,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      appendMessage({
        role: 'assistant',
        text:
          msg && msg.toLowerCase().includes('invalid')
            ? `${msg} Please check your details or message us directly on WhatsApp.`
            : 'We could not save your booking right now due to a connection issue. Please try confirming again or tap Chat on WhatsApp below.',
        offerWhatsApp: true,
        quickReplies: ['Yes, confirm booking', 'Start over'],
      });
    } finally {
      setSubmittingBooking(false);
    }
  };

  const runGuidedFallback = async (trimmed: string) => {
    const result = processFallbackTurn({
      text: trimmed,
      draft,
      awaitingConfirmation,
      inBookingFlow,
      honeypot,
    });

    setDraft(result.draft);
    setInBookingFlow(result.inBookingFlow);
    setAwaitingConfirmation(result.readyToConfirm);

    if (result.shouldSubmit && isDraftComplete(result.draft)) {
      await submitConfirmedDraft(result.draft);
      return;
    }

    appendMessage({
      role: 'assistant',
      text: result.reply,
      offerWhatsApp: result.offerWhatsApp,
      quickReplies: result.quickReplies,
    });
  };

  const sendMessage = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || busy || submittingBooking) return;

    // Basic spam & rapid-click guard
    if (honeypot.trim().length > 0) return;
    const now = Date.now();
    if (now - lastSentAtRef.current < 650) return;
    lastSentAtRef.current = now;

    if (bookingCompleted) {
      setBookingCompleted(false);
    }

    setInputText('');
    const userMsg: AssistantChatMessage = {
      id: `${now}_u`,
      role: 'user',
      text: trimmed,
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);

    const endpoint = getAssistantEndpoint();
    // Use lightweight local guided mode directly if backend was already unavailable or static host
    if (fallbackMode || !endpoint) {
      await runGuidedFallback(trimmed);
      return;
    }

    setBusy(true);
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 9500);

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          messages: nextHistory.slice(-14).map((m) => ({ role: m.role, text: m.text })),
          currentDraft: draft,
          awaitingConfirmation,
          honeypot,
        }),
      });
      window.clearTimeout(timeoutId);

      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as ServerChatResponse;
        if (res.status === 429 && errData.error) {
          appendMessage({
            role: 'assistant',
            text: errData.error,
            offerWhatsApp: true,
          });
          return;
        }
        // Automatically fall back to built-in guided step-by-step chat if AI server unavailable (e.g., static host / missing key)
        setFallbackMode(true);
        await runGuidedFallback(trimmed);
        return;
      }

      const data = (await res.json()) as ServerChatResponse;
      if (data.fallbackRequired || !data.reply) {
        setFallbackMode(true);
        await runGuidedFallback(trimmed);
        return;
      }

      const mergedDraft: TrialBookingDraft = {
        ...INITIAL_BOOKING_DRAFT,
        ...draft,
        ...(data.draft || {}),
      };
      setDraft(mergedDraft);

      const hasAnyField = Object.values(mergedDraft).some((v) => Boolean(v && v.trim()));
      const nextStep = getNextMissingStep(mergedDraft);
      const complete = isDraftComplete(mergedDraft);
      const shouldConfirmNow = Boolean(complete && data.readyToConfirm && !data.shouldSubmit);

      setInBookingFlow(hasAnyField && !complete);
      setAwaitingConfirmation(shouldConfirmNow);

      if (data.shouldSubmit && complete) {
        await submitConfirmedDraft(mergedDraft);
        return;
      }

      let quickReplies: string[] | undefined;
      if (shouldConfirmNow) {
        quickReplies = ['Yes, confirm booking', 'Start over'];
      } else if (hasAnyField && nextStep) {
        quickReplies = getStepPrompt(nextStep, detectVisitorLanguage(trimmed)).quickReplies;
      }

      appendMessage({
        role: 'assistant',
        text: data.reply,
        offerWhatsApp: Boolean(data.offerWhatsApp),
        quickReplies,
      });
    } catch {
      window.clearTimeout(timeoutId);
      setFallbackMode(true);
      await runGuidedFallback(trimmed);
    } finally {
      setBusy(false);
    }
  };

  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendMessage(inputText);
  };

  return (
    <div className="fixed bottom-4 right-4 lg:bottom-5 lg:right-5 z-50 flex flex-col items-end gap-3">
      {isOpen && (
        <section
          id="assistant-chat-dialog"
          role="dialog"
          aria-modal="false"
          aria-labelledby="assistant-chat-title"
          className="modal-pop-in w-[calc(100vw-2rem)] sm:w-[370px] max-h-[78vh] flex flex-col rounded-lg bg-dark-surface-card border border-gold-on-dark/45 shadow-2xl overflow-hidden text-dark-on-surface"
        >
          {/* Chat Header */}
          <header className="px-4 py-3 bg-brand-dark-green border-b border-gold-on-dark/25 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-full bg-brand-green border border-gold-on-dark/50 flex items-center justify-center text-gold-on-dark shrink-0">
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  support_agent
                </span>
              </div>
              <div className="min-w-0">
                <h2
                  id="assistant-chat-title"
                  className="font-headline text-label-lg text-gold-on-dark truncate"
                >
                  Ayesha Quran Academy Assistant
                </h2>
                <p className="text-[12px] text-light-on-primary/80 truncate">
                  {fallbackMode ? 'Guided Trial Booking · EN / اردو' : 'Free Trial & Quick Help · EN / اردو'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleResetChat}
                title="Start new conversation"
                aria-label="Reset chat"
                className="btn-interactive w-9 h-9 rounded-DEFAULT inline-flex items-center justify-center text-light-on-primary/80 hover:text-gold-on-dark hover:bg-brand-green/60 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  refresh
                </span>
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                title="Close chat"
                aria-label="Close assistant chat"
                className="btn-interactive w-9 h-9 rounded-DEFAULT inline-flex items-center justify-center text-light-on-primary/80 hover:text-gold-on-dark hover:bg-brand-green/60 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  close
                </span>
              </button>
            </div>
          </header>

          {/* Messages List */}
          <div
            className="flex-1 overflow-y-auto p-3.5 flex flex-col gap-3 bg-dark-surface/75"
            aria-live="polite"
          >
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col gap-1.5 ${
                  m.role === 'user' ? 'items-end' : 'items-start'
                }`}
              >
                <div
                  dir="auto"
                  className={`max-w-[88%] rounded-md px-3.5 py-2.5 text-body-sm leading-relaxed whitespace-pre-line ${
                    m.role === 'user'
                      ? 'bg-brand-green text-light-on-primary border border-gold-on-dark/35'
                      : 'bg-dark-surface-card text-dark-on-surface border border-dark-outline-variant'
                  }`}
                >
                  {m.text}
                </div>

                {m.role === 'assistant' && m.offerWhatsApp && (
                  <a
                    href={WHATSAPP_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-interactive inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-DEFAULT bg-brand-green border border-gold-on-dark/50 text-gold-on-dark font-label text-[13px] hover:bg-brand-dark-green"
                  >
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                      chat
                    </span>
                    <span>Chat on WhatsApp</span>
                  </a>
                )}

                {m.role === 'assistant' &&
                  m.quickReplies &&
                  m.quickReplies.length > 0 &&
                  m.id === messages[messages.length - 1]?.id &&
                  !busy &&
                  !submittingBooking && (
                    <div className="flex flex-wrap gap-1.5 pt-0.5 max-w-[95%]">
                      {m.quickReplies.map((option) => (
                        <button
                          key={option}
                          type="button"
                          onClick={() => void sendMessage(option)}
                          className="btn-interactive min-h-[34px] px-3 py-1 rounded-DEFAULT border border-gold-on-dark/45 bg-dark-surface-muted text-gold-on-dark font-label text-[13px] hover:bg-brand-green hover:text-light-on-primary cursor-pointer"
                        >
                          {option}
                        </button>
                      ))}
                    </div>
                  )}
              </div>
            ))}

            {(busy || submittingBooking) && (
              <div className="flex items-start">
                <div className="rounded-md px-3.5 py-2 bg-dark-surface-card border border-dark-outline-variant text-body-sm text-dark-outline">
                  {submittingBooking ? 'Saving your booking...' : 'Typing...'}
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input Area + WhatsApp helper */}
          <div className="p-3 bg-dark-surface-card border-t border-dark-outline-variant flex flex-col gap-2 shrink-0">
            <form onSubmit={handleFormSubmit} className="flex items-center gap-2">
              {/* Hidden anti-spam honeypot field */}
              <input
                type="text"
                name="website"
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
                tabIndex={-1}
                autoComplete="off"
                aria-hidden="true"
                className="sr-only"
              />
              <input
                ref={inputRef}
                id="assistant-chat-input"
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                disabled={busy || submittingBooking}
                placeholder="Type your message (English or Urdu)..."
                aria-label="Message Ayesha Quran Academy Assistant"
                className="flex-1 min-w-0 min-h-[42px] px-3 py-2 rounded-DEFAULT bg-dark-surface border border-dark-outline-variant text-body-sm text-dark-on-surface placeholder:text-dark-outline focus:outline-none focus:border-gold-on-dark disabled:opacity-60"
              />
              <button
                id="assistant-chat-send"
                type="submit"
                disabled={busy || submittingBooking || !inputText.trim()}
                aria-label="Send message"
                className="btn-interactive min-h-[42px] min-w-[42px] px-3 rounded-DEFAULT bg-gold-on-dark text-on-gold-dark inline-flex items-center justify-center disabled:opacity-50 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  send
                </span>
              </button>
            </form>

            <div className="flex items-center justify-between gap-2 text-[12px] text-dark-outline">
              {!fallbackMode ? (
                <button
                  type="button"
                  onClick={() => {
                    setFallbackMode(true);
                    if (!inBookingFlow) {
                      const lang = detectVisitorLanguage(inputText || '');
                      setInBookingFlow(true);
                      appendMessage({
                        role: 'assistant',
                        text: getStepPrompt('name', lang).text,
                      });
                    }
                  }}
                  className="text-gold-on-dark/90 hover:underline cursor-pointer text-left"
                >
                  Use guided step-by-step form
                </button>
              ) : (
                <span>Step-by-step booking ready</span>
              )}
              <a
                href={WHATSAPP_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="text-gold-on-dark hover:underline inline-flex items-center gap-1"
              >
                <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                  chat
                </span>
                <span>WhatsApp</span>
              </a>
            </div>
          </div>
        </section>
      )}

      {/* Bottom-Right Floating Chat Trigger */}
      <button
        id="assistant-chat-toggle"
        type="button"
        aria-expanded={isOpen}
        aria-controls="assistant-chat-dialog"
        aria-label={isOpen ? 'Close Ayesha Quran Academy Assistant' : 'Open Ayesha Quran Academy Assistant'}
        onClick={() => setIsOpen((prev) => !prev)}
        className="btn-interactive inline-flex items-center gap-2 min-h-[48px] px-4 sm:px-5 py-3 rounded-full bg-brand-green text-light-on-primary border border-gold-on-dark shadow-lg hover:bg-brand-dark-green focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-on-dark cursor-pointer"
      >
        <span className="material-symbols-outlined text-[22px] text-gold-on-dark" aria-hidden="true">
          {isOpen ? 'close' : 'smart_toy'}
        </span>
        <span className="font-label text-label-lg whitespace-nowrap">
          {isOpen ? 'Close Chat' : 'Free Trial Chat'}
        </span>
      </button>
    </div>
  );
}
