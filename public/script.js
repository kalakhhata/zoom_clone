const socket = io('/')
const videoGrid = document.getElementById('video-grid')
const myVideo = document.createElement('video')
myVideo.muted = true

let myStream
const peers = {}

navigator.mediaDevices.getUserMedia({
  video: true,
  audio: true
}).then(stream => {
  myStream = stream
  addVideoStream(myVideo, stream)

  socket.emit('join-room', ROOM_ID)
})

/* ============================
   NEW USER → CALL EXISTING USERS
   ============================ */
socket.on('all-users', users => {
  users.forEach(userId => {
    const peer = createPeer(userId)
    peers[userId] = peer
  })
})

/* ============================
   EXISTING USER → RECEIVE OFFER
   ============================ */
socket.on('user-joined', payload => {
  const peer = addPeer(payload.signal, payload.callerId)
  peers[payload.callerId] = peer
})

/* ============================
   CALLER → RECEIVE ANSWER
   ============================ */
socket.on('receiving-answer', payload => {
  peers[payload.id].setRemoteDescription(payload.signal)
})

/* ============================
   PEER CREATION
   ============================ */
function createPeer(userId) {
  const peer = new RTCPeerConnection({
    iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
  })

  myStream.getTracks().forEach(track => {
    peer.addTrack(track, myStream)
  })

  peer.onicecandidate = e => {
    if (e.candidate) {
      socket.emit('sending-offer', {
        userToSignal: userId,
        signal: peer.localDescription
      })
    }
  }

  peer.ontrack = e => {
    const video = document.createElement('video')
    addVideoStream(video, e.streams[0])
  }

  peer.createOffer().then(offer => {
    peer.setLocalDescription(offer)
  })

  return peer
}

/* ============================
   ANSWER PEER
   ============================ */
function addPeer(incomingOffer, callerId) {
  const peer = new RTCPeerConnection({
    iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
  })

  myStream.getTracks().forEach(track => {
    peer.addTrack(track, myStream)
  })

  peer.ontrack = e => {
    const video = document.createElement('video')
    addVideoStream(video, e.streams[0])
  }

  peer.onicecandidate = e => {
    if (e.candidate) {
      socket.emit('returning-answer', {
        signal: peer.localDescription,
        callerId
      })
    }
  }

  peer.setRemoteDescription(incomingOffer)
    .then(() => peer.createAnswer())
    .then(answer => peer.setLocalDescription(answer))

  return peer
}

/* ============================
   VIDEO HELPER
   ============================ */
function addVideoStream(video, stream) {
  video.srcObject = stream
  video.addEventListener('loadedmetadata', () => {
    video.play()
  })
  videoGrid.append(video)
}
