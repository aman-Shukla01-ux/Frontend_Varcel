
import React, { useEffect, useRef, useState } from "react";
import { getSocket } from "../lib/socket";
import {
  initializeWebRTC,
  createOffer,
  handleOffer,
  handleAnswer,
  handleICECandidate,
  toggleMediaTrack,
  cleanupWebRTC,
} from "../lib/webrtc";

interface VideoCallProps {
  sessionId: string;
  token: string;
}

export default function VideoCall({ sessionId }: VideoCallProps) {
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);

  const [isAudioOn, setIsAudioOn] = useState(true);
  const [isVideoOn, setIsVideoOn] = useState(true);
  const [connectionStatus, setConnectionStatus] = useState("connecting");
  const [error, setError] = useState<string | null>(null);

  const offerCreatedRef = useRef<boolean>(false);

  useEffect(() => {
    let isMounted = true;
    const socket = getSocket();

    const initializeCall = async () => {
      try {
        setError(null);

        if (localVideoRef.current && remoteVideoRef.current) {
          await initializeWebRTC(
            localVideoRef.current,
            remoteVideoRef.current
          );
        }

        socket.on("webrtc-offer", async ({ offer }) => {
          await handleOffer(offer);
          if (isMounted) setConnectionStatus("connected");
        });

        socket.on("webrtc-answer", async ({ answer }) => {
          await handleAnswer(answer);
          if (isMounted) setConnectionStatus("connected");
        });

        socket.on("webrtc-candidate", async ({ candidate }) => {
          await handleICECandidate(candidate);
        });

        socket.on("user-joined", async () => {
          if (!offerCreatedRef.current) {
            offerCreatedRef.current = true;
            await createOffer();
          }
        });

        socket.on("user-disconnected", () => {
          if (isMounted) setConnectionStatus("disconnected");
        });
      } catch (err) {
        if (isMounted) {
          setError(err instanceof Error ? err.message : "Unknown error");
        }
      }
    };

    initializeCall();

    return () => {
      isMounted = false;
      cleanupWebRTC();
      socket.off("webrtc-offer");
      socket.off("webrtc-answer");
      socket.off("webrtc-candidate");
      socket.off("user-joined");
      socket.off("user-disconnected");
    };
  }, [sessionId]);

  const handleToggleAudio = () => {
    const newState = !isAudioOn;
    toggleMediaTrack("audio", newState);
    setIsAudioOn(newState);
  };

  const handleToggleVideo = () => {
    const newState = !isVideoOn;
    toggleMediaTrack("video", newState);
    setIsVideoOn(newState);
  };

  const handleEndCall = () => {
    cleanupWebRTC();
    setConnectionStatus("disconnected");
  };
return (
  <div className="w-full h-full flex flex-col bg-[#1e293b] border border-[#334155] rounded-2xl p-4 text-[#f1f5f9]">

    {/* Video Section */}
    <div className="grid grid-cols-2 gap-4 flex-1 mb-4">
      
      {/* Local Video */}
      <div className="relative bg-[#0f172a] rounded-lg overflow-hidden border border-[#334155]">
        <video
          ref={localVideoRef}
          autoPlay
          muted
          playsInline
          className="w-full h-full object-cover"
        />
        <div className="absolute bottom-2 left-2 bg-[#1e293b] border border-[#334155] px-2 py-1 rounded text-xs text-[#94a3b8]">
          You
        </div>
      </div>

      {/* Remote Video */}
      <div className="relative bg-[#0f172a] rounded-lg overflow-hidden border border-[#334155]">
        <video
          ref={remoteVideoRef}
          autoPlay
          playsInline
          className="w-full h-full object-cover"
        />
        <div className="absolute bottom-2 left-2 bg-[#1e293b] border border-[#334155] px-2 py-1 rounded text-xs text-[#94a3b8]">
          {connectionStatus === "connected" ? "Connected" : "Waiting..."}
        </div>
      </div>
    </div>

    {/* Error */}
    {error && (
      <div className="mb-4 p-3 bg-[#1e293b] border border-[#475569] rounded text-[#f1f5f9] text-sm">
        {error}
      </div>
    )}

    {/* Status */}
    <div className="text-center mb-4 text-[#94a3b8] text-sm">
      Status: <span className="text-[#f1f5f9]">{connectionStatus}</span>
    </div>

    {/* Controls */}
    <div className="flex justify-center gap-4">

      <button
        onClick={handleToggleAudio}
        className="p-3 rounded-full border border-[#334155] text-[#f1f5f9] hover:bg-[#e2e8f0] hover:text-black transition"
      >
        {isAudioOn ? "🎤" : "🔇"}
      </button>

      <button
        onClick={handleToggleVideo}
        className="p-3 rounded-full border border-[#334155] text-[#f1f5f9] hover:bg-[#e2e8f0] hover:text-black transition"
      >
        {isVideoOn ? "📹" : "📴"}
      </button>

    </div>
  </div>
);


}

