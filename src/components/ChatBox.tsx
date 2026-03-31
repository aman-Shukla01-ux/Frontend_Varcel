
import React, { useState, useEffect, useRef } from "react";
import { getSocket } from "../lib/socket";

interface Message {
  id: string;
  userId: string;
  userName: string;
  message: string;
  timestamp: string;
  role: "mentor" | "student";
}

export default function ChatBox() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messageIdsRef = useRef<Set<string>>(new Set());

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    let socket: any;
    let handleMessage: any;

    const setupListener = async () => {
      let retries = 0;
      const maxRetries = 15;

      while (retries < maxRetries) {
        socket = getSocket();
        if (socket && socket.connected) {
          handleMessage = (msgData: Message) => {
            if (!msgData.id) {
              msgData.id = `${msgData.userId}-${msgData.timestamp}-${Math.random()}`;
            }

            if (messageIdsRef.current.has(msgData.id)) return;

            messageIdsRef.current.add(msgData.id);
            setMessages((prev) => [...prev, msgData]);
            setError(null);
          };

          socket.off("chat-message", handleMessage);
          socket.on("chat-message", handleMessage);
          return;
        }

        retries++;
        await new Promise((resolve) => setTimeout(resolve, 300));
      }
    };

    setupListener();

    return () => {
      if (socket && handleMessage) {
        socket.off("chat-message", handleMessage);
      }
    };
  }, []);

  const validateMessage = (msg: string): boolean => {
    if (!msg || msg.trim().length === 0) {
      setError("Message cannot be empty");
      return false;
    }

    if (msg.length > 1000) {
      setError("Message is too long (max 1000 characters)");
      return false;
    }

    setError(null);
    return true;
  };

  const sendMessage = async () => {
    if (!validateMessage(input)) return;

    const socket = getSocket();
    if (!socket || !socket.connected) {
      setError("Socket not connected");
      return;
    }

    try {
      setIsLoading(true);
      const sanitizedMessage = input.trim();

      socket.emit(
        "chat-message",
        sanitizedMessage,
        (response: { success: boolean; error?: string }) => {
          if (response.success) {
            setInput("");
            setError(null);
          } else {
            setError(response.error || "Failed to send message");
          }
          setIsLoading(false);
        }
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send message");
      setIsLoading(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };
return (
  <div className="w-full h-full flex flex-col bg-[#1e293b] border border-[#334155] rounded-2xl p-4 text-[#f1f5f9]">
      
    {/* Messages */}
    <div className="flex-1 overflow-y-auto mb-4 space-y-3">
      {messages.length === 0 ? (
        <div className="h-full flex items-center justify-center text-[#94a3b8] text-sm">
          No messages yet. Start the conversation!
        </div>
      ) : (
        messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex gap-2 ${
              msg.role === "mentor" ? "flex-row-reverse" : "flex-row"
            }`}
          >
            {/* Avatar */}
            <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold bg-[#334155] text-[#f1f5f9]">
              {msg.role === "mentor" ? "M" : "S"}
            </div>

            {/* Message Bubble */}
            <div className="flex-1 max-w-xs px-3 py-2 rounded-lg bg-[#0f172a] border border-[#334155]">
              <p className="text-xs font-semibold text-[#94a3b8] mb-1">
                {msg.userName}
              </p>
              <p className="text-sm break-words text-[#f1f5f9]">
                {msg.message}
              </p>
              <span className="text-xs text-[#94a3b8]">
                {new Date(msg.timestamp).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
            </div>
          </div>
        ))
      )}
      <div ref={messagesEndRef} />
    </div>

    {/* Error */}
    {error && (
      <div className="mb-3 p-2 bg-[#1e293b] border border-[#475569] rounded text-[#f1f5f9] text-xs">
        {error}
      </div>
    )}

    {/* Input */}
    <div className="flex gap-2">
      <textarea
        value={input}
        onChange={(e) => setInput(e.target.value)}
        onKeyPress={handleKeyPress}
        placeholder="Type a message..."
        className="flex-1 px-3 py-2 bg-[#0f172a] border border-[#334155] rounded text-[#f1f5f9] placeholder-[#94a3b8] focus:outline-none focus:border-[#e2e8f0] resize-none text-sm"
        rows={3}
        disabled={isLoading}
      />

      <button
        onClick={sendMessage}
        disabled={isLoading || !input.trim()}
        className="px-4 py-2 border border-[#334155] text-[#f1f5f9] rounded hover:bg-[#e2e8f0] hover:text-black transition font-medium"
      >
        ➤
      </button>
    </div>

    {/* Count */}
    <div className="text-xs text-[#94a3b8] mt-1 text-right">
      {input.length}/1000
    </div>
  </div>
);
}

