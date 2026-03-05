const jwt = require('jsonwebtoken');
require('dotenv').config();

const JWT_SECRET = process.env.JWT_SECRET || 'moxico_taxi_secret_2024';

module.exports = {
    JWT_SECRET,
    
    // Função para gerar token
    gerarToken: (usuario) => {
        return jwt.sign(
            { 
                id: usuario.id, 
                tipo: usuario.tipo,
                email: usuario.email 
            }, 
            JWT_SECRET,
            { expiresIn: '7d' }
        );
    },
    
    // Função para verificar token
    verificarToken: (token) => {
        try {
            return jwt.verify(token, JWT_SECRET);
        } catch (error) {
            return null;
        }
    },
    
    // Middleware de autenticação
    autenticar: (req, res, next) => {
        const token = req.headers.authorization?.split(' ')[1];
        
        if (!token) {
            return res.status(401).json({ erro: 'Token não fornecido' });
        }
        
        try {
            const decoded = jwt.verify(token, JWT_SECRET);
            req.usuario = decoded;
            next();
        } catch (error) {
            return res.status(401).json({ erro: 'Token inválido' });
        }
    }
};