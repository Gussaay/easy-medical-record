import React, { useEffect, useRef, useState } from 'react';

/** Text chat. `actions` adds buttons under the other side's messages. */
export default function ChatPanel({ messages, me, onSend, actions, placeholder = 'Write a message', height = 'h-72', dir }) {
  const [text, setText] = useState('');
  const end = useRef(null);
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }); }, [messages.length]);
  return (
    <div className="flex flex-col border border-rule bg-paper-sheet rounded-slip" dir={dir}>
      <ol className={`${height} overflow-y-auto p-3 space-y-2`} aria-live="polite">
        {!messages.length && <li className="text-sm text-ink-faint">No messages yet.</li>}
        {messages.map((m) => {
          const mine = m.by === me;
          return (
            <li key={m.id} className={`max-w-[85%] ${mine ? 'ms-auto text-end' : ''}`}>
              <div className={`inline-block rounded-slip px-3 py-2 text-sm text-start whitespace-pre-wrap ${mine ? 'bg-pen text-white' : 'bg-paper border border-rule'}`}>{m.text}</div>
              <div className="text-[11px] text-ink-faint mt-0.5 num">{m.name} · {new Date(m.at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</div>
              {!mine && actions && <div className="flex flex-wrap gap-3 mt-0.5">{actions(m)}</div>}
            </li>
          );
        })}
        <li ref={end} />
      </ol>
      <form className="flex gap-2 border-t border-rule p-2" onSubmit={(e) => { e.preventDefault(); if (text.trim()) { onSend(text.trim()); setText(''); } }}>
        <input className="field h-11 text-base" value={text} onChange={(e) => setText(e.target.value)} placeholder={placeholder} aria-label={placeholder} />
        <button className="btn-pen h-11">Send</button>
      </form>
    </div>
  );
}
