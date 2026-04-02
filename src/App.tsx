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

  // ✅ FIXED BACKEND URL
  const API_URL = "https://backend-varcel-3.onrender.com";

  // ================= SOCKET =================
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

  // ================= CREATE SESSION =================
  const handleStartSession = async (role: 'mentor' | 'student', name: string) => {
    if (!name.trim()) {
      setError('Please enter your name');
      return;
    }

    try {
      setIsLoading(true);
      setError(null);

      let newSessionId = sessionId;

      if (role === 'mentor' && !sessionId) {
        const sessionRes = await axios.post(`${API_URL}/api/sessions`);
        newSessionId = sessionRes.data.sessionId;
        setSessionId(newSessionId);
      }

      const tokenRes = await axios.post(`${API_URL}/api/auth/token`, {
        id: `user-${Date.now()}`,
        name,
        role,
      });

      setToken(tokenRes.data.token);
      setUserRole(role);
      setUserName(name);

    } catch (err) {
      console.log("ERROR:", err);
      const errorMsg = axios.isAxiosError(err)
        ? (err as AxiosError<{ error: string }>).response?.data?.error || err.message
        : 'Failed to start session';
      setError(errorMsg);
    } finally {
      setIsLoading(false);
    }
  };

  // ================= JOIN SESSION =================
  const handleJoinSession = async () => {
    if (!joinSessionId.trim()) {
      setError('Please enter a session ID');
      return;
    }

    try {
      setIsLoading(true);
      setError(null);

      const tokenRes = await axios.post(`${API_URL}/api/auth/token`, {
        id: `user-${Date.now()}`,
        name: userName || `Student-${Date.now()}`,
        role: 'student',
      });

      setToken(tokenRes.data.token);
      setSessionId(joinSessionId);
      setUserRole('student');

    } catch (err) {
      console.log("ERROR:", err);
      const errorMsg = axios.isAxiosError(err)
        ? (err as AxiosError<{ error: string }>).response?.data?.error || err.message
        : 'Failed to join session';
      setError(errorMsg);
    } finally {
      setIsLoading(false);
    }
  };

  // ================= LOGOUT =================
  const handleLogout = () => {
    setToken(null);
    setSessionId(null);
    setUserName('');
    setJoinSessionId('');
    setError(null);
  };

  // ================= DASHBOARD =================
  if (token && sessionId && socketReady) {
    return (
      <div className="w-full h-screen bg-black text-white p-6">
        <div className="flex justify-between mb-4">
          <div>
            <h1 className="text-2xl font-bold">Session Connected ✅</h1>
            <p>Session ID: {sessionId}</p>
            <p>Role: {userRole}</p>
          </div>
          <button onClick={handleLogout}>Logout</button>
        </div>

        <div className="grid grid-cols-3 gap-4 h-full">
          <div>
            <VideoCall sessionId={sessionId} token={token} />
            <ChatBox />
          </div>
          <div className="col-span-2">
            <CodeEditor />
          </div>
        </div>
      </div>
    );
  }

  // ================= HOME =================
  return (
    <div className="w-full h-screen flex items-center justify-center">
      <div>

        <h1>Mentor Platform</h1>

        {error && <p style={{ color: "red" }}>{error}</p>}

        <input
          placeholder="Enter name"
          value={userName}
          onChange={(e) => setUserName(e.target.value)}
        />

        {isCreatingSession ? (
          <>
            <button onClick={() => handleStartSession('mentor', userName)}>
              {isLoading ? 'Creating...' : 'Create Session'}
            </button>
          </>
        ) : (
          <>
            <input
              placeholder="Session ID"
              value={joinSessionId}
              onChange={(e) => setJoinSessionId(e.target.value)}
            />

            <button onClick={handleJoinSession}>
              {isLoading ? 'Joining...' : 'Join Session'}
            </button>
          </>
        )}

        <br /><br />

        <button onClick={() => setIsCreatingSession(!isCreatingSession)}>
          {isCreatingSession ? "Switch to Join" : "Switch to Create"}
        </button>

      </div>
    </div>
  );
}

export default App;
