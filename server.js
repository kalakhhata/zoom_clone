const express = require('express')
const app = express()
const server = require('http').Server(app)
const io = require('socket.io')(server)
const { v4: uuidV4 } = require('uuid')

app.set('view engine', 'ejs')
app.use(express.static('public'))

app.get('/', (req, res) => {
  res.redirect(`/${uuidV4()}`)
})

app.get('/:room', (req, res) => {
  res.render('room', { roomId: req.params.room })
})

io.on('connection', socket => {
  socket.on('join-room', roomId => {
    const room = io.sockets.adapter.rooms.get(roomId)
    const users = room ? Array.from(room) : []

    socket.join(roomId)

    // send existing users to the NEW user
    socket.emit('all-users', users)

    socket.on('sending-offer', payload => {
      io.to(payload.userToSignal).emit('user-joined', {
        signal: payload.signal,
        callerId: socket.id
      })
    })

    socket.on('returning-answer', payload => {
      io.to(payload.callerId).emit('receiving-answer', {
        signal: payload.signal,
        id: socket.id
      })
    })

    socket.on('disconnect', () => {
      socket.to(roomId).emit('user-disconnected', socket.id)
    })
  })
})


server.listen(3000, () => {
  console.log('Server running on http://localhost:3000')
})
