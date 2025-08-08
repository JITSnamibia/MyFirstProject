import React, { useState, useEffect, useRef } from 'react';
import EmojiPicker from 'emoji-picker-react';

function ChatWindow({ socket }) {
  const [messages, setMessages] = useState([]);
  const [pickerMessageId, setPickerMessageId] = useState(null);
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });

  useEffect(scrollToBottom, [messages]);

  useEffect(() => {
    if (!socket) return;

    const messageListener = (msg) => {
      const newMessage = { ...msg, reactions: msg.reactions || {} };
      setMessages((prevMessages) => [...prevMessages, newMessage]);
    };

    const reactionListener = ({ messageId, emoji, username }) => {
      setMessages(prevMessages =>
        prevMessages.map(msg => {
          if (msg.id === messageId) {
            const newReactions = { ...msg.reactions };
            if (!newReactions[emoji]) newReactions[emoji] = [];

            if (newReactions[emoji].includes(username)) {
              newReactions[emoji] = newReactions[emoji].filter(u => u !== username);
              if (newReactions[emoji].length === 0) delete newReactions[emoji];
            } else {
              newReactions[emoji].push(username);
            }
            return { ...msg, reactions: newReactions };
          }
          return msg;
        })
      );
    };

    socket.on('chat message', messageListener);
    socket.on('message-reacted', reactionListener);

    return () => {
      socket.off('chat message', messageListener);
      socket.off('message-reacted', reactionListener);
    };
  }, [socket]);

  const handleEmojiClick = (emojiObject) => {
    if (pickerMessageId) {
      socket.emit('react-to-message', { messageId: pickerMessageId, emoji: emojiObject.emoji });
      setPickerMessageId(null);
    }
  };

  const handleReactionClick = (messageId, emoji) => {
      socket.emit('react-to-message', { messageId, emoji });
  };

  const renderMessageContent = (msg) => {
    if (msg.type === 'file_received' && msg.file) {
      return (
        <div className="file-message">
          <span>{msg.text}</span>
          <a href={msg.file.blobUrl} download={msg.file.name} className="download-button">
            Download {msg.file.name}
          </a>
        </div>
      );
    }
    if (msg.type === 'file_announcement' && msg.file) {
      return <i>{msg.text}</i>
    }
    return msg.text;
  };

  return (
    <div className="chat-window">
      {pickerMessageId && (
        <div className="emoji-picker-container" onMouseLeave={() => setPickerMessageId(null)}>
          <EmojiPicker onEmojiClick={handleEmojiClick} />
        </div>
      )}
      {messages.map((msg) => (
        <div key={msg.id} className={`message ${msg.user === 'System' ? 'system-message' : ''}`}>
          <div className="message-header">
            <span className="message-user">{msg.user}</span>
            <span className="message-timestamp">{msg.timestamp}</span>
            {msg.user !== 'System' && (
              <button className="add-reaction-button" onClick={() => setPickerMessageId(pickerMessageId === msg.id ? null : msg.id)}>
                😊
              </button>
            )}
          </div>
          <p className="message-text">{renderMessageContent(msg)}</p>
          <div className="reactions">
            {Object.entries(msg.reactions || {}).map(([emoji, users]) => (
              users.length > 0 && (
                <div key={emoji} className="reaction" onClick={() => handleReactionClick(msg.id, emoji)} title={users.join(', ')}>
                  {emoji} {users.length}
                </div>
              )
            ))}
          </div>
        </div>
      ))}
      <div ref={messagesEndRef} />
    </div>
  );
}

export default ChatWindow;
