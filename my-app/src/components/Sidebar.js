import React, { useState, useEffect } from 'react';

function Sidebar({ username, socket, onCallUser, onJoinChannel, activeChannel }) {
  const [userList, setUserList] = useState([]);
  const [currentUserSocketId, setCurrentUserSocketId] = useState('');

  // Hardcoded channels for now
  const channels = ['#general', '#random', '#help'];

  useEffect(() => {
    if (socket) {
      setCurrentUserSocketId(socket.id);

      const handleUsers = (users) => {
        setUserList(users);
      };

      socket.on('users', handleUsers);

      return () => {
        socket.off('users', handleUsers);
      };
    }
  }, [socket]);

  return (
    <div className="sidebar">
      <div className="sidebar-header">
        <h3>Chat App</h3>
        <p>Welcome, {username}</p>
      </div>
      <div className="channel-list">
        <h4>Channels</h4>
        <ul>
          {channels.map(channel => (
            <li
              key={channel}
              className={activeChannel === channel ? 'active' : ''}
              onClick={() => onJoinChannel(channel)}
            >
              {channel}
            </li>
          ))}
        </ul>
      </div>
      <div className="user-list">
        <h4>Users ({userList.length})</h4>
        <ul>
          {userList.map((user) => (
            <li key={user.id}>
              {user.name}
              {user.id !== currentUserSocketId && (
                <button onClick={() => onCallUser(user.id)} className="call-button">
                  Call
                </button>
              )}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export default Sidebar;
