import { AlertTriangle, Mic, MicOff, RotateCcw, SendHorizonal, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useSpeechRecognition } from '../../hooks/useSpeechRecognition';
import { aiService } from '../../services';
import { LogoMark, SpinningLogoMark } from '../common/Logo';

/** Assistant avatar: the KharchAI symbol on a soft circle. */
function BotAvatar({ className = '' }) {
  return (
    <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-50 ${className}`}>
      <LogoMark className="h-5 w-5" />
    </span>
  );
}
import RichText from './RichText';

export const SUGGESTED_QUESTIONS = [
  'How much did I spend on food this month?',
  'What was my highest expense?',
  'Compare my expenses for the last two months.',
  'Which category has the highest spending?',
  'How much did I save this year?',
  'Suggest ways to reduce my spending.',
];

function time(date) {
  return date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
}

function AssistantMessage({ message, onRetry }) {
  if (message.error) {
    return (
      <div className="flex gap-2.5">
        <BotAvatar className="mt-0.5" />
        <div className="max-w-[88%] rounded-2xl rounded-tl-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <p className="flex items-center gap-1.5 font-semibold">
            <AlertTriangle className="h-4 w-4" /> Couldn't get an answer
          </p>
          <p className="mt-1">{message.content}</p>
          {onRetry && (
            <button type="button" onClick={onRetry} className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-amber-900 underline-offset-2 hover:underline">
              <RotateCcw className="h-3.5 w-3.5" /> Try again
            </button>
          )}
        </div>
      </div>
    );
  }
  return (
    <div className="flex gap-2.5">
      <BotAvatar className="mt-0.5" />
      <div className="min-w-0 max-w-[88%] rounded-2xl rounded-tl-md border border-slate-200 bg-white px-4 py-3 shadow-sm">
        <p className="mb-2 flex items-center justify-between gap-3 text-[11px] font-semibold text-slate-400">
          <span className="text-brand-700">KharchAI</span>
          <span className="font-normal">{time(message.at)}</span>
        </p>
        <RichText text={message.content} />
      </div>
    </div>
  );
}

export default function AIChatInterface({ period, disabled = false, heightClass = 'h-[560px] max-h-[75vh]', compact = false, active = false }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const scrollRef = useRef(null);
  const inputRef = useRef(null);

  // Put the cursor in the question box whenever the chat becomes visible
  // (e.g. the floating assistant is opened or the Chat tab is selected).
  useEffect(() => {
    if (!active || disabled) return undefined;
    const t = setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 60);
    return () => clearTimeout(t);
  }, [active, disabled]);
  // Voice prompt: the final transcript is sent straight to the assistant.
  const voice = useSpeechRecognition({ onFinal: (text) => send(text) });

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, sending]);

  async function send(text, { replaceLastError = false } = {}) {
    const question = text.trim();
    if (!question || sending) return;
    const base = replaceLastError ? messages.slice(0, -2) : messages;
    const history = base
      .filter((m) => !m.error)
      .slice(-8)
      .map(({ role, content }) => ({ role, content }));
    setMessages([...base, { role: 'user', content: question, at: new Date() }]);
    setInput('');
    setSending(true);
    try {
      const { reply } = await aiService.chat({ ...period, message: question, history });
      setMessages((m) => [...m, { role: 'assistant', content: reply, at: new Date() }]);
    } catch (err) {
      setMessages((m) => [...m, { role: 'assistant', content: err.message || 'Something went wrong.', error: true, retry: question, at: new Date() }]);
    } finally {
      setSending(false);
      // Ready for the next question without clicking back into the box.
      setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 0);
    }
  }

  return (
    <div className={`flex flex-col ${heightClass}`}>
      <div ref={scrollRef} className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain bg-slate-50/60 p-4 sm:p-5" aria-live="polite">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <SpinningLogoMark className="h-12 w-12" />
            <p className="mt-3 text-sm font-semibold text-slate-900">Ask anything about your finances</p>
            <p className="mt-1 max-w-sm text-xs text-slate-500">Answers use only your own aggregated data. If something isn't in your records, KharchAI will say so.</p>
            <div className="mt-5 grid w-full max-w-xl gap-2 sm:grid-cols-2">
              {(compact ? SUGGESTED_QUESTIONS.slice(0, 4) : SUGGESTED_QUESTIONS).map((q) => (
                <button
                  key={q}
                  type="button"
                  disabled={disabled}
                  onClick={() => send(q)}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-left text-xs text-slate-600 shadow-sm transition hover:border-brand-200 hover:bg-brand-50 hover:text-brand-800 disabled:opacity-50"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((m, i) =>
            m.role === 'user' ? (
              <div key={i} className="flex justify-end">
                <div className="max-w-[85%] rounded-2xl rounded-tr-md bg-brand-800 px-4 py-2.5 text-sm text-white shadow-sm">{m.content}</div>
              </div>
            ) : (
              <AssistantMessage
                key={i}
                message={m}
                onRetry={m.error && i === messages.length - 1 && !sending ? () => send(m.retry, { replaceLastError: true }) : undefined}
              />
            ),
          )
        )}
        {sending && (
          <div className="flex gap-2.5">
            <BotAvatar />
            <div className="flex items-center gap-1.5 rounded-2xl rounded-tl-md border border-slate-200 bg-white px-4 py-3 shadow-sm" role="status" aria-label="KharchAI is thinking">
              {[0, 1, 2].map((d) => (
                <span key={d} className="h-2 w-2 animate-bounce rounded-full bg-brand-500" style={{ animationDelay: `${d * 0.15}s` }} />
              ))}
              <span className="ml-1.5 text-xs text-slate-500">Analysing your data…</span>
            </div>
          </div>
        )}
      </div>
      {(voice.listening || voice.error) && (
        <div className={`flex items-center gap-2 border-t px-4 py-2 text-xs ${voice.error ? 'border-amber-100 bg-amber-50 text-amber-800' : 'border-red-100 bg-red-50 text-red-700'}`} role="status">
          {voice.error ? (
            <>
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              <span className="flex-1">{voice.error}</span>
              <button type="button" onClick={voice.clearError} className="font-semibold hover:underline">
                Dismiss
              </button>
            </>
          ) : (
            <>
              <span className="relative flex h-2.5 w-2.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-75" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-red-500" />
              </span>
              <span className="flex-1">Listening… speak your question. It sends automatically when you stop.</span>
              <button type="button" onClick={voice.stop} className="font-semibold hover:underline">
                Stop
              </button>
            </>
          )}
        </div>
      )}
      <form
        className="flex shrink-0 items-center gap-2 border-t border-slate-100 bg-white px-3 pb-[max(env(safe-area-inset-bottom),0.75rem)] pt-3 sm:p-4"
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
      >
        {messages.length > 0 && (
          <button type="button" className="icon-btn" onClick={() => setMessages([])} aria-label="Clear conversation" disabled={sending}>
            <Trash2 className="h-4 w-4" />
          </button>
        )}
        <input
          ref={inputRef}
          className="input rounded-full"
          placeholder={disabled ? 'AI assistant unavailable' : voice.listening ? 'Listening…' : 'Ask about your spending, savings, budgets…'}
          value={voice.listening ? voice.interim : input}
          onChange={(e) => setInput(e.target.value)}
          maxLength={1000}
          disabled={disabled}
          readOnly={voice.listening}
          aria-label="Your question"
        />
        <button
          type="button"
          onClick={voice.listening ? voice.stop : voice.start}
          disabled={disabled || sending || !voice.supported}
          aria-pressed={voice.listening}
          aria-label={voice.listening ? 'Stop voice input' : 'Speak your question'}
          title={voice.supported ? (voice.listening ? 'Stop listening' : 'Speak your question') : "Voice input isn't supported in this browser (try Chrome or Edge)"}
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition disabled:cursor-not-allowed disabled:opacity-50 ${
            voice.listening ? 'animate-pulse border-red-200 bg-red-500 text-white' : 'border-slate-200 bg-white text-slate-600 hover:border-brand-200 hover:bg-brand-50 hover:text-brand-800'
          }`}
        >
          {voice.listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
        </button>
        <button type="submit" className="btn-primary h-10 w-10 shrink-0 rounded-full p-0" disabled={disabled || sending || voice.listening || !input.trim()} aria-label="Send">
          <SendHorizonal className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}
