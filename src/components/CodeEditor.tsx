import React, { useEffect, useState, useRef } from "react";
import Editor from "@monaco-editor/react";
import { getSocket } from "../lib/socket";

interface CodeUpdate {
  code: string;
  language: string;
  userId: string;
  userName: string;
  timestamp: string;
}

const SUPPORTED_LANGUAGES = [
  "javascript","typescript","python","java","cpp","csharp","go","rust","html","css","sql",
];

// ✅ throttle
function throttle(func: Function, delay: number) {
  let lastCall = 0;
  return function (...args: any[]) {
    const now = Date.now();
    if (now - lastCall >= delay) {
      lastCall = now;
      func(...args);
    }
  };
}

export default function CodeEditor() {
  const [code, setCode] = useState("// Start coding...\n");
  const [language, setLanguage] = useState("javascript");
  const [error, setError] = useState<string | null>(null);
  const [isRemoteUpdate, setIsRemoteUpdate] = useState(false);
  const [lastUpdatedBy, setLastUpdatedBy] = useState<string | null>(null);
  const [lastUpdateTime, setLastUpdateTime] = useState<string | null>(null);

  const editorRef = useRef<any>(null);
  const updateTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const socketRef = useRef<any>(null);

  // ✅ SAFE EMIT (important fix)
  const throttledEmitCodeUpdate = useRef(
    throttle((codeData: { code: string; language: string }) => {
      const socket = socketRef.current;
      if (!socket || !socket.connected) return;

      socket.emit("code-update", codeData, (res: any) => {
        if (!res?.success) {
          setError(res?.error || "Sync failed");
        } else {
          setError(null);
        }
      });
    }, 500)
  ).current;

  // ✅ SOCKET LISTENER (FIXED)
  useEffect(() => {
    const socket = getSocket();
    socketRef.current = socket;

    if (!socket) return;

    const handleCodeUpdate = (update: CodeUpdate) => {
      setIsRemoteUpdate(true);

      setCode(update.code);
      setLanguage(update.language);
      setLastUpdatedBy(update.userName);
      setLastUpdateTime(
        new Date(update.timestamp).toLocaleTimeString()
      );

      if (updateTimeoutRef.current) {
        clearTimeout(updateTimeoutRef.current);
      }

      updateTimeoutRef.current = setTimeout(() => {
        setIsRemoteUpdate(false);
      }, 100);
    };

    // ✅ IMPORTANT FIX: remove only this handler
    socket.off("code-update", handleCodeUpdate);
    socket.on("code-update", handleCodeUpdate);

    return () => {
      socket.off("code-update", handleCodeUpdate);
      if (updateTimeoutRef.current) {
        clearTimeout(updateTimeoutRef.current);
      }
    };
  }, []);

  // ✅ CODE CHANGE
  const handleCodeChange = (value: string | undefined) => {
    if (isRemoteUpdate) return;

    const newCode = value || "";
    setCode(newCode);
    setError(null);

    throttledEmitCodeUpdate({
      code: newCode,
      language,
    });
  };

  // ✅ FIXED LANGUAGE CHANGE (MAIN BUG HERE)
  const handleLanguageChange = (
    e: React.ChangeEvent<HTMLSelectElement>
  ) => {
    const newLanguage = e.target.value;

    setLanguage(newLanguage);

    const socket = socketRef.current;

    if (!socket || !socket.connected) return;

    // ✅ emit WITH ACK (important)
    socket.emit(
      "code-update",
      { code, language: newLanguage },
      (res: any) => {
        if (!res?.success) {
          setError(res?.error || "Language sync failed");
        }
      }
    );
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(code);
      const el = document.getElementById("copy-feedback");
      if (el) {
        el.style.display = "block";
        setTimeout(() => (el.style.display = "none"), 2000);
      }
    } catch {
      setError("Copy failed");
    }
  };

  return (
    <div className="w-full h-full flex flex-col bg-[#1e293b] border border-[#334155] rounded-2xl overflow-hidden text-[#f1f5f9]">

      {/* Header */}
      <div className="p-4 border-b border-[#334155] bg-[#0f172a]">
        <div className="flex justify-between items-center mb-3">
          <h3 className="text-lg font-semibold">Code Editor</h3>

          <button
            onClick={handleCopyCode}
            className="px-3 py-1 border border-[#334155] text-sm rounded hover:bg-[#e2e8f0] hover:text-black transition"
          >
            Copy
          </button>
        </div>

        {/* Language */}
        <div className="flex items-center gap-2">
          <label className="text-sm text-[#94a3b8]">Language:</label>
          <select
            value={language}
            onChange={handleLanguageChange}
            className="px-3 py-1 bg-[#0f172a] border border-[#334155] text-sm rounded focus:outline-none focus:border-[#e2e8f0]"
          >
            {SUPPORTED_LANGUAGES.map((lang) => (
              <option key={lang} value={lang}>
                {lang}
              </option>
            ))}
          </select>
        </div>

        {/* Status */}
        {lastUpdatedBy && (
          <div className="mt-2 text-xs text-[#94a3b8]">
            Last updated by{" "}
            <span className="text-[#f1f5f9]">{lastUpdatedBy}</span>
            {lastUpdateTime && <span> at {lastUpdateTime}</span>}
          </div>
        )}
      </div>

      {/* Error */}
      {error && (
        <div className="px-4 py-2 bg-[#1e293b] border-b border-[#475569] text-sm">
          {error}
        </div>
      )}

      {/* Copy Feedback */}
      <div
        id="copy-feedback"
        style={{ display: "none" }}
        className="px-4 py-2 bg-[#1e293b] border-b border-[#475569] text-sm"
      >
        Code copied!
      </div>

      {/* Editor */}
      <div className="flex-1 overflow-hidden">
        <Editor
          onMount={(editor) => (editorRef.current = editor)}
          height="100%"
          language={language}
          value={code}
          onChange={handleCodeChange}
          theme="vs-dark"
          options={{
            minimap: { enabled: false },
            wordWrap: "on",
            fontSize: 14,
            tabSize: 2,
            scrollBeyondLastLine: false,
          }}
        />
      </div>
    </div>
  );
}