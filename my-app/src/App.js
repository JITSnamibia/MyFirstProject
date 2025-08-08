import React, { useState, useEffect } from 'react';
import io from 'socket.io-client';
import Login from './components/Login';
import Chat from './components/Chat';
import './index.css';

const socket = io('http://localhost:3001');

function App() {
  const [user, setUser] = useState(null);

  const handleLogin = (username) => {
    setUser({ username });
    socket.emit('login', { username });
  };

  useEffect(() => {
    socket.on('connect', () => {
      console.log('Connected to server with id:', socket.id);
    });

    return () => {
      socket.off('connect');
    };
  }, []);

  return (
    <div className="app">
      {user ? (
        <Chat username={user.username} socket={socket} />
      ) : (
        <Login onLogin={handleLogin} />
      )}
    </div>
  );
}

export default App;
