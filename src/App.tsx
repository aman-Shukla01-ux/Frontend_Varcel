
import { useState, useEffect } from 'react';
import VideoCall from './components/VideoCall';
import ChatBox from './components/ChatBox';
import CodeEditor from './components/CodeEditor';
import axios, { AxiosError } from 'axios';
import { initializeSocket, disconnectSocket } from "./lib/socket";

function App() {
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [userRole, setUserRole] = useState<'mentor' | 'student'>('student');
  const [userName, setUserName] = useState<string>('');
  const [isCreatingSession, setIsCreatingSession] = useState(false);
  const [joinSessionId, setJoinSessionId] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [socketReady, setSocketReady] = useState(false);

  useEffect(() => {
    if (!token || !sessionId) return;

    const socket = initializeSocket(token);

    socket.on("connect", () => {
      socket.emit("join-session", sessionId, () => {
        setSocketReady(true);
      });
    });

    socket.on("disconnect", () => {
      setSocketReady(false);
    });

    return () => {
      socket.emit("leave-session");
      disconnectSocket();
    };
  }, [token, sessionId]);

  const handleStartSession = async (role: 'mentor' | 'student', name: string) => {
    if (!name.trim()) {
      setError('Please enter your name');
      return;
    }

    try {
      setIsLoading(true);
      setError(null);

      const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3001';

      let newSessionId = sessionId;
      if (role === 'mentor' && !sessionId) {
        const sessionRes = await axios.post(`${apiUrl}/api/sessions`);
        newSessionId = sessionRes.data.sessionId;
        setSessionId(newSessionId);
      }

      const tokenRes = await axios.post(`${apiUrl}/api/auth/token`, {
        id: `user-${Date.now()}`,
        name,
        role,
      });

      setToken(tokenRes.data.token);
      setUserRole(role);
      setUserName(name);
    } catch (err) {
      const errorMsg = axios.isAxiosError(err)
        ? (err as AxiosError<{ error: string }>).response?.data?.error || err.message
        : 'Failed to start session';
      setError(errorMsg);
    } finally {
      setIsLoading(false);
    }
  };

  const handleJoinSession = async () => {
    if (!joinSessionId.trim()) {
      setError('Please enter a session ID');
      return;
    }

    try {
      setIsLoading(true);
      setError(null);

      const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3001';

      const tokenRes = await axios.post(`${apiUrl}/api/auth/token`, {
        id: `user-${Date.now()}`,
        name: userName || `Student-${Date.now()}`,
        role: 'student',
      });

      setToken(tokenRes.data.token);
      setSessionId(joinSessionId);
      setUserRole('student');
    } catch (err) {
      const errorMsg = axios.isAxiosError(err)
        ? (err as AxiosError<{ error: string }>).response?.data?.error || err.message
        : 'Failed to join session';
      setError(errorMsg);
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogout = () => {
    setToken(null);
    setSessionId(null);
    setUserName('');
    setJoinSessionId('');
    setError(null);
  };

  if (token && sessionId && socketReady) {
    return (
      <div className="w-full h-screen bg-black text-white p-6">
        <div className="h-full flex flex-col">
          <div className="flex justify-between items-center mb-6">
            <div>
              <h1 className="text-3xl font-semibold">Mentor-Student Session</h1>
              <p className="text-gray-500 mt-1">
                Session ID: <span className="text-gray-300 font-mono">{sessionId}</span>
              </p>
              <p className="text-gray-500">
                Role: <span className="text-gray-400 font-semibold">{userRole.toUpperCase()}</span>
              </p>
            </div>

            <button
              onClick={handleLogout}
              className="px-4 py-2 border border-white text-white rounded-lg hover:bg-white hover:text-black transition"
            >
              Logout
            </button>
          </div>

          <div className="flex-1 grid grid-cols-3 gap-6 min-h-0">
            <div className="col-span-1 flex flex-col gap-6">
              <div className="flex-1 min-h-0 bg-[#111] border border-[#222] rounded-2xl p-2">
                <VideoCall sessionId={sessionId} token={token} />
              </div>
              <div className="flex-1 min-h-0 bg-[#111] border border-[#222] rounded-2xl p-2">
                <ChatBox />
              </div>
            </div>

            <div className="col-span-2 min-h-0 bg-[#111] border border-[#222] rounded-2xl p-2">
              <CodeEditor />
            </div>
          </div>
        </div>
      </div>
    );
  }

return (
  <div className="w-full h-screen bg-[#0f172a] text-[#f1f5f9] flex items-center justify-center p-4">
    <div className="w-full max-w-md">

      <div className="text-center mb-8">
        <h1 className="text-4xl font-semibold mb-2">1 to 1 Mentor plateform</h1>
        <p className="text-[#94a3b8]">Real-time Mentor collaboration</p>
      </div>

      {error && (
        <div className="mb-6 p-4 bg-[#1e293b] border border-[#475569] rounded-lg text-[#f1f5f9] text-sm">
          {error}
        </div>
      )}

      <div className="flex gap-4 mb-6">
        <button
          onClick={() => setIsCreatingSession(false)}
          className={`flex-1 py-3 rounded-lg font-medium transition ${
            !isCreatingSession
              ? 'bg-[#e2e8f0] text-black'
              : 'border border-[#334155] text-[#94a3b8] hover:text-white'
          }`}
        >
          Join Session
        </button>

        <button
          onClick={() => setIsCreatingSession(true)}
          className={`flex-1 py-3 rounded-lg font-medium transition ${
            isCreatingSession
              ? 'bg-[#e2e8f0] text-black'
              : 'border border-[#334155] text-[#94a3b8] hover:text-white'
          }`}
        >
          Create Session
        </button>
      </div>

      <div className="bg-[#1e293b] border border-[#334155] rounded-2xl p-6 shadow-md transition hover:scale-[1.01]">
        {isCreatingSession ? (
          <div className="space-y-4">
            <h2 className="text-xl font-semibold mb-4">Create New Session</h2>

            <input
              type="text"
              value={userName}
              onChange={(e) => setUserName(e.target.value)}
              placeholder="Enter your name"
              className="w-full px-4 py-3 bg-[#0f172a] border border-[#334155] rounded-lg text-[#f1f5f9] placeholder-[#94a3b8] focus:outline-none focus:border-[#e2e8f0]"
            />

            <button
              onClick={() => handleStartSession('mentor', userName)}
              className="w-full py-3 bg-[#e2e8f0] text-black rounded-lg hover:bg-white transition"
            >
              {isLoading ? 'Creating...' : 'Create Session as Mentor'}
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <h2 className="text-xl font-semibold mb-4">Join Session</h2>

            <input
              type="text"
              value={userName}
              onChange={(e) => setUserName(e.target.value)}
              placeholder="Enter your name"
              className="w-full px-4 py-3 bg-[#0f172a] border border-[#334155] rounded-lg text-[#f1f5f9] placeholder-[#94a3b8] focus:outline-none focus:border-[#e2e8f0]"
            />

            <input
              type="text"
              value={joinSessionId}
              onChange={(e) => setJoinSessionId(e.target.value)}
              placeholder="Paste Session ID"
              className="w-full px-4 py-3 bg-[#0f172a] border border-[#334155] rounded-lg text-[#f1f5f9] placeholder-[#94a3b8] focus:outline-none focus:border-[#e2e8f0]"
            />

            <button
              onClick={handleJoinSession}
              className="w-full py-3 bg-[#e2e8f0] text-black rounded-lg hover:bg-white transition"
            >
              {isLoading ? 'Joining...' : 'Join Session as Student'}
            </button>
          </div>
        )}
      </div>
    </div>
  </div>
);


}

export default App;

