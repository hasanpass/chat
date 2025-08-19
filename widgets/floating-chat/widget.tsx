'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DefaultChatTransport, type UIMessage } from 'ai';
import { useChat } from '@ai-sdk/react';

type WidgetMessage = UIMessage<unknown, { textDelta?: string }, {}>;

export interface FloatingChatWidgetProps {
  api?: string;
  modelId?: string;
  title?: string;
  storageKey?: string;
  className?: string;
}

export default function FloatingChatWidget({
  api = '/api/chat',
  modelId = 'chat-model-reasoning',
  title = 'Ask AI',
  storageKey = 'floating-chat-id',
  className,
}: FloatingChatWidgetProps) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [chatId, setChatId] = useState('');
  const [unreadCount, setUnreadCount] = useState(0);
  const [isNearBottom, setIsNearBottom] = useState(true);

  const listRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const existing =
      typeof window !== 'undefined' && localStorage.getItem(storageKey);
    if (existing) setChatId(existing);
    else {
      const id = crypto.randomUUID();
      setChatId(id);
      localStorage.setItem(storageKey, id);
    }
  }, [storageKey]);

  const transport = useMemo(
    () =>
      new DefaultChatTransport<WidgetMessage>({
        api,
        prepareSendMessagesRequest({ id, messages }) {
          return {
            body: {
              id,
              message: messages.at(-1),
              selectedChatModel: modelId,
              selectedVisibilityType: 'private',
            },
          };
        },
      }),
    [api, modelId],
  );

  const { messages, sendMessage, status, stop } = useChat<WidgetMessage>({
    id: chatId || 'pending',
    transport,
    generateId: () => crypto.randomUUID(),
    experimental_throttle: 100,
  });

  const onSubmit = () => {
    const text = input.trim();
    if (!text || status !== 'ready') return;
    sendMessage({ role: 'user', parts: [{ type: 'text', text }] });
    setInput('');
  };

  const copyToClipboard = useCallback(async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
  }, []);

  const scrollToBottom = useCallback((smooth: boolean) => {
    const el = listRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: smooth ? 'smooth' : 'auto' });
  }, []);

  const handleListScroll = useCallback(() => {
    const el = listRef.current;
    if (!el) return;
    const threshold = 56; // px from bottom considered "near"
    const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < threshold;
    setIsNearBottom(atBottom);
  }, []);

  // Focus input when opened
  useEffect(() => {
    if (open) {
      setUnreadCount(0);
      requestAnimationFrame(() => inputRef.current?.focus());
      requestAnimationFrame(() => scrollToBottom(false));
    }
  }, [open, scrollToBottom]);

  // Auto scroll on new messages + unread badge when closed
  useEffect(() => {
    const el = listRef.current;
    const latest = messages.at(-1);
    if (!el) return;

    const near = el.scrollHeight - el.scrollTop - el.clientHeight < 72;
    if (near) scrollToBottom(true);

    if (!open && latest && latest.role === 'assistant') {
      setUnreadCount((c) => Math.min(99, c + 1));
    }
  }, [messages, open, scrollToBottom]);

  // Auto-resize input textarea for a polished composer UX
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = '0px';
    const next = Math.min(el.scrollHeight, 180); // cap height
    el.style.height = `${Math.max(next, 44)}px`;
  }, [input, open]);

  return (
    <div className={className}>
      <button
        type="button"
        aria-label={open ? 'Close chat' : 'Open chat'}
        onClick={() => setOpen((v) => !v)}
        className="fixed bottom-4 right-4 z-50 flex items-center gap-2 rounded-full bg-primary text-primary-foreground shadow-lg px-4 py-3 hover:brightness-110 transition"
      >
        <span className="inline-flex h-5 w-5 items-center justify-center">
          {/* chat icon */}
          <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5">
            <path d="M4 5a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H9.83L5.62 19.78A1 1 0 0 1 4 18.94V5z"/>
          </svg>
        </span>
        <span className="text-sm font-medium">{open ? 'Close' : 'Chat'}</span>
        {unreadCount > 0 && !open && (
          <span className="ml-1 inline-flex min-w-5 items-center justify-center rounded-full bg-background/20 px-1.5 text-[10px]">
            {unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="fixed bottom-20 right-4 z-50 w-[380px] max-w-[92vw] rounded-xl border bg-background shadow-xl">
          <div className="flex items-center justify-between px-4 py-3 border-b">
            <div className="flex items-center gap-2">
              <span className="relative inline-flex h-2.5 w-2.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500/60"></span>
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500"></span>
              </span>
              <div className="font-medium">{title}</div>
              <div className="text-xs text-muted-foreground hidden sm:block">
                Typically replies in seconds
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const newId = crypto.randomUUID();
                  setChatId(newId);
                  localStorage.setItem(storageKey, newId);
                }}
                className="rounded-full border px-2.5 py-1 text-xs hover:bg-muted"
              >
                New chat
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-full p-1 hover:bg-muted"
                aria-label="Close"
                title="Close"
              >
                <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4">
                  <path d="M6.4 4.98 4.98 6.4 10.59 12l-5.6 5.6 1.41 1.41L12 13.41l5.6 5.6 1.41-1.41L13.41 12l5.6-5.6-1.41-1.41L12 10.59 6.4 4.98z"/>
                </svg>
              </button>
            </div>
          </div>

          <div className="h-[460px] flex flex-col">
            <div
              ref={listRef}
              onScroll={handleListScroll}
              className="flex-1 overflow-y-auto p-3 space-y-3"
            >
              {messages.length === 0 && (
                <div className="mt-10 space-y-3 text-center text-sm text-muted-foreground">
                  <div className="mx-auto h-12 w-12 rounded-full bg-muted flex items-center justify-center">
                    <svg viewBox="0 0 24 24" fill="currentColor" className="h-6 w-6 opacity-70">
                      <path d="M4 5a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H9.83L5.62 19.78A1 1 0 0 1 4 18.94V5z"/>
                    </svg>
                  </div>
                  <div className="font-medium text-foreground">Welcome</div>
                  <div>Ask anything to get started.</div>
                </div>
              )}

              {messages.map((m) => {
                const text = m.parts
                  .filter((p) => p.type === 'text')
                  .map((p) => (p as { type: 'text'; text: string }).text)
                  .join('\n')
                  .trim();

                const isUser = m.role === 'user';

                return (
                  <div key={m.id} className={`flex items-start gap-2 ${isUser ? 'justify-end' : ''}`}>
                    {!isUser && (
                      <div className="mt-1 h-7 w-7 shrink-0 rounded-full bg-muted flex items-center justify-center text-xs">AI</div>
                    )}
                    <div className={`group relative max-w-[80%] whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm ${
                      isUser
                        ? 'bg-primary text-primary-foreground rounded-br-sm'
                        : 'bg-muted text-foreground rounded-bl-sm'
                    }`}>
                      {text || (!isUser ? '…' : '')}
                      {!isUser && text && (
                        <button
                          type="button"
                          onClick={() => copyToClipboard(text)}
                          className="absolute -top-2 -right-2 hidden rounded-full border bg-background p-1 text-[10px] shadow-sm group-hover:inline-block"
                          title="Copy"
                          aria-label="Copy message"
                        >
                          <svg viewBox="0 0 24 24" fill="currentColor" className="h-3.5 w-3.5">
                            <path d="M16 1H4c-1.1 0-2 .9-2 2v12h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z"/>
                          </svg>
                        </button>
                      )}
                    </div>
                    {isUser && (
                      <div className="mt-1 h-7 w-7 shrink-0 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs">You</div>
                    )}
                  </div>
                );
              })}

              {status === 'submitted' && (
                <div className="flex items-start gap-2">
                  <div className="mt-1 h-7 w-7 shrink-0 rounded-full bg-muted flex items-center justify-center text-xs">AI</div>
                  <div className="rounded-2xl rounded-bl-sm bg-muted px-3 py-2 text-sm text-foreground">
                    <span className="inline-flex items-center gap-1">
                      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-foreground/60 [animation-delay:-0.2s]"></span>
                      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-foreground/60"></span>
                      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-foreground/60 [animation-delay:0.2s]"></span>
                    </span>
                  </div>
                </div>
              )}

              {!isNearBottom && (
                <div className="sticky bottom-2 flex justify-center">
                  <button
                    type="button"
                    onClick={() => scrollToBottom(true)}
                    className="rounded-full border bg-background/80 px-3 py-1 text-xs shadow-sm backdrop-blur hover:bg-background"
                  >
                    Jump to latest
                  </button>
                </div>
              )}
            </div>

            <form
              className="p-3 border-t"
              onSubmit={(e) => {
                e.preventDefault();
                onSubmit();
              }}
            >
              <div className="flex items-end gap-2 rounded-2xl border bg-background px-3 py-2 shadow-sm focus-within:ring-2 focus-within:ring-primary/30">
                <textarea
                  ref={inputRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      onSubmit();
                    }
                  }}
                  rows={1}
                  placeholder="Type a message…"
                  className="max-h-44 min-h-[44px] w-full resize-none bg-transparent px-1 pb-1 text-sm outline-none placeholder:text-muted-foreground/70"
                />
                {status === 'submitted' ? (
                  <button
                    type="button"
                    onClick={() => stop()}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-muted text-foreground shadow-sm hover:bg-muted/80"
                    aria-label="Stop generating"
                    title="Stop"
                  >
                    <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4">
                      <path d="M6 6h12v12H6z"/>
                    </svg>
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={!input.trim()}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-primary text-primary-foreground shadow hover:brightness-110 hover:shadow-md disabled:cursor-not-allowed disabled:opacity-50"
                    aria-label="Send message"
                    title="Send"
                  >
                    <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4">
                      <path d="M2 21l21-9L2 3v7l15 2-15 2v7z"/>
                    </svg>
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
