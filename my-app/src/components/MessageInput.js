import React, { useState } from 'react';

import React, { useState, useRef } from 'react';

function MessageInput({ socket, onSendFile }) {
  const [message, setMessage] = useState('');
  const fileInputRef = useRef(null);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (message.trim() && socket) {
      socket.emit('chat message', { text: message });
      setMessage('');
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file && onSendFile) {
      onSendFile(file);
    }
    // Reset file input
    e.target.value = null;
  };

  const handleFileButtonClick = () => {
    fileInputRef.current.click();
  };

  return (
    <form onSubmit={handleSubmit} className="message-input-form">
      <button type="button" onClick={handleFileButtonClick} className="file-button">📎</button>
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        style={{ display: 'none' }}
      />
      <input
        type="text"
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        placeholder="Type a message..."
      />
      <button type="submit">Send</button>
    </form>
  );
}

export default MessageInput;
