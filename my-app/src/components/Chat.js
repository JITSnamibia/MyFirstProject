import React, { useState } from 'react';
import Sidebar from './Sidebar';
import ChatWindow from './ChatWindow';
import MessageInput from './MessageInput';
import VideoChat from './VideoChat';

import React, { useState, useRef } from 'react';

function Chat({ username, socket }) {
  const [activeChannel, setActiveChannel] = useState('#general');
  const [isVideoEnabled, setIsVideoEnabled] = useState(false);
  const videoChatRef = useRef(null);

  const handleJoinChannel = (channel) => {
    if (socket && channel !== activeChannel) {
      socket.emit('join-room', channel);
      setActiveChannel(channel);
      setIsVideoEnabled(false);
    }
  };

  const toggleVideo = () => {
      setIsVideoEnabled(prev => !prev);
  };

  const handleSendFile = (file) => {
    if (videoChatRef.current) {
      videoChatRef.current.sendFile(file);
    } else {
      // Handle case where video/WebRTC is not active
      alert("Please enable video to share files.");
    }
  };

  return (
    <div className="chat-container">
      <Sidebar
        username={username}
        socket={socket}
        onJoinChannel={handleJoinChannel}
        activeChannel={activeChannel}
      />
      <div className="main-chat">
        <div className="chat-header">
            <h3>{activeChannel}</h3>
            <button onClick={toggleVideo}>
                {isVideoEnabled ? 'Disable Video' : 'Enable Video'}
            </button>
        </div>
        {isVideoEnabled && (
          <VideoChat
            ref={videoChatRef}
            socket={socket}
            channel={activeChannel}
          />
        )}
        <ChatWindow socket={socket} key={activeChannel} />
        <MessageInput socket={socket} onSendFile={handleSendFile} />
      </div>
    </div>
  );
}

export default Chat;
