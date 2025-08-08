const express = require('express');
const http = require('http');
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*", // For development, allow all origins
  }
});

const users = {}; // Store users in memory -> { socketId: { username } }

io.on('connection', (socket) => {
  console.log('A user connected:', socket.id);

  socket.on('login', ({ username }) => {
    console.log(`User ${username} logged in with socket id ${socket.id}`);
    users[socket.id] = { username, room: '#general' }; // Default room
    socket.join('#general');

    // Broadcast updated user list to all clients
    io.emit('users', Object.keys(users).map(id => ({ id, name: users[id].username })));

    // Welcome message to the user
    socket.emit('chat message', {
        id: Date.now(),
        user: 'System',
        text: `Welcome to the #general channel!`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    });
  });

  socket.on('disconnect', () => {
    const user = users[socket.id];
    if (user) {
        console.log(`User ${user.username} disconnected`);
        socket.to(user.room).emit('user-left', socket.id);
        delete users[socket.id];
        io.emit('users', Object.keys(users).map(id => ({ id, name: users[id].username })));
    }
  });

  socket.on('join-room', (room) => {
    const user = users[socket.id];
    if (user && user.room !== room) {
      socket.leave(user.room);
      socket.to(user.room).emit('user-left', socket.id);

      user.room = room;
      socket.join(room);

      socket.emit('chat message', {
        id: Date.now(),
        user: 'System',
        text: `You have joined the ${room} channel.`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      });
    }
  });

  socket.on('video-chat-join', () => {
    const user = users[socket.id];
    if (user) {
      const otherUsers = Object.keys(users).filter(id => id !== socket.id && users[id].room === user.room);
      socket.emit('existing-users-in-room', otherUsers);
    }
  });

  socket.on('video-chat-leave', () => {
      const user = users[socket.id];
      if(user){
          socket.to(user.room).emit('user-left', socket.id);
      }
  });

  socket.on('react-to-message', ({ messageId, emoji }) => {
    const user = users[socket.id];
    if (user) {
      io.to(user.room).emit('message-reacted', {
        messageId,
        emoji,
        username: user.username,
      });
    }
  });

  socket.on('chat message', ({ text }) => {
    const user = users[socket.id];
    if (user) {
      io.to(user.room).emit('chat message', {
        id: Date.now(),
        user: user.username,
        text: text,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      });
    }
  });

  // WebRTC Signaling
  socket.on('webrtc-offer', (data) => {
    // Forward the offer to the other user
    socket.to(data.to).emit('webrtc-offer', { sdp: data.sdp, from: socket.id });
  });

  socket.on('webrtc-answer', (data) => {
    // Forward the answer to the other user
    socket.to(data.to).emit('webrtc-answer', { sdp: data.sdp, from: socket.id });
  });

  socket.on('webrtc-ice-candidate', (data) => {
    // Forward the ICE candidate to the other user
    socket.to(data.to).emit('webrtc-ice-candidate', { candidate: data.candidate, from: socket.id });
  });
});

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});
