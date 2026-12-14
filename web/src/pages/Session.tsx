import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'motion/react';
import {
  CloudRain, Mic, MicOff, MessageSquare, MonitorUp, NotebookPen, PhoneOff, Send, Sparkles, Video, VideoOff, Volume2, VolumeX, Wind, X, CheckCircle2, Lock
} from 'lucide-react';
import { api, post, put } from '../lib/api';
import { useCall } from '../lib/useCall';
import { Ambient } from '../lib/ambient';
import { fmtDateTime, fmtTime } from '../lib/format';
import { BreathingOrb } from '../components/BreathingOrb';
import { Button, ButtonLink, CloverMark, Spinner, cx } from '../components/ui';
import { CrisisNote } from '../components/Layout';

interface SessionInfo {
  session: {
    bookingId: string;
    reference: string;
    status: string;
    startsAt: string;
    endsAt: string;
    opensAt: string;
    closesAt: string;
    role: 'client' | 'therapist';
    canJoin: boolean;
    blockedReason: string | null;
    counterpart: string;
    iceServers: RTCIceServer[];
  };
  notes: { body: string; updatedAt: string | null };
}

export default function Session() {
  const { bookingId = '' } = useParams();
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['session', bookingId],
    queryFn: () => api<SessionInfo>(`/sessions/${bookingId}`),
    refetchInterval: (q) => (q.state.data?.session.canJoin ? false : 20_000)
  });

  if (isLoading) return <Shell><Spinner className="size-6 text-cream/60" /></Shell>;
  if (error || !data)
    return (
      <Shell>
        <div className="text-center">
          <h1 className="text-2xl">Session not found</h1>
          <ButtonLink to="/dashboard" variant="amber" className="mt-6">Back to my space</ButtonLink>
        </div>
      </Shell>
    );
  if (!data.session.canJoin) return <NotOpen info={data.session} onRefresh={refetch} />;
  return <Room info={data} />;
}

function Shell({ children }: { children: React.ReactNode }) {
  return <div className="keep-dark min-h-dvh bg-[#161514] text-cream grid place-items-center p-6">{children}</div>;
}

function NotOpen({ info, onRefresh }: { info: SessionInfo['session']; onRefresh: () => void }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const ms = new Date(info.opensAt).getTime() - now;
  useEffect(() => {
    if (info.blockedReason === 'too_early' && ms <= 0) onRefresh();
  }, [ms, info.blockedReason, onRefresh]);
  const msg =
    info.blockedReason === 'too_early'
      ? 'Your room opens 10 minutes before the session.'
      : info.blockedReason === 'preview'
        ? 'Live video needs the full app: camera access and peer-to-peer connections are switched off in this preview.'
        : info.blockedReason === 'in_person'
        ? 'This is an in-person session, so there is no video room. The clinic address is on your booking.'
        : info.blockedReason === 'ended'
        ? 'This session has ended.'
        : 'This booking is not confirmed, so the room is closed.';
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  return (
    <Shell>
      <div className="text-center max-w-md">
        <motion.div animate={{ rotate: 360 }} transition={{ duration: 30, repeat: Infinity, ease: 'linear' }} className="mx-auto w-fit text-amber">
          <CloverMark className="size-16" />
        </motion.div>
        <h1 className="mt-8 text-3xl font-medium tracking-tight">Session with {info.counterpart}</h1>
        <p className="mt-2 text-cream/60">{fmtDateTime(info.startsAt)}</p>
        <p className="mt-6 text-cream/80">{msg}</p>
        {info.blockedReason === 'too_early' && ms > 0 && (
          <div className="mt-6 font-mono text-4xl tabular-nums">
            {h > 0 && `${h}:`}
            {String(m).padStart(2, '0')}:{String(s).padStart(2, '0')}
          </div>
        )}
        <ButtonLink to="/dashboard" variant="ghost" className="mt-10 !text-cream !border-white/20 hover:!bg-white/10">
          Back to my space
        </ButtonLink>
      </div>
    </Shell>
  );
}

const ambient = new Ambient();

function Room({ info }: { info: SessionInfo }) {
  const s = info.session;
  const navigate = useNavigate();
  const iceServers = useMemo(() => s.iceServers, [s.iceServers]);
  const call = useCall(s.bookingId, iceServers);
  const [local, setLocal] = useState<MediaStream | null>(null);
  const [mediaError, setMediaError] = useState('');
  const [cam, setCam] = useState(true);
  const [mic, setMic] = useState(true);
  const [sharing, setSharing] = useState(false);
  const [panel, setPanel] = useState<'notes' | 'chat' | 'breathe' | null>(null);
  const [sound, setSound] = useState<'off' | 'rain' | 'bowl'>('off');
  const [joined, setJoined] = useState(false);
  const localVideo = useRef<HTMLVideoElement>(null);
  const remoteVideo = useRef<HTMLVideoElement>(null);
  const screenTrack = useRef<MediaStreamTrack | null>(null);

  // Camera/mic preview for the lobby.
  useEffect(() => {
    let stream: MediaStream | null = null;
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 } }, audio: { echoCancellation: true, noiseSuppression: true } });
      } catch {
        try {
          stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          setCam(false);
          setMediaError('Camera unavailable — you can join with audio only.');
        } catch {
          setMediaError('We could not access your camera or microphone. Check browser permissions, then reload.');
          return;
        }
      }
      setLocal(stream);
    })();
    return () => {
      stream?.getTracks().forEach((t) => t.stop());
      ambient.stop();
    };
  }, []);

  useEffect(() => {
    if (localVideo.current && local) localVideo.current.srcObject = local;
  }, [local, joined, cam]);
  useEffect(() => {
    if (remoteVideo.current) remoteVideo.current.srcObject = call.remoteStream;
  }, [call.remoteStream]);

  const toggleCam = () => {
    const next = !cam;
    local?.getVideoTracks().forEach((t) => (t.enabled = next));
    setCam(next);
    call.sendMediaState({ cam: next, mic });
  };
  const toggleMic = () => {
    const next = !mic;
    local?.getAudioTracks().forEach((t) => (t.enabled = next));
    setMic(next);
    call.sendMediaState({ cam, mic: next });
  };
  const toggleShare = async () => {
    if (sharing) {
      screenTrack.current?.stop();
      await call.replaceVideoTrack(local?.getVideoTracks()[0] ?? null);
      setSharing(false);
      return;
    }
    try {
      const display = await navigator.mediaDevices.getDisplayMedia({ video: true });
      const track = display.getVideoTracks()[0];
      screenTrack.current = track;
      track.onended = () => {
        call.replaceVideoTrack(local?.getVideoTracks()[0] ?? null);
        setSharing(false);
      };
      await call.replaceVideoTrack(track);
      setSharing(true);
    } catch {
      /* user cancelled */
    }
  };
  const leave = () => {
    call.leave();
    local?.getTracks().forEach((t) => t.stop());
    ambient.stop();
    navigate('/dashboard');
  };

  const complete = useMutation({ mutationFn: () => post(`/bookings/${s.bookingId}/complete`) });

  if (!joined) {
    return (
      <div className="keep-dark min-h-dvh bg-[#161514] text-cream">
        <div className="max-w-5xl mx-auto px-5 py-10 sm:py-16 grid md:grid-cols-[1.4fr_1fr] gap-10 items-center min-h-dvh">
          <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="relative aspect-video rounded-[28px] overflow-hidden bg-black/60 ring-1 ring-white/10">
            {local && cam ? (
              <video ref={localVideo} autoPlay playsInline muted className="size-full object-cover -scale-x-100" />
            ) : (
              <div className="size-full grid place-items-center text-cream/40 text-sm">{mediaError || 'Camera off'}</div>
            )}
            <div className="absolute bottom-4 inset-x-0 flex justify-center gap-3">
              <RoundBtn on={mic} onClick={toggleMic} label={mic ? 'Mute' : 'Unmute'}>{mic ? <Mic /> : <MicOff />}</RoundBtn>
              <RoundBtn on={cam} onClick={toggleCam} label={cam ? 'Turn camera off' : 'Turn camera on'} disabled={!local?.getVideoTracks().length}>{cam ? <Video /> : <VideoOff />}</RoundBtn>
            </div>
          </motion.div>
          <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.1 }}>
            <div className="text-amber"><CloverMark className="size-8" /></div>
            <h1 className="mt-6 text-3xl font-medium tracking-tight">Ready to join?</h1>
            <p className="mt-2 text-cream/60">Session with {s.counterpart} · {fmtTime(s.startsAt)}–{fmtTime(s.endsAt)}</p>
            <ul className="mt-6 space-y-2 text-sm text-cream/70">
              <li className="flex gap-2"><Lock className="size-4 text-amber shrink-0 mt-0.5" /> Encrypted peer-to-peer. Not recorded.</li>
              <li className="flex gap-2"><Sparkles className="size-4 text-amber shrink-0 mt-0.5" /> Find a quiet, private spot and use headphones if you can.</li>
            </ul>
            {mediaError && <p className="mt-4 text-sm text-amber">{mediaError}</p>}
            <Button
              variant="amber"
              size="lg"
              className="mt-8 w-full"
              disabled={!local}
              onClick={() => {
                setJoined(true);
                call.join(local!);
                setTimeout(() => call.sendMediaState({ cam, mic }), 500);
              }}
            >
              Join session
            </Button>
            <Link to="/dashboard" className="mt-4 block text-center text-sm text-cream/50 hover:text-cream">Not now</Link>
          </motion.div>
        </div>
      </div>
    );
  }

  const remoteHasVideo = call.state === 'connected' && call.peer?.cam !== false && call.remoteStream?.getVideoTracks().length;

  return (
    <div className="keep-dark h-dvh bg-[#161514] text-cream flex flex-col overflow-hidden">
      <header className="flex items-center justify-between px-4 sm:px-6 h-16 shrink-0">
        <div className="flex items-center gap-3">
          <CloverMark className="size-6 text-amber" />
          <div>
            <div className="text-sm font-semibold">{s.counterpart}</div>
            <div className="text-[11px] text-cream/50"><ElapsedClock startsAt={s.startsAt} endsAt={s.endsAt} /></div>
          </div>
        </div>
        <StatusChip state={call.state} />
      </header>

      <div className="flex-1 flex min-h-0 gap-3 px-3 sm:px-6 pb-3">
        <div className="relative flex-1 rounded-[28px] overflow-hidden bg-black/50 ring-1 ring-white/10">
          <video ref={remoteVideo} autoPlay playsInline className={cx('size-full object-cover transition-opacity duration-700', remoteHasVideo ? 'opacity-100' : 'opacity-0')} />
          <AnimatePresence>
            {!remoteHasVideo && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 grid place-items-center text-center p-6">
                <div>
                  <div className="relative mx-auto size-28 grid place-items-center">
                    <motion.span className="absolute inset-0 rounded-full bg-amber/20" animate={{ scale: [1, 1.4], opacity: [0.6, 0] }} transition={{ duration: 2.4, repeat: Infinity }} />
                    <span className="relative size-24 rounded-full bg-amber/90 grid place-items-center text-3xl font-semibold text-white">
                      {s.counterpart.replace(/^dr\.?\s+/i, '').slice(0, 1)}
                    </span>
                  </div>
                  <p className="mt-6 text-cream/80">
                    {call.state === 'waiting' && `Waiting for ${s.counterpart} to join…`}
                    {call.state === 'connecting' && 'Connecting securely…'}
                    {call.state === 'joining' && 'Entering the room…'}
                    {call.state === 'reconnecting' && 'Connection dropped — reconnecting…'}
                    {call.state === 'connected' && `${s.counterpart}'s camera is off`}
                    {(call.state === 'error' || call.state === 'ended') && (call.error || 'You left the session.')}
                  </p>
                  {call.state === 'waiting' && <p className="mt-2 text-xs text-cream/40">Try the breathing guide while you wait.</p>}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
          {call.peer && call.peer.mic === false && call.state === 'connected' && (
            <div className="absolute top-4 left-4 flex items-center gap-1.5 rounded-full bg-black/50 px-3 py-1.5 text-xs"><MicOff className="size-3.5" /> Muted</div>
          )}
          <motion.div drag dragMomentum={false} className="absolute bottom-4 right-4 w-32 sm:w-52 aspect-video rounded-2xl overflow-hidden ring-2 ring-white/15 bg-black shadow-2xl cursor-grab active:cursor-grabbing">
            {cam ? <video ref={localVideo} autoPlay playsInline muted className="size-full object-cover -scale-x-100" /> : <div className="size-full grid place-items-center text-[11px] text-cream/50">Camera off</div>}
          </motion.div>
          <AnimatePresence>
            {call.breath.active && panel !== 'breathe' && (
              <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 20 }} className="absolute top-4 right-4 scale-50 origin-top-right">
                <BreathingOrb active startedAt={call.breath.startedAt} size="md" tone="dark" />
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <AnimatePresence>
          {panel && (
            <motion.aside
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: 360, opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 260, damping: 30 }}
              className="hidden md:block shrink-0 overflow-hidden"
            >
              <div className="w-[360px] h-full rounded-[28px] bg-white/[.06] ring-1 ring-white/10 flex flex-col">
                <div className="flex items-center justify-between px-5 h-14 border-b border-white/10">
                  <span className="text-sm font-semibold capitalize">{panel === 'notes' ? 'My private notes' : panel === 'chat' ? 'Chat' : 'Breathe together'}</span>
                  <button onClick={() => setPanel(null)} className="size-8 grid place-items-center rounded-full hover:bg-white/10" aria-label="Close panel"><X className="size-4" /></button>
                </div>
                {panel === 'notes' && <NotesPanel bookingId={s.bookingId} initial={info.notes.body} />}
                {panel === 'chat' && <ChatPanel messages={call.chat} onSend={call.sendChat} role={s.role} />}
                {panel === 'breathe' && (
                  <div className="flex-1 flex flex-col items-center justify-center gap-6 p-6">
                    <BreathingOrb active={call.breath.active} startedAt={call.breath.startedAt} size="md" tone="dark" />
                    <Button variant={call.breath.active ? 'ghost' : 'amber'} className={call.breath.active ? '!text-cream !border-white/20' : ''} onClick={() => call.sendBreath({ active: !call.breath.active, startedAt: Date.now() })}>
                      {call.breath.active ? 'Stop' : 'Start for both of us'}
                    </Button>
                    <p className="text-xs text-cream/50 text-center">Starts the same guided rhythm on {s.counterpart}'s screen too.</p>
                  </div>
                )}
              </div>
            </motion.aside>
          )}
        </AnimatePresence>
      </div>

      <footer className="shrink-0 pb-5 px-3">
        <motion.div initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="mx-auto w-fit flex items-center gap-2 sm:gap-3 rounded-full bg-white/[.06] ring-1 ring-white/10 p-2 backdrop-blur-xl">
          <RoundBtn on={mic} onClick={toggleMic} label={mic ? 'Mute' : 'Unmute'}>{mic ? <Mic /> : <MicOff />}</RoundBtn>
          <RoundBtn on={cam} onClick={toggleCam} label={cam ? 'Turn camera off' : 'Turn camera on'} disabled={!local?.getVideoTracks().length}>{cam ? <Video /> : <VideoOff />}</RoundBtn>
          <RoundBtn on={!sharing} onClick={toggleShare} label={sharing ? 'Stop sharing' : 'Share screen'} className="hidden sm:grid" disabled={!local?.getVideoTracks().length}><MonitorUp /></RoundBtn>
          <span className="w-px h-8 bg-white/10 mx-1" />
          <RoundBtn on={panel !== 'breathe'} onClick={() => setPanel(panel === 'breathe' ? null : 'breathe')} label="Breathing guide"><Wind /></RoundBtn>
          <RoundBtn on={panel !== 'notes'} onClick={() => setPanel(panel === 'notes' ? null : 'notes')} label="Private notes"><NotebookPen /></RoundBtn>
          <RoundBtn on={panel !== 'chat'} onClick={() => setPanel(panel === 'chat' ? null : 'chat')} label="Chat" badge={call.chat.filter((c) => c.from !== 'me').length > 0 && panel !== 'chat'}><MessageSquare /></RoundBtn>
          <RoundBtn
            on={sound === 'off'}
            onClick={() => {
              const next = sound === 'off' ? 'rain' : sound === 'rain' ? 'bowl' : 'off';
              setSound(next);
              ambient.play(next);
            }}
            label={`Ambient sound: ${sound}`}
          >
            {sound === 'off' ? <VolumeX /> : sound === 'rain' ? <CloudRain /> : <Volume2 />}
          </RoundBtn>
          {s.role === 'therapist' && new Date(s.startsAt) < new Date() && s.status === 'confirmed' && (
            <RoundBtn on onClick={() => complete.mutate()} label={complete.isSuccess ? 'Marked complete' : 'Mark session complete'} disabled={complete.isPending || complete.isSuccess}>
              <CheckCircle2 className={complete.isSuccess ? 'text-emerald-400' : ''} />
            </RoundBtn>
          )}
          <button onClick={leave} className="h-12 px-5 rounded-full bg-red-600 hover:bg-red-700 flex items-center gap-2 text-sm font-semibold transition-colors cursor-pointer">
            <PhoneOff className="size-4" /> <span className="hidden sm:inline">Leave</span>
          </button>
        </motion.div>
      </footer>

      {/* Mobile panel as bottom sheet */}
      <AnimatePresence>
        {panel && (
          <motion.div initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ type: 'spring', stiffness: 300, damping: 32 }} className="md:hidden fixed inset-x-0 bottom-0 h-[65dvh] rounded-t-[28px] bg-[#23211F] ring-1 ring-white/10 flex flex-col z-50">
            <div className="flex items-center justify-between px-5 h-14 border-b border-white/10">
              <span className="text-sm font-semibold">{panel === 'notes' ? 'My private notes' : panel === 'chat' ? 'Chat' : 'Breathe together'}</span>
              <button onClick={() => setPanel(null)} className="size-8 grid place-items-center rounded-full hover:bg-white/10" aria-label="Close"><X className="size-4" /></button>
            </div>
            {panel === 'notes' && <NotesPanel bookingId={s.bookingId} initial={info.notes.body} />}
            {panel === 'chat' && <ChatPanel messages={call.chat} onSend={call.sendChat} role={s.role} />}
            {panel === 'breathe' && (
              <div className="flex-1 flex flex-col items-center justify-center gap-6 p-6">
                <BreathingOrb active={call.breath.active} startedAt={call.breath.startedAt} size="md" tone="dark" />
                <Button variant="amber" onClick={() => call.sendBreath({ active: !call.breath.active, startedAt: Date.now() })}>{call.breath.active ? 'Stop' : 'Start for both of us'}</Button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function RoundBtn({ on, onClick, label, children, disabled, badge, className }: { on: boolean; onClick: () => void; label: string; children: React.ReactNode; disabled?: boolean; badge?: boolean; className?: string }) {
  return (
    <motion.button
      whileTap={{ scale: 0.9 }}
      onClick={onClick}
      disabled={disabled}
      title={label}
      aria-label={label}
      aria-pressed={!on}
      className={cx(
        'relative size-12 grid place-items-center rounded-full transition-colors disabled:opacity-30 cursor-pointer [&_svg]:size-5',
        on ? 'bg-white/10 hover:bg-white/20 text-cream' : 'bg-cream text-ink',
        className
      )}
    >
      {children}
      {badge && <span className="absolute top-2 right-2 size-2 rounded-full bg-amber" />}
    </motion.button>
  );
}

function StatusChip({ state }: { state: string }) {
  const map: Record<string, [string, string]> = {
    connected: ['bg-emerald-400', 'Connected · encrypted'],
    waiting: ['bg-amber', 'Waiting'],
    connecting: ['bg-amber', 'Connecting'],
    joining: ['bg-amber', 'Joining'],
    reconnecting: ['bg-red-400', 'Reconnecting'],
    error: ['bg-red-500', 'Disconnected'],
    ended: ['bg-white/40', 'Ended'],
    idle: ['bg-white/40', '']
  };
  const [dot, label] = map[state] ?? map.idle;
  return (
    <div className="flex items-center gap-2 rounded-full bg-white/[.06] px-3 py-1.5 text-xs">
      <span className={cx('size-2 rounded-full', dot, state !== 'connected' && 'animate-pulse')} /> {label}
    </div>
  );
}

function ElapsedClock({ startsAt, endsAt }: { startsAt: string; endsAt: string }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const start = new Date(startsAt).getTime();
  const end = new Date(endsAt).getTime();
  if (now < start) return <>Starts at {fmtTime(startsAt)}</>;
  const left = Math.max(0, end - now);
  const mm = Math.floor(left / 60000);
  return <>{left > 0 ? `${mm} min remaining` : 'Scheduled time is up'}</>;
}

function NotesPanel({ bookingId, initial }: { bookingId: string; initial: string }) {
  const [body, setBody] = useState(initial);
  const [status, setStatus] = useState<'saved' | 'saving' | 'idle' | 'error'>('idle');
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    setStatus('saving');
    const t = setTimeout(() => {
      put(`/sessions/${bookingId}/notes`, { body })
        .then(() => setStatus('saved'))
        .catch(() => setStatus('error'));
    }, 700);
    return () => clearTimeout(t);
  }, [body, bookingId]);
  return (
    <div className="flex-1 flex flex-col p-4 gap-3 min-h-0">
      <textarea value={body} onChange={(e) => setBody(e.target.value)} placeholder="Thoughts, things to remember, what you want to try this week…" className="flex-1 resize-none rounded-2xl bg-black/30 p-4 text-sm outline-none ring-1 ring-white/10 focus:ring-amber/60 placeholder:text-cream/30" />
      <div className="flex items-center justify-between text-[11px] text-cream/50">
        <span className="flex items-center gap-1"><Lock className="size-3" /> Only you can see these</span>
        <span>{{ saving: 'Saving…', saved: 'Saved', error: 'Could not save', idle: '' }[status]}</span>
      </div>
    </div>
  );
}

function ChatPanel({ messages, onSend, role }: { messages: { text: string; from: string; at: string }[]; onSend: (t: string) => void; role: string }) {
  const [text, setText] = useState('');
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);
  return (
    <div className="flex-1 flex flex-col min-h-0">
      <div className="flex-1 overflow-y-auto p-4 space-y-2">
        {messages.length === 0 && <p className="text-xs text-cream/40 text-center mt-8">Messages aren't stored — they disappear when you leave.</p>}
        {messages.map((m, i) => {
          const mine = m.from === 'me' || m.from === role;
          return (
            <motion.div key={i} initial={{ opacity: 0, y: 8, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} className={cx('max-w-[85%] rounded-2xl px-3.5 py-2 text-sm', mine ? 'ml-auto bg-amber text-white rounded-br-md' : 'bg-white/10 rounded-bl-md')}>
              {m.text}
            </motion.div>
          );
        })}
        <div ref={end} />
      </div>
      <form
        className="p-3 flex gap-2 border-t border-white/10"
        onSubmit={(e) => {
          e.preventDefault();
          if (!text.trim()) return;
          onSend(text.trim());
          setText('');
        }}
      >
        <input value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} placeholder="Type a message" className="flex-1 rounded-full bg-black/30 px-4 py-2.5 text-sm outline-none ring-1 ring-white/10 focus:ring-amber/60" />
        <button className="size-10 grid place-items-center rounded-full bg-amber cursor-pointer" aria-label="Send"><Send className="size-4" /></button>
      </form>
      <div className="px-4 pb-3"><CrisisNoteDark /></div>
    </div>
  );
}

function CrisisNoteDark() {
  return <div className="[&>div]:bg-white/5 [&>div]:border-white/10 [&_*]:!text-cream/60 [&_strong]:!text-cream/80"><CrisisNote /></div>;
}
