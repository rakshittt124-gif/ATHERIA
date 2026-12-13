import { useCallback, useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';

export type CallState = 'idle' | 'joining' | 'waiting' | 'connecting' | 'connected' | 'reconnecting' | 'ended' | 'error';

export interface ChatMessage {
  text: string;
  from: 'me' | 'client' | 'therapist';
  at: string;
}

/**
 * 1:1 WebRTC call using the "perfect negotiation" pattern over a Socket.IO signalling channel.
 * Media goes peer-to-peer; the server only relays SDP/ICE for authorised participants.
 */
export function useCall(bookingId: string, iceServers: RTCIceServer[]) {
  const [state, setState] = useState<CallState>('idle');
  const [error, setError] = useState('');
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [peer, setPeer] = useState<{ name?: string; cam: boolean; mic: boolean } | null>(null);
  const [chat, setChat] = useState<ChatMessage[]>([]);
  const [breath, setBreath] = useState<{ active: boolean; startedAt: number }>({ active: false, startedAt: Date.now() });

  const socketRef = useRef<Socket | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localRef = useRef<MediaStream | null>(null);
  const politeRef = useRef(false);
  const makingOffer = useRef(false);
  const ignoreOffer = useRef(false);

  const newPeerConnection = useCallback(() => {
    pcRef.current?.close();
    const pc = new RTCPeerConnection({ iceServers });
    pcRef.current = pc;
    const remote = new MediaStream();
    setRemoteStream(remote);
    localRef.current?.getTracks().forEach((t) => pc.addTrack(t, localRef.current!));

    pc.ontrack = ({ track }) => {
      remote.addTrack(track);
      setRemoteStream(new MediaStream(remote.getTracks()));
    };
    pc.onicecandidate = ({ candidate }) => candidate && socketRef.current?.emit('signal', { candidate });
    pc.onnegotiationneeded = async () => {
      try {
        makingOffer.current = true;
        await pc.setLocalDescription();
        socketRef.current?.emit('signal', { description: pc.localDescription });
      } catch (e) {
        console.error(e);
      } finally {
        makingOffer.current = false;
      }
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'connected') setState('connected');
      else if (pc.connectionState === 'disconnected') setState('reconnecting');
      else if (pc.connectionState === 'failed') {
        setState('reconnecting');
        pc.restartIce();
      }
    };
    return pc;
  }, [iceServers]);

  const join = useCallback(
    async (local: MediaStream) => {
      localRef.current = local;
      setState('joining');
      setError('');
      const socket = io({ path: '/ws', withCredentials: true, transports: ['websocket', 'polling'] });
      socketRef.current = socket;

      socket.on('connect_error', () => {
        setState('error');
        setError('Could not reach the session server. Check your connection.');
      });
      socket.on('connect', () => {
        socket.emit('join', { bookingId }, (r: { ok: boolean; reason?: string; polite?: boolean; peerPresent?: boolean }) => {
          if (!r.ok) {
            setState('error');
            setError(
              {
                room_full: 'This room already has two people in it.',
                too_early: 'The room is not open yet.',
                ended: 'This session has ended.',
                not_confirmed: 'This booking is not confirmed.'
              }[r.reason ?? ''] ?? 'You cannot join this room.'
            );
            socket.disconnect();
            return;
          }
          politeRef.current = !!r.polite;
          newPeerConnection();
          setState(r.peerPresent ? 'connecting' : 'waiting');
        });
      });

      socket.on('peer-joined', (p: { name: string }) => {
        setPeer({ name: p.name, cam: true, mic: true });
        setState('connecting');
        newPeerConnection(); // fresh negotiation now that someone is listening
      });
      socket.on('peer-left', () => {
        setPeer(null);
        setState('waiting');
        newPeerConnection();
      });
      socket.on('signal', async ({ description, candidate }: { description?: RTCSessionDescriptionInit; candidate?: RTCIceCandidateInit }) => {
        const pc = pcRef.current;
        if (!pc) return;
        try {
          if (description) {
            const collision = description.type === 'offer' && (makingOffer.current || pc.signalingState !== 'stable');
            ignoreOffer.current = !politeRef.current && collision;
            if (ignoreOffer.current) return;
            await pc.setRemoteDescription(description);
            if (description.type === 'offer') {
              await pc.setLocalDescription();
              socket.emit('signal', { description: pc.localDescription });
            }
          } else if (candidate) {
            try {
              await pc.addIceCandidate(candidate);
            } catch (e) {
              if (!ignoreOffer.current) throw e;
            }
          }
        } catch (e) {
          console.error('signalling error', e);
        }
      });
      socket.on('media-state', (m: { cam: boolean; mic: boolean }) => setPeer((p) => ({ ...(p ?? {}), ...m })));
      socket.on('chat', (m: ChatMessage) => setChat((c) => [...c, m]));
      socket.on('breath', (b: { active: boolean; startedAt: number }) => setBreath(b));
      socket.on('replaced', () => {
        setState('ended');
        setError('You joined from another tab or device.');
      });
      socket.on('session-closed', () => {
        setState('ended');
        setError('The session window has closed.');
      });
    },
    [bookingId, newPeerConnection]
  );

  const leave = useCallback(() => {
    socketRef.current?.disconnect();
    pcRef.current?.close();
    pcRef.current = null;
    setState('ended');
  }, []);

  useEffect(
    () => () => {
      socketRef.current?.disconnect();
      pcRef.current?.close();
    },
    []
  );

  /** Swap the outgoing video track (camera ↔ screen share) without renegotiating. */
  const replaceVideoTrack = useCallback(async (track: MediaStreamTrack | null) => {
    const sender = pcRef.current?.getSenders().find((s) => s.track?.kind === 'video' || (!s.track && track));
    if (sender) await sender.replaceTrack(track);
  }, []);

  return {
    state,
    error,
    remoteStream,
    peer,
    chat,
    breath,
    join,
    leave,
    replaceVideoTrack,
    sendMediaState: (m: { cam: boolean; mic: boolean }) => socketRef.current?.emit('media-state', m),
    sendChat: (text: string) => {
      socketRef.current?.emit('chat', { text });
      setChat((c) => [...c, { text, from: 'me', at: new Date().toISOString() }]);
    },
    sendBreath: (b: { active: boolean; startedAt: number }) => {
      setBreath(b);
      socketRef.current?.emit('breath', b);
    }
  };
}
