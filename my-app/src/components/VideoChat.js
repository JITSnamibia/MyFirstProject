import React, { useRef, useState, useEffect, useCallback, forwardRef, useImperativeHandle } from 'react';

const configuration = {
  iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
};
const CHUNK_SIZE = 16384; // 16KB

const VideoChat = forwardRef(({ socket, channel }, ref) => {
  const localVideoRef = useRef(null);
  const localStream = useRef(null);
  const peerConnections = useRef({});
  const dataChannels = useRef({});
  const fileReceivingData = useRef({}); // { fileId: { metadata, receivedSize, chunks } }

  const [remoteStreams, setRemoteStreams] = useState({});

  useImperativeHandle(ref, () => ({
    sendFile: (file) => {
      const fileId = `${Date.now()}-${file.name}`;
      const metadata = {
        name: file.name,
        size: file.size,
        type: file.type,
        fileId,
      };

      // Announce file transfer via chat message
      socket.emit('chat message', {
        type: 'file_announcement',
        text: `You started sharing a file: ${file.name}`,
        file: metadata,
      });

      const reader = new FileReader();
      reader.onload = (e) => {
        const buffer = e.target.result;
        Object.values(dataChannels.current).forEach(dc => {
          if (dc.readyState === 'open') {
            dc.send(JSON.stringify({ type: 'file_start', ...metadata }));
            let offset = 0;
            while (offset < buffer.byteLength) {
              const chunk = buffer.slice(offset, offset + CHUNK_SIZE);
              dc.send(chunk);
              offset += chunk.byteLength;
            }
            dc.send(JSON.stringify({ type: 'file_end', fileId }));
          }
        });
      };
      reader.readAsArrayBuffer(file);
    }
  }));

  const handleDataChannelMessage = (e, peerId) => {
      if (typeof e.data === 'string') {
          const msg = JSON.parse(e.data);
          if(msg.type === 'file_start'){
              fileReceivingData.current[msg.fileId] = {
                  metadata: { name: msg.name, size: msg.size, type: msg.type, fileId: msg.fileId },
                  receivedSize: 0,
                  chunks: []
              };
          } else if(msg.type === 'file_end'){
              const fileData = fileReceivingData.current[msg.fileId];
              if(fileData){
                  const receivedFile = new Blob(fileData.chunks, { type: fileData.metadata.type });
                  socket.emit('chat message', {
                      type: 'file_received',
                      file: { ...fileData.metadata, blobUrl: URL.createObjectURL(receivedFile) },
                      text: `You received a file: ${fileData.metadata.name}`,
                  });
                  delete fileReceivingData.current[msg.fileId];
              }
          }
      } else {
          // It's a file chunk
          const fileId = Object.keys(fileReceivingData.current).find(id => !fileReceivingData.current[id].completed);
          if(fileId){
              const fileData = fileReceivingData.current[fileId];
              fileData.chunks.push(e.data);
              fileData.receivedSize += e.data.byteLength;
          }
      }
  }

  const createPeerConnection = useCallback((peerId, initiator = false) => {
    try {
      const pc = new RTCPeerConnection(configuration);

      const dc = pc.createDataChannel('file-sharing');
      dc.onopen = () => console.log(`Data channel with ${peerId} is open.`);
      dataChannels.current[peerId] = dc;

      pc.ondatachannel = (event) => {
          const receivingDc = event.channel;
          receivingDc.onmessage = (e) => handleDataChannelMessage(e, peerId);
      };

      pc.onicecandidate = (event) => {
        if (event.candidate) socket.emit('webrtc-ice-candidate', { candidate: event.candidate, to: peerId });
      };

      pc.ontrack = (event) => setRemoteStreams(prev => ({ ...prev, [peerId]: event.streams[0] }));

      pc.oniceconnectionstatechange = () => {
          if(pc.iceConnectionState === 'disconnected' || pc.iceConnectionState === 'closed' || pc.iceConnectionState === 'failed') cleanupConnection(peerId);
      }

      if (localStream.current) localStream.current.getTracks().forEach(track => pc.addTrack(track, localStream.current));

      peerConnections.current[peerId] = pc;

      if (initiator) {
        pc.createOffer()
          .then(offer => pc.setLocalDescription(offer))
          .then(() => socket.emit('webrtc-offer', { sdp: pc.localDescription, to: peerId }));
      }
    } catch (error) {
      console.error("Failed to create peer connection", error);
    }
  }, [socket]);

  const cleanupConnection = useCallback((peerId) => {
    if (peerConnections.current[peerId]) {
      peerConnections.current[peerId].close();
      delete peerConnections.current[peerId];
    }
    if (dataChannels.current[peerId]){
        delete dataChannels.current[peerId];
    }
    setRemoteStreams(prev => {
      const newStreams = { ...prev };
      delete newStreams[peerId];
      return newStreams;
    });
  }, []);

  useEffect(() => {
    const start = async () => {
      try {
        localStream.current = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        if (localVideoRef.current) localVideoRef.current.srcObject = localStream.current;
        socket.emit('video-chat-join');
      } catch (error) {
        console.error("Error accessing media devices.", error);
      }
    };
    start();

    const handleExistingUsers = (otherUsers) => otherUsers.forEach(peerId => createPeerConnection(peerId, true));
    const handleOffer = async ({ sdp, from }) => {
      const pc = createPeerConnection(from, false);
      if (pc) {
        await pc.setRemoteDescription(new RTCSessionDescription(sdp));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        socket.emit('webrtc-answer', { sdp: answer, to: from });
      }
    };
    const handleAnswer = async ({ sdp, from }) => {
      const pc = peerConnections.current[from];
      if (pc) await pc.setRemoteDescription(new RTCSessionDescription(sdp));
    };
    const handleIceCandidate = ({ candidate, from }) => {
      const pc = peerConnections.current[from];
      if (pc && candidate) pc.addIceCandidate(new RTCIceCandidate(candidate)).catch(e => console.error(e));
    };

    socket.on('existing-users-in-room', handleExistingUsers);
    socket.on('webrtc-offer', handleOffer);
    socket.on('webrtc-answer', handleAnswer);
    socket.on('webrtc-ice-candidate', handleIceCandidate);
    socket.on('user-left', cleanupConnection);

    return () => {
      socket.emit('video-chat-leave');
      if (localStream.current) localStream.current.getTracks().forEach(track => track.stop());
      Object.values(peerConnections.current).forEach(pc => pc.close());
      socket.off('existing-users-in-room');
      socket.off('webrtc-offer');
      socket.off('webrtc-answer');
      socket.off('webrtc-ice-candidate');
      socket.off('user-left');
    };
  }, [socket, channel, createPeerConnection, cleanupConnection]);

  return (
    <div className="video-chat-container group-call">
      <div className="video-feeds">
        <div className="video-wrapper"><video ref={localVideoRef} autoPlay playsInline muted /><p>You</p></div>
        {Object.entries(remoteStreams).map(([peerId, stream]) => (
          <div className="video-wrapper" key={peerId}>
            <video autoPlay playsInline ref={video => { if (video && video.srcObject !== stream) video.srcObject = stream; }} />
            <p>User {peerId.substring(0, 5)}</p>
          </div>
        ))}
      </div>
    </div>
  );
});

export default VideoChat;
