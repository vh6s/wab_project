import { useState, useEffect, useRef, useCallback } from 'react'
import { io, type Socket } from 'socket.io-client'
import { api } from '../lib/api'
import {
  VideoIcon,
  VideoOffIcon,
  MicIcon,
  MicOffIcon,
  ScreenShareIcon,
  PhoneOffIcon,
  MaximizeIcon,
  MinimizeIcon,
} from './icons'

interface VideoCallParticipant {
  socketId: string
  userId: string
  username: string
  avatarUrl: string | null
  isAudioMuted: boolean
  isVideoMuted: boolean
  isScreenSharing: boolean
  stream?: MediaStream
}

interface SessionVideoCallProps {
  sessionId: string
  isParticipant: boolean
  placement?: 'sidebar' | 'center'
  onTogglePlacement?: () => void
  onRequestCenterStage?: () => void
  onHide?: () => void
}

const DEFAULT_ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
  { urls: 'stun:stun3.l.google.com:19302' },
  { urls: 'stun:stun4.l.google.com:19302' },
]

export function SessionVideoCall({
  sessionId,
  isParticipant,
  placement = 'sidebar',
  onTogglePlacement,
  onRequestCenterStage,
  onHide,
}: SessionVideoCallProps) {
  const [isInCall, setIsInCall] = useState(false)
  const [isAudioMuted, setIsAudioMuted] = useState(false)
  const [isVideoMuted, setIsVideoMuted] = useState(false)
  const [isScreenSharing, setIsScreenSharing] = useState(false)
  const [callError, setCallError] = useState<string | null>(null)
  const [remoteParticipants, setRemoteParticipants] = useState<Map<string, VideoCallParticipant>>(new Map())
  const [spotlightId, setSpotlightId] = useState<string | null>(null)
  const [isFullscreen, setIsFullscreen] = useState(false)

  const containerRef = useRef<HTMLDivElement | null>(null)
  const socketRef = useRef<Socket | null>(null)
  const localStreamRef = useRef<MediaStream | null>(null)
  const screenStreamRef = useRef<MediaStream | null>(null)
  const localVideoRef = useRef<HTMLVideoElement | null>(null)
  const peerConnections = useRef<Map<string, RTCPeerConnection>>(new Map())

  // Keep local video element synced with active local media stream
  useEffect(() => {
    const activeStream = isScreenSharing && screenStreamRef.current ? screenStreamRef.current : localStreamRef.current
    if (localVideoRef.current && activeStream) {
      if (localVideoRef.current.srcObject !== activeStream) {
        localVideoRef.current.srcObject = activeStream
        localVideoRef.current.play().catch(() => {})
      }
    }
  }, [isInCall, isScreenSharing, spotlightId])

  // Track native fullscreen changes
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement)
    }
    document.addEventListener('fullscreenchange', handleFullscreenChange)
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange)
    }
  }, [])

  // Toggle Fullscreen on call container
  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      if (containerRef.current?.requestFullscreen) {
        containerRef.current.requestFullscreen().catch((err) => {
          console.warn('Fullscreen request failed', err)
        })
      }
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen().catch((err) => {
          console.warn('Exit fullscreen failed', err)
        })
      }
    }
  }

  // Clean up media tracks & peer connections
  const cleanupMedia = useCallback(() => {
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => track.stop())
      localStreamRef.current = null
    }
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((track) => track.stop())
      screenStreamRef.current = null
    }
    peerConnections.current.forEach((pc) => pc.close())
    peerConnections.current.clear()
    setRemoteParticipants(new Map())
    setIsInCall(false)
    setIsScreenSharing(false)
    setSpotlightId(null)
  }, [])

  // Attach local tracks (always audio from microphone + active video track)
  const attachLocalTracks = useCallback((pc: RTCPeerConnection) => {
    // 1. Always attach audio track from microphone
    if (localStreamRef.current) {
      const audioTrack = localStreamRef.current.getAudioTracks()[0]
      if (audioTrack) {
        pc.addTrack(audioTrack, localStreamRef.current)
      }
    }

    // 2. Attach video track (either screen share or camera)
    if (isScreenSharing && screenStreamRef.current) {
      const screenTrack = screenStreamRef.current.getVideoTracks()[0]
      if (screenTrack) {
        pc.addTrack(screenTrack, screenStreamRef.current)
      }
    } else if (localStreamRef.current) {
      const videoTrack = localStreamRef.current.getVideoTracks()[0]
      if (videoTrack) {
        pc.addTrack(videoTrack, localStreamRef.current)
      }
    }
  }, [isScreenSharing])

  // Create a WebRTC PeerConnection for a remote peer
  const createPeerConnection = useCallback((targetSocketId: string, peerInfo?: Partial<VideoCallParticipant>) => {
    if (peerConnections.current.has(targetSocketId)) {
      return peerConnections.current.get(targetSocketId)!
    }

    const pc = new RTCPeerConnection({ iceServers: DEFAULT_ICE_SERVERS })
    peerConnections.current.set(targetSocketId, pc)

    // Add local tracks to the connection
    attachLocalTracks(pc)

    // ICE candidate exchange
    pc.onicecandidate = (event) => {
      if (event.candidate && socketRef.current) {
        socketRef.current.emit('webrtc:iceCandidate', {
          targetSocketId,
          candidate: event.candidate,
        })
      }
    }

    // Receiving remote audio and video tracks
    pc.ontrack = (event) => {
      const [remoteStream] = event.streams
      if (remoteStream) {
        setRemoteParticipants((prev) => {
          const updated = new Map(prev)
          const existing = updated.get(targetSocketId) || {
            socketId: targetSocketId,
            userId: peerInfo?.userId || '',
            username: peerInfo?.username || 'Spoluhráč',
            avatarUrl: peerInfo?.avatarUrl || null,
            isAudioMuted: false,
            isVideoMuted: false,
            isScreenSharing: false,
          }
          const cloned = { ...existing, stream: remoteStream }
          updated.set(targetSocketId, cloned)
          return updated
        })
      }
    }

    return pc
  }, [attachLocalTracks])

  // Start Call
  const handleStartCall = async () => {
    setCallError(null)

    try {
      // High-quality audio constraints with echo cancellation & noise suppression
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      })

      localStreamRef.current = stream
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream
      }

      // Connect to Socket.io signaling with dynamic token provider for reconnects
      const socket = io('http://localhost:4000', {
        auth: (cb) => cb({ token: api.getToken() }),
        transports: ['websocket', 'polling'],
      })
      socketRef.current = socket

      socket.on('connect', () => {
        socket.emit(
          'webrtc:joinCall',
          {
            sessionId,
            isAudioMuted: false,
            isVideoMuted: false,
            isScreenSharing: false,
          },
          async (res: { status: string; existingParticipants?: VideoCallParticipant[] }) => {
            if (res.status === 'ok' && res.existingParticipants) {
              for (const p of res.existingParticipants) {
                const pc = createPeerConnection(p.socketId, p)
                const offer = await pc.createOffer({
                  offerToReceiveAudio: true,
                  offerToReceiveVideo: true,
                })
                await pc.setLocalDescription(offer)
                socket.emit('webrtc:offer', {
                  targetSocketId: p.socketId,
                  sdp: offer,
                })
              }
            }
          }
        )
      })

      // When another player joins
      socket.on('webrtc:userJoinedCall', (p: VideoCallParticipant) => {
        setRemoteParticipants((prev) => {
          const next = new Map(prev)
          next.set(p.socketId, p)
          return next
        })
      })

      // Offer received
      socket.on('webrtc:offer', async ({ fromSocketId, sdp }: { fromSocketId: string; sdp: RTCSessionDescriptionInit }) => {
        const pc = createPeerConnection(fromSocketId)
        await pc.setRemoteDescription(new RTCSessionDescription(sdp))
        const answer = await pc.createAnswer()
        await pc.setLocalDescription(answer)
        socket.emit('webrtc:answer', {
          targetSocketId: fromSocketId,
          sdp: answer,
        })
      })

      // Answer received
      socket.on('webrtc:answer', async ({ fromSocketId, sdp }: { fromSocketId: string; sdp: RTCSessionDescriptionInit }) => {
        const pc = peerConnections.current.get(fromSocketId)
        if (pc) {
          await pc.setRemoteDescription(new RTCSessionDescription(sdp))
        }
      })

      // ICE Candidate received
      socket.on('webrtc:iceCandidate', async ({ fromSocketId, candidate }: { fromSocketId: string; candidate: RTCIceCandidateInit }) => {
        const pc = peerConnections.current.get(fromSocketId)
        if (pc) {
          try {
            await pc.addIceCandidate(new RTCIceCandidate(candidate))
          } catch (e) {
            console.error('Error adding received ice candidate', e)
          }
        }
      })

      // Peer left
      socket.on('webrtc:userLeftCall', ({ socketId }: { socketId: string }) => {
        const pc = peerConnections.current.get(socketId)
        if (pc) {
          pc.close()
          peerConnections.current.delete(socketId)
        }
        setRemoteParticipants((prev) => {
          const next = new Map(prev)
          next.delete(socketId)
          return next
        })
        if (spotlightId === socketId) {
          setSpotlightId(null)
        }
      })

      // Media state changed
      socket.on('webrtc:mediaStateChanged', (data: { socketId: string; isAudioMuted: boolean; isVideoMuted: boolean; isScreenSharing: boolean }) => {
        setRemoteParticipants((prev) => {
          const next = new Map(prev)
          const p = next.get(data.socketId)
          if (p) {
            p.isAudioMuted = data.isAudioMuted
            p.isVideoMuted = data.isVideoMuted
            p.isScreenSharing = data.isScreenSharing
            next.set(data.socketId, { ...p })

            // Auto-spotlight screen sharer if not spotlighted
            if (data.isScreenSharing && !spotlightId) {
              setSpotlightId(data.socketId)
            }
          }
          return next
        })
      })

      setIsInCall(true)
    } catch (err: unknown) {
      console.error('Failed to start video call', err)
      setCallError('Nepodařilo se spustit videohovor. Ověřte, že má prohlížeč povolen přístup ke kameře a mikrofonu.')
      cleanupMedia()
    }
  }

  // Leave Call
  const handleLeaveCall = () => {
    if (socketRef.current) {
      socketRef.current.emit('webrtc:leaveCall', { sessionId })
      socketRef.current.disconnect()
      socketRef.current = null
    }
    cleanupMedia()
  }

  // Toggle Camera
  const handleToggleVideo = () => {
    if (localStreamRef.current) {
      const videoTrack = localStreamRef.current.getVideoTracks()[0]
      if (videoTrack) {
        videoTrack.enabled = !videoTrack.enabled
        setIsVideoMuted(!videoTrack.enabled)
        if (socketRef.current) {
          socketRef.current.emit('webrtc:mediaState', {
            sessionId,
            isVideoMuted: !videoTrack.enabled,
          })
        }
      }
    }
  }

  // Toggle Microphone
  const handleToggleAudio = () => {
    if (localStreamRef.current) {
      const audioTrack = localStreamRef.current.getAudioTracks()[0]
      if (audioTrack) {
        audioTrack.enabled = !audioTrack.enabled
        setIsAudioMuted(!audioTrack.enabled)
        if (socketRef.current) {
          socketRef.current.emit('webrtc:mediaState', {
            sessionId,
            isAudioMuted: !audioTrack.enabled,
          })
        }
      }
    }
  }

  // Toggle Screen Sharing
  const handleToggleScreenShare = async () => {
    if (!isInCall) return

    if (isScreenSharing) {
      // Stop screen share and revert to webcam
      if (screenStreamRef.current) {
        screenStreamRef.current.getTracks().forEach((t) => t.stop())
        screenStreamRef.current = null
      }

      if (localStreamRef.current) {
        const webcamTrack = localStreamRef.current.getVideoTracks()[0]
        if (webcamTrack) {
          peerConnections.current.forEach((pc) => {
            const sender = pc.getSenders().find((s) => s.track && s.track.kind === 'video')
            if (sender) {
              sender.replaceTrack(webcamTrack)
            }
          })
        }
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = localStreamRef.current
        }
      }

      setIsScreenSharing(false)
      if (spotlightId === 'local') setSpotlightId(null)
      if (socketRef.current) {
        socketRef.current.emit('webrtc:mediaState', {
          sessionId,
          isScreenSharing: false,
        })
      }
    } else {
      // Start screen sharing
      try {
        const screenStream = await navigator.mediaDevices.getDisplayMedia({
          video: true,
          audio: true,
        })
        screenStreamRef.current = screenStream
        const screenTrack = screenStream.getVideoTracks()[0]

        screenTrack.onended = () => {
          handleToggleScreenShare()
        }

        // Replace outgoing video track for all peers (microphone stays active!)
        peerConnections.current.forEach((pc) => {
          const sender = pc.getSenders().find((s) => s.track && s.track.kind === 'video')
          if (sender) {
            sender.replaceTrack(screenTrack)
          }
        })

        if (localVideoRef.current) {
          localVideoRef.current.srcObject = screenStream
        }

        setIsScreenSharing(true)
        setSpotlightId('local') // Focus local screen share
        onRequestCenterStage?.()
        if (socketRef.current) {
          socketRef.current.emit('webrtc:mediaState', {
            sessionId,
            isScreenSharing: true,
          })
        }
      } catch (err) {
        console.warn('Screen sharing cancelled', err)
      }
    }
  }

  useEffect(() => {
    return () => {
      handleLeaveCall()
    }
  }, [])

  if (!isParticipant) {
    return null
  }

  const spotlightParticipant = spotlightId && spotlightId !== 'local' ? remoteParticipants.get(spotlightId) : null
  const isSidebar = placement === 'sidebar' && !isFullscreen

  // Compact idle card matching the new session design
  if (!isInCall) {
    return (
      <div className="rounded-2xl border border-slate-800/80 bg-[#0d111a] p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-white">Hovor</h2>
          <div className="flex items-center gap-1.5">
            {onTogglePlacement && (
              <button
                type="button"
                onClick={onTogglePlacement}
                className="rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-400 hover:bg-slate-800/70 hover:text-slate-200 transition-colors"
                title={placement === 'sidebar' ? 'Přesunout hovor na střed obrazovky' : 'Připnout hovor do pravého panelu'}
              >
                {placement === 'sidebar' ? '⤢ Na střed' : '⤡ Vpravo'}
              </button>
            )}
            {onHide && (
              <button
                type="button"
                onClick={onHide}
                className="rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-400 hover:bg-slate-800/70 hover:text-slate-200 transition-colors"
                title="Skrýt panel hovoru"
              >
                Skrýt
              </button>
            )}
          </div>
        </div>

        {callError && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-2.5 text-xs text-rose-300">
            {callError}
          </div>
        )}

        <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-800/90 bg-[#121723] px-3.5 py-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-800/80 border border-slate-700/70 text-slate-300">
              <VideoIcon className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-white leading-tight">Hovor neběží</p>
              <p className="text-xs text-slate-400 truncate mt-0.5">Kamera, zvuk a sdílení obrazovky</p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleStartCall}
            className="shrink-0 rounded-lg bg-emerald-500 px-3.5 py-1.5 text-xs font-bold text-slate-950 hover:bg-emerald-400 transition-colors"
          >
            Připojit
          </button>
        </div>
      </div>
    )
  }

  return (
    <div
      ref={containerRef}
      className={`rounded-2xl border border-slate-800/80 bg-[#0d111a] p-4 space-y-3 transition-all ${
        isFullscreen ? 'fixed inset-0 z-50 rounded-none border-none p-6 overflow-y-auto flex flex-col justify-between' : ''
      }`}
    >
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-2.5">
        <div className="flex items-center gap-2">
          <span className="flex h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
          <h2 className="text-sm font-bold text-white">Hovor</h2>
          <span className="rounded-md bg-emerald-500/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-400">
            {1 + remoteParticipants.size} v hovoru
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {onTogglePlacement && !isFullscreen && (
            <button
              type="button"
              onClick={onTogglePlacement}
              className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/90 px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:bg-slate-700 hover:text-white transition-colors"
              title={placement === 'sidebar' ? 'Zvětšit hovor a sdílení na střed obrazovky' : 'Vrátit hovor do pravého panelu'}
            >
              <span>{placement === 'sidebar' ? '⤢ Na střed' : '⤡ Do panelu'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={toggleFullscreen}
            className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/90 px-2 py-1 text-[11px] font-semibold text-slate-200 hover:bg-slate-700 hover:text-white transition-colors"
            title={isFullscreen ? 'Ukončit celou obrazovku' : 'Celá obrazovka'}
          >
            {isFullscreen ? <MinimizeIcon className="h-3.5 w-3.5" /> : <MaximizeIcon className="h-3.5 w-3.5" />}
          </button>
          {onHide && !isFullscreen && (
            <button
              type="button"
              onClick={onHide}
              className="rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-400 hover:bg-slate-800 hover:text-slate-200 transition-colors"
              title="Skrýt panel hovoru"
            >
              Skrýt
            </button>
          )}
        </div>
      </div>

      {callError && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-2.5 text-xs text-rose-300">
          {callError}
        </div>
      )}

      {/* Main Video Arena */}
      <div className="space-y-3 flex-1 flex flex-col justify-center">
        {/* SPOTLIGHT MODE: Main large stage + All thumbnails strip below */}
        {spotlightId ? (
          <div className="space-y-3">
            {/* Main Spotlight Stage */}
            <div className="relative aspect-video w-full rounded-xl bg-slate-950 border border-slate-800 overflow-hidden flex items-center justify-center max-h-[440px]">
                {spotlightId === 'local' ? (
                  <>
                    <video
                      ref={(el) => {
                        localVideoRef.current = el
                        if (el) {
                          const stream = isScreenSharing && screenStreamRef.current ? screenStreamRef.current : localStreamRef.current
                          if (stream && el.srcObject !== stream) {
                            el.srcObject = stream
                            el.play().catch(() => {})
                          }
                        }
                      }}
                      autoPlay
                      playsInline
                      muted
                      className={`h-full w-full object-contain ${isVideoMuted && !isScreenSharing ? 'opacity-0' : 'opacity-100'}`}
                    />

                    {isVideoMuted && !isScreenSharing && (
                      <div className="absolute inset-0 bg-slate-900 flex flex-col items-center justify-center text-slate-400 gap-2">
                        <VideoOffIcon className="h-12 w-12 text-slate-600" />
                        <span className="text-sm font-semibold">Vaše kamera je vypnutá</span>
                      </div>
                    )}

                    <div className="absolute top-3 left-3 flex items-center gap-2 bg-slate-900/90 backdrop-blur-md px-3 py-1 rounded-xl text-xs font-bold text-white border border-slate-700 shadow-md">
                      <span>Vy (Hlavní náhled)</span>
                      {isScreenSharing && (
                        <span className="text-[10px] text-amber-400 bg-amber-500/20 px-1.5 py-0.5 rounded font-mono">
                          Sdílení obrazovky
                        </span>
                      )}
                    </div>
                  </>
                ) : (
                  <>
                    <video
                      ref={(el) => {
                        if (el && spotlightParticipant?.stream) {
                          if (el.srcObject !== spotlightParticipant.stream) {
                            el.srcObject = spotlightParticipant.stream
                          }
                          el.play().catch(() => {})
                        }
                      }}
                      autoPlay
                      playsInline
                      className={`h-full w-full object-contain ${spotlightParticipant?.isVideoMuted ? 'opacity-0' : 'opacity-100'}`}
                    />

                    {(!spotlightParticipant?.stream || spotlightParticipant?.isVideoMuted) && (
                      <div className="absolute inset-0 bg-slate-900 flex flex-col items-center justify-center text-slate-400 gap-2">
                        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-slate-800 text-xl font-bold text-slate-200 ring-2 ring-slate-700 shadow-inner">
                          {spotlightParticipant?.username?.charAt(0).toUpperCase() || 'H'}
                        </div>
                        <span className="text-sm font-semibold text-white">{spotlightParticipant?.username || 'Hráč'}</span>
                        <span className="text-xs text-slate-500">Kamera je vypnutá</span>
                      </div>
                    )}

                    <div className="absolute top-3 left-3 flex items-center gap-2 bg-slate-900/90 backdrop-blur-md px-3 py-1 rounded-xl text-xs font-bold text-white border border-slate-700 shadow-md">
                      <span>{spotlightParticipant?.username || 'Spoluhráč'} (Zvětšeno)</span>
                      {spotlightParticipant?.isScreenSharing && (
                        <span className="text-[10px] text-amber-400 bg-amber-500/20 px-1.5 py-0.5 rounded font-mono">
                          Sdílí obrazovku
                        </span>
                      )}
                    </div>
                  </>
                )}

                {/* Return to grid button in top-right */}
                <button
                  type="button"
                  onClick={() => setSpotlightId(null)}
                  className="absolute top-3 right-3 rounded-xl bg-slate-900/90 hover:bg-slate-800 px-3 py-1 text-xs font-semibold text-slate-300 hover:text-white border border-slate-700 backdrop-blur-md transition-colors"
                >
                  ✕ Zpět do mřížky
                </button>
              </div>

              {/* Strip of ALL Participants Previews (Never hidden!) */}
              <div className="space-y-1.5">
                <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider pl-1">
                  Náhledy všech hráčů u stolu (kliknutím přepnete zvětšení):
                </span>

                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
                  {/* Local Thumbnail */}
                  <div
                    onClick={() => setSpotlightId(spotlightId === 'local' ? null : 'local')}
                    className={`group relative aspect-video rounded-xl bg-slate-950 border overflow-hidden flex items-center justify-center shadow-inner cursor-pointer transition-all ${
                      spotlightId === 'local'
                        ? 'ring-2 ring-amber-400 border-amber-400 shadow-amber-400/20'
                        : 'border-slate-800 hover:border-slate-600'
                    }`}
                    title="Kliknutím zvětšíte svůj náhled"
                  >
                    <video
                      ref={(el) => {
                        localVideoRef.current = el
                        if (el) {
                          const stream = isScreenSharing && screenStreamRef.current ? screenStreamRef.current : localStreamRef.current
                          if (stream && el.srcObject !== stream) {
                            el.srcObject = stream
                            el.play().catch(() => {})
                          }
                        }
                      }}
                      autoPlay
                      playsInline
                      muted
                      className={`h-full w-full object-cover ${isVideoMuted && !isScreenSharing ? 'opacity-0' : 'opacity-100'}`}
                    />

                    {isVideoMuted && !isScreenSharing && (
                      <div className="absolute inset-0 bg-slate-900 flex flex-col items-center justify-center text-slate-400 gap-0.5 text-[10px]">
                        <VideoOffIcon className="h-5 w-5 text-slate-600" />
                        <span>Kamera vypnuta</span>
                      </div>
                    )}

                    <div className="absolute top-1.5 left-1.5 flex items-center gap-1 bg-slate-900/80 backdrop-blur-md px-1.5 py-0.5 rounded text-[9px] font-semibold text-white border border-slate-800">
                      <span>Vy</span>
                      {spotlightId === 'local' && <span className="text-amber-400 font-bold">★</span>}
                    </div>

                    <div className="absolute bottom-1.5 right-1.5 flex items-center gap-1 bg-slate-900/80 px-1 py-0.5 rounded text-[9px] border border-slate-800">
                      {isAudioMuted ? <MicOffIcon className="h-2.5 w-2.5 text-red-400" /> : <MicIcon className="h-2.5 w-2.5 text-emerald-400" />}
                    </div>
                  </div>

                  {/* Remote Participants Thumbnails */}
                  {Array.from(remoteParticipants.values()).map((p) => (
                    <RemoteVideoTile
                      key={`strip-${p.socketId}`}
                      participant={p}
                      isSpotlighted={spotlightId === p.socketId}
                      onToggleSpotlight={() => setSpotlightId(spotlightId === p.socketId ? null : p.socketId)}
                    />
                  ))}
                </div>
              </div>
            </div>
          ) : (
            /* EQUAL GRID MODE: All participants displayed with equal prominence */
            <div
              className={`grid gap-3 ${
                isSidebar
                  ? 'grid-cols-1'
                  : remoteParticipants.size === 0
                  ? 'grid-cols-1 max-w-lg mx-auto'
                  : remoteParticipants.size === 1
                  ? 'grid-cols-1 md:grid-cols-2'
                  : remoteParticipants.size <= 3
                  ? 'grid-cols-1 sm:grid-cols-2'
                  : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
              }`}
            >
              {/* Local Player Tile */}
              <div
                onClick={() => setSpotlightId('local')}
                className="group relative aspect-video rounded-xl bg-slate-950 border border-slate-800 hover:border-amber-400/80 overflow-hidden flex items-center justify-center shadow-inner cursor-pointer transition-all"
                title="Kliknutím zvětšíte na hlavní obrazovku"
              >
                <video
                  ref={(el) => {
                    localVideoRef.current = el
                    if (el) {
                      const stream = isScreenSharing && screenStreamRef.current ? screenStreamRef.current : localStreamRef.current
                      if (stream && el.srcObject !== stream) {
                        el.srcObject = stream
                        el.play().catch(() => {})
                      }
                    }
                  }}
                  autoPlay
                  playsInline
                  muted
                  className={`h-full w-full object-cover ${isVideoMuted && !isScreenSharing ? 'opacity-0' : 'opacity-100'}`}
                />

                {isVideoMuted && !isScreenSharing && (
                  <div className="absolute inset-0 bg-slate-900 flex flex-col items-center justify-center text-slate-400 gap-1 text-xs">
                    <VideoOffIcon className="h-6 w-6 text-slate-600" />
                    <span className="font-medium">Kamera je vypnutá</span>
                  </div>
                )}

                {/* Top overlay */}
                <div className="absolute top-2 left-2 flex items-center gap-1.5 bg-slate-900/90 backdrop-blur-md px-2 py-0.5 rounded-lg text-[10px] font-bold text-white border border-slate-700 shadow-md">
                  <span>Vy</span>
                  {isScreenSharing && (
                    <span className="text-[9px] text-amber-400 bg-amber-500/20 px-1 rounded font-mono">
                      Sdílíte
                    </span>
                  )}
                </div>

                {/* Audio icon */}
                <div className="absolute bottom-2 right-2 flex items-center gap-1 bg-slate-900/90 px-1.5 py-0.5 rounded-md text-xs border border-slate-800 shadow">
                  {isAudioMuted ? (
                    <MicOffIcon className="h-3 w-3 text-red-400" />
                  ) : (
                    <MicIcon className="h-3 w-3 text-emerald-400" />
                  )}
                </div>

                {/* Hover overlay hint */}
                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center pointer-events-none">
                  <span className="rounded-lg bg-slate-900/90 px-2.5 py-1 text-[11px] font-bold text-white border border-slate-700 shadow-lg">
                    🔍 Zvětšit obraz
                  </span>
                </div>
              </div>

              {/* Remote Participants Tiles */}
              {Array.from(remoteParticipants.values()).map((p) => (
                <RemoteVideoTile
                  key={p.socketId}
                  participant={p}
                  isSpotlighted={false}
                  onToggleSpotlight={() => setSpotlightId(p.socketId)}
                />
              ))}

              {/* Waiting placeholder when alone in center stage */}
              {!isSidebar && remoteParticipants.size === 0 && (
                <div className="aspect-video rounded-xl border border-dashed border-slate-800 bg-slate-950/40 flex flex-col items-center justify-center p-4 text-center text-slate-500 space-y-1.5">
                  <VideoIcon className="h-6 w-6 text-slate-700" />
                  <p className="text-xs">Čeká se na připojení dalších spoluhráčů do hovoru...</p>
                </div>
              )}
            </div>
          )}

          {/* Bottom Call Controls Toolbar */}
          <div className="flex flex-wrap items-center justify-center gap-2 pt-2.5 border-t border-slate-800/80">
            <button
              type="button"
              onClick={handleToggleAudio}
              className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold border transition-all ${
                isAudioMuted
                  ? 'border-rose-500/40 bg-rose-500/10 text-rose-400'
                  : 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
              }`}
              title={isAudioMuted ? 'Zapnout mikrofon' : 'Ztlumit zvuk'}
            >
              {isAudioMuted ? <MicOffIcon className="h-3.5 w-3.5" /> : <MicIcon className="h-3.5 w-3.5 text-emerald-400" />}
              <span>{isSidebar ? (isAudioMuted ? 'Mikrofon' : 'Zvuk') : isAudioMuted ? 'Zapnout mikrofon' : 'Ztlumit zvuk'}</span>
            </button>

            <button
              type="button"
              onClick={handleToggleVideo}
              className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold border transition-all ${
                isVideoMuted
                  ? 'border-rose-500/40 bg-rose-500/10 text-rose-400'
                  : 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
              }`}
              title={isVideoMuted ? 'Zapnout kameru' : 'Vypnout kameru'}
            >
              {isVideoMuted ? <VideoOffIcon className="h-3.5 w-3.5" /> : <VideoIcon className="h-3.5 w-3.5 text-indigo-400" />}
              <span>{isSidebar ? 'Kamera' : isVideoMuted ? 'Zapnout kameru' : 'Vypnout kameru'}</span>
            </button>

            <button
              type="button"
              onClick={handleToggleScreenShare}
              className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold border transition-all ${
                isScreenSharing
                  ? 'border-amber-500/40 bg-amber-500/20 text-amber-400'
                  : 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
              }`}
              title={isScreenSharing ? 'Zastavit sdílení obrazovky' : 'Sdílet obrazovku'}
            >
              <ScreenShareIcon className="h-3.5 w-3.5 text-amber-400" />
              <span>{isScreenSharing ? 'Zastavit' : 'Sdílet obrazovku'}</span>
            </button>

            <button
              type="button"
              onClick={handleLeaveCall}
              className="flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-xs font-bold text-rose-400 hover:bg-rose-500/20 transition-all"
              title="Odpojit hovor"
            >
              <PhoneOffIcon className="h-3.5 w-3.5" />
              <span>Odpojit</span>
            </button>
          </div>
      </div>
    </div>
  )
}

function RemoteVideoTile({
  participant,
  isSpotlighted,
  onToggleSpotlight,
}: {
  participant: VideoCallParticipant
  isSpotlighted: boolean
  onToggleSpotlight: () => void
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null)

  useEffect(() => {
    if (videoRef.current && participant.stream) {
      if (videoRef.current.srcObject !== participant.stream) {
        videoRef.current.srcObject = participant.stream
      }
      videoRef.current.muted = false
      videoRef.current.volume = 1.0
      videoRef.current.play().catch(() => {})
    }
  }, [participant.stream, isSpotlighted])

  return (
    <div
      onClick={onToggleSpotlight}
      className={`group relative aspect-video rounded-xl sm:rounded-2xl bg-slate-950 border overflow-hidden flex items-center justify-center shadow-inner cursor-pointer transition-all ${
        isSpotlighted
          ? 'ring-2 ring-amber-400 border-amber-400 shadow-amber-400/20'
          : 'border-slate-800 hover:border-slate-600'
      }`}
      title={isSpotlighted ? 'Kliknutím vrátíte do mřížky' : `Kliknutím zvětšíte náhled: ${participant.username}`}
    >
      {/* Video is always kept playing in the DOM so its audio track NEVER cuts out */}
      <video
        ref={(el) => {
          videoRef.current = el
          if (el && participant.stream && el.srcObject !== participant.stream) {
            el.srcObject = participant.stream
            el.muted = false
            el.volume = 1.0
            el.play().catch(() => {})
          }
        }}
        autoPlay
        playsInline
        className={`h-full w-full object-cover ${participant.isVideoMuted ? 'opacity-0' : 'opacity-100'}`}
      />

      {participant.isVideoMuted && (
        <div className="absolute inset-0 bg-slate-900 flex flex-col items-center justify-center text-slate-400 gap-1 text-xs">
          <div className="flex h-10 w-10 sm:h-12 sm:w-12 items-center justify-center rounded-full bg-slate-800 text-sm font-bold text-slate-200 ring-1 ring-slate-700 shadow-inner">
            {participant.username?.charAt(0).toUpperCase() || 'P'}
          </div>
          <span className="text-[11px] mt-0.5 font-medium">{participant.username}</span>
        </div>
      )}

      {/* Top Tag */}
      <div className="absolute top-2 left-2 flex items-center gap-1.5 bg-slate-900/80 backdrop-blur-md px-2 py-0.5 rounded-lg text-[10px] font-semibold text-white border border-slate-800">
        <span>{participant.username}</span>
        {participant.isScreenSharing && (
          <span className="text-[9px] text-amber-400 bg-amber-500/20 px-1 rounded">
            Sdílí
          </span>
        )}
      </div>

      {/* Audio Status Icon */}
      <div className="absolute bottom-2 right-2 flex items-center gap-1 bg-slate-900/80 px-1.5 py-0.5 rounded text-xs border border-slate-800">
        {participant.isAudioMuted ? (
          <MicOffIcon className="h-3 w-3 text-red-400" />
        ) : (
          <MicIcon className="h-3 w-3 text-emerald-400" />
        )}
      </div>

      {/* Hover Hover Overlay */}
      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center pointer-events-none">
        <span className="rounded-lg bg-slate-900/90 px-2 py-1 text-[10px] font-bold text-white border border-slate-700">
          {isSpotlighted ? '⊞ Zmenšit do mřížky' : '🔍 Zvětšit'}
        </span>
      </div>
    </div>
  )
}
