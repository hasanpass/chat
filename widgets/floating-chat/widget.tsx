'use client';

import { useEffect, useMemo, useState } from 'react';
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

  return (
    <div className={className}>
      <button
        type="button"
        aria-label="Open chat"
        onClick={() => setOpen((v) => !v)}
        className="fixed bottom-4 right-4 z-50 rounded-full bg-primary text-primary-foreground shadow-lg px-4 py-3"
      >
        {open ? 'Close' : 'Chat'}
      </button>

      {open && (
        <div className="fixed bottom-20 right-4 z-50 w-[360px] max-w-[90vw] rounded-xl border bg-background shadow-xl">
          <div className="flex items-center justify-between px-4 py-3 border-b">
            <div className="font-medium">{title}</div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-sm opacity-70 hover:opacity-100"
            >
              ✕
            </button>
          </div>

          <div className="h-[420px] flex flex-col">
            <div className="flex-1 overflow-y-auto p-3 space-y-3">
              {messages.length === 0 && (
                <div className="text-center text-sm text-muted-foreground mt-8">
                  Say hello 👋
                </div>
              )}

              {messages.map((m) => {
                const text = m.parts
                  .filter((p) => p.type === 'text')
                  .map((p) => (p as { type: 'text'; text: string }).text)
                  .join('\n')
                  .trim();

                return (
                  <div
                    key={m.id}
                    className={`flex ${m.role === 'user' ? 'justify-end' : ''}`}
                  >
                    <div
                      className={`max-w-[80%] whitespace-pre-wrap rounded-xl px-3 py-2 text-sm ${
                        m.role === 'user'
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-muted text-foreground'
                      }`}
                    >
                      {text || (m.role === 'assistant' ? '…' : '')}
                    </div>
                  </div>
                );
              })}
            </div>

            <form
              className="p-3 border-t"
              onSubmit={(e) => {
                e.preventDefault();
                onSubmit();
              }}
            >
              <div className="relative">
                <textarea
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  rows={2}
                  placeholder="Type a message…"
                  className="w-full resize-none rounded-xl bg-muted p-3 pr-16 text-sm outline-none"
                />
                <div className="absolute bottom-2 right-2 flex gap-2">
                  {status === 'submitted' ? (
                    <button
                      type="button"
                      onClick={() => stop()}
                      className="rounded-full border px-3 py-1 text-xs"
                    >
                      Stop
                    </button>
                  ) : (
                    <button
                      type="submit"
                      disabled={!input.trim()}
                      className="rounded-full border px-3 py-1 text-xs"
                    >
                      Send
                    </button>
                  )}
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
