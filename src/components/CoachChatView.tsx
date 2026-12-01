import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUp, MessageSquarePlus, Sparkles } from 'lucide-react';
import { useCadence } from '../context/CadenceContext';
import { useLanguage } from '../context/LanguageContext';
import { computePracticeStats } from '../lib/sound';

interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
}

type CoachModelId = 'gemini-4-hydrogen' | 'gemini-3.1-flash-lite';

/**
 * Safely renders light Markdown paragraphs, bullet lists, and inline bold text
 * using pure React elements (no raw HTML injection).
 */
function FormattedCoachMessage({ text }: { text: string }) {
  const lines = text.split('\n');

  const renderInline = (line: string, keyPrefix: string) => {
    const segments = line.split(/(\*\*[^*]+\*\*)/g);
    return segments.map((seg, idx) => {
      if (seg.startsWith('**') && seg.endsWith('**') && seg.length > 4) {
        return (
          <strong key={`${keyPrefix}-${idx}`} className="font-semibold text-[#1C1917]">
            {seg.slice(2, -2)}
          </strong>
        );
      }
      return <React.Fragment key={`${keyPrefix}-${idx}`}>{seg}</React.Fragment>;
    });
  };

  return (
    <div className="space-y-2 text-sm leading-relaxed text-[#2C2825]">
      {lines.map((rawLine, idx) => {
        const trimmed = rawLine.trim();
        if (!trimmed) {
          return <div key={idx} className="h-1" aria-hidden="true" />;
        }
        const bulletMatch = trimmed.match(/^[-*•]\s+(.*)$/);
        if (bulletMatch) {
          return (
            <div key={idx} className="flex items-start gap-2.5 pl-1">
              <span
                className="w-1.5 h-1.5 rounded-full bg-[#C2593E] mt-2 shrink-0"
                aria-hidden="true"
              />
              <p className="flex-1">{renderInline(bulletMatch[1], `b-${idx}`)}</p>
            </div>
          );
        }
        const numMatch = trimmed.match(/^(\d+\.)\s+(.*)$/);
        if (numMatch) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-0.5">
              <span className="font-mono text-xs font-semibold text-[#8A8277] mt-0.5 shrink-0 tabular-nums">
                {numMatch[1]}
              </span>
              <p className="flex-1">{renderInline(numMatch[2], `n-${idx}`)}</p>
            </div>
          );
        }
        return <p key={idx}>{renderInline(trimmed, `p-${idx}`)}</p>;
      })}
    </div>
  );
}

export function CoachChatView() {
  const { skills, sessions } = useCadence();
  const { language, t } = useLanguage();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [model, setModel] = useState<CoachModelId>('gemini-4-hydrogen');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const activeSkills = useMemo(() => skills.filter((s) => !s.archived), [skills]);
  const stats = useMemo(() => computePracticeStats(sessions), [sessions]);

  const skillSummary = useMemo(
    () =>
      activeSkills.map((s) => ({
        name: s.name,
        category: s.category,
        loggedHours: Math.round((s.loggedMinutes / 60) * 10) / 10,
        targetHours: Math.round(s.targetMinutes / 60),
        percent:
          s.targetMinutes > 0
            ? Math.min(100, Math.round((s.loggedMinutes / s.targetMinutes) * 100))
            : 0,
      })),
    [activeSkills],
  );

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const sendMessage = async (textToSend?: string) => {
    const content = (textToSend ?? input).trim();
    if (!content || sending) return;

    setError(null);
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: content,
    };

    const historyPayload = messages.map((m) => ({
      role: m.role,
      text: m.text,
    }));

    setMessages((prev) => [...prev, userMsg]);
    if (!textToSend) setInput('');
    setSending(true);

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: content,
          history: historyPayload,
          model,
          language,
          skills: skillSummary,
          weeklyHours: Math.round((stats.thisWeekMinutes / 60) * 10) / 10,
        }),
      });

      const data = (await response.json()) as { reply?: string; error?: string };

      if (!response.ok || !data.reply) {
        setError(data.error || t.coach.errorFallback);
        setSending(false);
        return;
      }

      const modelMsg: ChatMessage = {
        id: `m-${Date.now()}`,
        role: 'model',
        text: data.reply,
      };
      setMessages((prev) => [...prev, modelMsg]);
    } catch {
      setError(t.coach.errorFallback);
    } finally {
      setSending(false);
      textareaRef.current?.focus();
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendMessage();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void sendMessage();
    }
  };

  const handleResetChat = () => {
    setMessages([]);
    setError(null);
    setInput('');
  };

  return (
    <div className="flex flex-col h-[calc(100vh-8rem)] min-h-[540px] max-h-[820px]">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-5 shrink-0">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-[#1C1917] tracking-tight">
            {t.coach.title}
          </h1>
          <p className="text-sm text-[#57534E] mt-1">{t.coach.subtitle}</p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          <div
            className="inline-flex items-center p-0.5 bg-[#F3EFE7] border border-[#E6DFD3] rounded-lg"
            role="tablist"
            aria-label="Coach response speed"
          >
            <button
              type="button"
              role="tab"
              aria-selected={model === 'gemini-4-hydrogen'}
              onClick={() => setModel('gemini-4-hydrogen')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                model === 'gemini-4-hydrogen'
                  ? 'bg-white text-[#1C1917] shadow-xs'
                  : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              {t.coach.modeBalanced}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={model === 'gemini-3.1-flash-lite'}
              onClick={() => setModel('gemini-3.1-flash-lite')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                model === 'gemini-3.1-flash-lite'
                  ? 'bg-white text-[#1C1917] shadow-xs'
                  : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              {t.coach.modeFast}
            </button>
          </div>

          {messages.length > 0 && (
            <button
              type="button"
              onClick={handleResetChat}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#57534E] hover:text-[#1C1917] bg-white hover:bg-[#F3EFE7] border border-[#E6DFD3] rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <MessageSquarePlus className="w-3.5 h-3.5" />
              <span>{t.coach.clearChat}</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Chat Container */}
      <section className="flex-1 min-h-0 bg-white border border-[#E6DFD3] rounded-xl flex flex-col overflow-hidden">
        {/* Subtle context bar */}
        <div className="px-5 py-2.5 border-b border-[#F0EAE0] bg-[#FAF8F4] flex items-center justify-between gap-3 text-xs text-[#57534E] shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles className="w-3.5 h-3.5 text-[#C2593E] shrink-0" />
            <span className="truncate">{t.coach.contextLinked(activeSkills.length)}</span>
          </div>
          <span className="font-mono text-[11px] text-[#8A8277] shrink-0">
            {model === 'gemini-4-hydrogen' ? 'Gemini 4' : 'Flash Lite'}
          </span>
        </div>

        {/* Scrollable Message Thread */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-7 py-6 space-y-6">
          {messages.length === 0 ? (
            <div className="max-w-2xl mx-auto py-6 sm:py-10">
              <h2 className="font-serif text-2xl font-semibold text-[#1C1917] mb-2">
                {t.coach.welcomeTitle}
              </h2>
              <p className="text-sm text-[#57534E] leading-relaxed mb-7">
                {t.coach.welcomeDesc}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {t.coach.starterPrompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void sendMessage(prompt)}
                    className="text-left p-4 bg-[#FAF8F4] hover:bg-[#F3EFE7] border border-[#E6DFD3] hover:border-[#D6CCBC] rounded-lg transition-colors text-sm text-[#1C1917] leading-snug"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="max-w-3xl mx-auto space-y-6">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${
                    msg.role === 'user' ? 'items-end' : 'items-start'
                  }`}
                >
                  <span className="text-[11px] text-[#8A8277] mb-1.5 px-1">
                    {msg.role === 'user' ? t.coach.youLabel : t.coach.coachLabel}
                  </span>
                  {msg.role === 'user' ? (
                    <div className="max-w-[85%] bg-[#F3EFE7] border border-[#E6DFD3] text-[#1C1917] rounded-xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap">
                      {msg.text}
                    </div>
                  ) : (
                    <div className="max-w-[92%] bg-[#FAF8F4] border border-[#EBE5DA] rounded-xl px-5 py-4">
                      <FormattedCoachMessage text={msg.text} />
                    </div>
                  )}
                </div>
              ))}

              {sending && (
                <div className="flex flex-col items-start">
                  <span className="text-[11px] text-[#8A8277] mb-1.5 px-1">
                    {t.coach.coachLabel}
                  </span>
                  <div className="bg-[#FAF8F4] border border-[#EBE5DA] rounded-xl px-4 py-3 text-xs text-[#8A8277]">
                    {t.coach.thinking}
                  </div>
                </div>
              )}

              <div ref={bottomRef} />
            </div>
          )}
        </div>

        {/* Error banner */}
        {error && (
          <div
            role="alert"
            className="mx-5 mb-3 px-4 py-2.5 text-xs text-[#9E3E26] bg-[#F6E6E0] border border-[#E8C2B5] rounded-lg shrink-0"
          >
            {error}
          </div>
        )}

        {/* Composer */}
        <form
          onSubmit={handleSubmit}
          className="p-4 border-t border-[#E6DFD3] bg-[#FAF8F4] shrink-0"
        >
          <div className="max-w-3xl mx-auto flex items-end gap-2.5">
            <textarea
              ref={textareaRef}
              rows={1}
              maxLength={2000}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={t.coach.inputPlaceholder}
              aria-label={t.coach.inputPlaceholder}
              className="flex-1 px-4 py-2.5 text-sm bg-white border border-[#E6DFD3] focus:border-[#C2593E] rounded-lg outline-none resize-none max-h-32 leading-relaxed transition-colors"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              aria-label={t.coach.send}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm font-medium text-white bg-[#C2593E] hover:bg-[#A6472F] disabled:opacity-45 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <span>{t.coach.send}</span>
              <ArrowUp className="w-4 h-4" />
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
