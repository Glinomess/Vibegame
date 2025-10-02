// Simple MVP server for testing
const express = require('express');
const cors = require('cors');
const { createServer } = require('http');
const { Server } = require('socket.io');

const app = express();
const server = createServer(app);
const io = new Server(server, {
  cors: {
    origin: "http://localhost:5173",
    methods: ["GET", "POST"]
  }
});

// Middleware
app.use(cors());
app.use(express.json());

// Health check
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    timestamp: new Date().toISOString(),
    message: 'MVP Server is running'
  });
});

// Basic room endpoints
app.post('/api/rooms', (req, res) => {
  const roomId = Math.random().toString(36).substr(2, 9);
  const code = Math.random().toString(36).substr(2, 6).toUpperCase();
  
  res.json({
    id: roomId,
    code: code,
    locale: 'ru'
  });
});

app.post('/api/rooms/:roomId/join', (req, res) => {
  const { name, role, teamName } = req.body;
  const { roomId } = req.params;
  
  res.json({
    membershipId: Math.random().toString(36).substr(2, 9),
    me: {
      id: Math.random().toString(36).substr(2, 9),
      name: name,
      role: role,
      teamId: teamName ? Math.random().toString(36).substr(2, 9) : null
    },
    room: {
      id: roomId,
      code: Math.random().toString(36).substr(2, 6).toUpperCase(),
      status: 'LOBBY',
      locale: 'ru',
      members: [],
      teams: []
    }
  });
});

// Basic pack endpoints
app.get('/api/pack-catalog', (req, res) => {
  res.json({
    packs: [
      {
        id: 'pack1',
        packId: 'pack1',
        name: 'Тестовый пак 1',
        description: 'Пак для тестирования MVP',
        locale: 'ru',
        category: 'general',
        difficulty: 1,
        tags: ['test', 'mvp'],
        status: 'approved',
        questionCount: 10,
        rounds: [
          {
            id: 'round1',
            type: 'BLITZ',
            name: 'Блиц раунд',
            duration: 60,
            questions: []
          }
        ],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      }
    ],
    total: 1,
    pages: 1
  });
});

// Socket.IO basic setup
io.on('connection', (socket) => {
  console.log('Client connected:', socket.id);
  
  socket.on('disconnect', () => {
    console.log('Client disconnected:', socket.id);
  });
  
  // Basic room events
  socket.on('room:join', (data) => {
    console.log('Room join:', data);
    socket.join(data.roomId);
    socket.emit('room:joined', { success: true });
  });
});

const PORT = process.env.PORT || 3000;

server.listen(PORT, () => {
  console.log(`🚀 MVP Server running on port ${PORT}`);
  console.log(`📊 Health check: http://localhost:${PORT}/api/health`);
  console.log(`🎮 Frontend: http://localhost:5173`);
});

