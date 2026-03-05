const express = require('express');
const path = require('path');
const cors = require('cors');
const http = require('http');
const socketIo = require('socket.io');
require('dotenv').config();

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"]
    }
});

// Middleware
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Servir arquivos estáticos
app.use('/uploads', express.static(path.join(__dirname, 'public/uploads')));
app.use(express.static(path.join(__dirname, 'public')));

// Rotas
const authRoutes = require('./routes/auth');
const motoristaRoutes = require('./routes/motoristas');
const carroRoutes = require('./routes/carros');
const vinculoRoutes = require('./routes/vinculos');
const apiRoutes = require('./routes/api'); // manter para compatibilidade

app.use('/api/auth', authRoutes);
app.use('/api/motoristas', motoristaRoutes);
app.use('/api/carros', carroRoutes);
app.use('/api/vinculos', vinculoRoutes);
app.use('/api', apiRoutes);

// Rota de teste
app.get('/api/test', (req, res) => {
    res.json({ 
        message: '✅ API funcionando!',
        timestamp: new Date()
    });
});

// Rota para status do servidor
app.get('/api/status', (req, res) => {
    res.json({ 
        status: 'online',
        timestamp: new Date(),
        uptime: process.uptime()
    });
});

// Socket.IO
io.on('connection', (socket) => {
    console.log('✅ Cliente conectado:', socket.id);
    
    socket.on('atualizar-localizacao', (dados) => {
        const { motorista_id, latitude, longitude, corrida_id } = dados;
        
        if (corrida_id) {
            io.emit(`localizacao-motorista-${corrida_id}`, {
                motorista_id,
                latitude,
                longitude,
                timestamp: new Date()
            });
        }
    });
    
    socket.on('rastrear-corrida', (corrida_id) => {
        socket.join(`corrida-${corrida_id}`);
    });
    
    socket.on('disconnect', () => {
        console.log('❌ Cliente desconectado:', socket.id);
    });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 Servidor rodando em http://localhost:${PORT}`);
    console.log(`📱 API disponível em http://localhost:${PORT}/api`);
});

// Graceful shutdown
process.on('SIGINT', () => {
    console.log('🛑 Servidor encerrando...');
    server.close(() => {
        console.log('✅ Servidor encerrado');
        process.exit(0);
    });
});