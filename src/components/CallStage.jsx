import React, { useEffect, useRef, useState } from 'react';

function Video({ stream, muted, className }) {
  const ref = useRef(null);
  useEffect(() => { if (ref.current && ref.current.srcObject !== stream) ref.current.srcObject = stream || null; }, [stream]);
  return <video ref={ref} autoPlay playsInline muted={muted} className={className} />;
}

function Audio({ stream }) {
  const ref = useRef(null);
  useEffect(() => { if (ref.current) ref.current.srcObject = stream || null; }, [stream]);
  return <audio ref={ref} autoPlay />;
}

export function useElapsed(since) {
  const [, tick] = useState(0);
  useEffect(() => { if (!since) return undefined; const i = setInterval(() => tick((x) => x + 1), 1000); return () => clearInterval(i); }, [since]);
  if (!since) return '';
  const s = Math.floor((Date.now() - since) / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

const Btn = ({ on, label, onClick, danger, children }) => (
  <button type="button" onClick={onClick} aria-label={label} title={label} aria-pressed={on}
    className={`h-11 min-w-[44px] px-3 rounded-full inline-flex items-center justify-center gap-2 text-sm ${danger ? 'bg-triage-emergency text-white' : on ? 'bg-white text-ink' : 'bg-white/15 text-white hover:bg-white/25'}`}>{children}</button>
);

/** The call itself: the other person large, yourself small, controls below. */
export default function CallStage({ call, otherName, otherInitials, status }) {
  const elapsed = useElapsed(call.startedAt);
  const video = call.mode === 'video';
  const inCall = ['connecting', 'live'].includes(call.state);
  return (
    <div className="relative bg-ink rounded-slip overflow-hidden aspect-[4/3] md:aspect-video text-white">
      {video && call.remote ? <Video stream={call.remote} className="absolute inset-0 h-full w-full object-cover" />
        : (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
            <div className={`h-24 w-24 rounded-full bg-white/10 flex items-center justify-center text-3xl font-light ${call.state === 'live' && !video ? 'ring-4 ring-[#9FB0FF]/40' : ''}`}>{otherInitials}</div>
            <div className="text-white/80">{otherName}</div>
            <div className="text-sm text-white/60">{status}</div>
          </div>
        )}
      {!video && call.remote && <Audio stream={call.remote} />}
      {video && call.local && <Video stream={call.local} muted className="absolute end-3 top-3 w-28 md:w-40 aspect-video object-cover rounded-slip border border-white/30 bg-black" />}
      {call.state === 'live' && <div className="absolute start-3 top-3 text-xs bg-black/40 rounded-full px-2.5 py-1 num" dir="ltr">● {elapsed}</div>}
      {inCall && (
        <div className="absolute inset-x-0 bottom-0 p-3 flex justify-center gap-2 bg-gradient-to-t from-black/50 to-transparent">
          <Btn on={call.muted} label={call.muted ? 'فتح الصوت' : 'كتم'} onClick={call.toggleMute}>{call.muted ? '🔇 فتح' : '🎙️ كتم'}</Btn>
          {video && <Btn on={call.cameraOff} label={call.cameraOff ? 'تشغيل الكاميرا' : 'إيقاف الكاميرا'} onClick={call.toggleCamera}>{call.cameraOff ? '📷 تشغيل' : '🚫 كاميرا'}</Btn>}
          <Btn danger label="إنهاء المكالمة" onClick={() => call.hangup()}>📴 إنهاء</Btn>
        </div>
      )}
    </div>
  );
}

/** Full-screen Wasla-style call overlay: ringing / calling / live / error. */
export function CallOverlay({ call, otherName, otherInitials, lang = 'ar', onClose }) {
  const ar = lang !== 'en';
  const status = {
    calling: ar ? 'بيتصل… في انتظار الرد' : 'Calling… waiting for answer',
    ringing: ar ? 'مكالمة واردة من العيادة' : 'Incoming call from the clinic',
    connecting: ar ? 'بيوصل…' : 'Connecting…',
    live: '', ended: ar ? 'انتهت المكالمة' : 'Call ended',
    error: ar ? 'المكالمة ما كملتش' : 'Call did not connect',
  }[call.state] || '';
  if (call.state === 'idle') return null;
  return (
    <div className="fixed inset-0 z-[80] bg-[#0a0f1a] text-white flex flex-col" dir={ar ? 'rtl' : 'ltr'} role="dialog" aria-label={status}>
      <div className="flex-1 relative min-h-0">
        <CallStage call={call} otherName={otherName} otherInitials={otherInitials} status={status} />
      </div>
      <div className="p-5 flex flex-col items-center gap-3">
        <p className="text-lg font-bold">{otherName}</p>
        <p className="text-sm text-white/70" aria-live="polite">{status}</p>
        {call.error && <p role="alert" className="text-sm text-amber-300 text-center max-w-sm">{call.error}</p>}
        <div className="flex gap-3">
          {call.state === 'ringing' && (<>
            <button type="button" onClick={call.accept} className="h-14 px-8 rounded-full bg-[#247a4a] font-bold text-lg">📞 {ar ? 'رد' : 'Answer'}</button>
            <button type="button" onClick={call.decline} className="h-14 px-8 rounded-full bg-[#c8102e] font-bold text-lg">📴 {ar ? 'رفض' : 'Decline'}</button>
          </>)}
          {call.state === 'calling' && (
            <button type="button" onClick={() => call.hangup()} className="h-14 px-8 rounded-full bg-[#c8102e] font-bold text-lg">📴 {ar ? 'إلغاء' : 'Cancel'}</button>
          )}
          {['ended', 'error'].includes(call.state) && (
            <button type="button" onClick={onClose} className="h-12 px-8 rounded-full bg-white text-ink font-bold">{ar ? 'رجوع للمحادثة' : 'Back to chat'}</button>
          )}
        </div>
        <p className="text-[11.5px] text-white/50 text-center max-w-sm">
          {ar ? 'المكالمة صوت وصورة مباشرة بين الجهازين ومش بتتسجل. ليست قناة طوارئ.'
              : 'Live audio/video between the two devices, not recorded. Not an emergency channel.'}
        </p>
      </div>
    </div>
  );
}
