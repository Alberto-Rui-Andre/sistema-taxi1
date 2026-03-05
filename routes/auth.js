const express = require('express');
const router = express.Router();
const db = require('../config/database');
const { gerarToken, verificarToken } = require('../config/jwt');

// ===== LOGIN =====
router.post('/login', async (req, res) => {
    try {
        const { email, senha } = req.body;
        
        if (!email || !senha) {
            return res.status(400).json({ success: false, erro: 'Email e senha são obrigatórios' });
        }

        console.log('🔍 Tentando login:', email);

        // Verificar admin
        const [admins] = await db.execute('SELECT * FROM admin WHERE email = ?', [email]);
        if (admins.length > 0) {
            const admin = admins[0];
            if (senha === admin.senha) {
                const token = gerarToken({ 
                    id: admin.id, 
                    tipo: 'admin',
                    email: admin.email 
                });

                return res.json({
                    success: true,
                    token,
                    tipo: 'admin',
                    usuario: {
                        id: admin.id,
                        nome: admin.nome,
                        email: admin.email
                    }
                });
            }
        }

        // Verificar motoristas
        const [motoristas] = await db.execute('SELECT * FROM motoristas WHERE email = ?', [email]);
        if (motoristas.length > 0) {
            const motorista = motoristas[0];
            if (senha === motorista.senha) {
                const token = gerarToken({ 
                    id: motorista.id, 
                    tipo: 'motorista',
                    email: motorista.email 
                });

                return res.json({
                    success: true,
                    token,
                    tipo: 'motorista',
                    usuario: {
                        id: motorista.id,
                        nome: motorista.nome,
                        email: motorista.email,
                        telefone: motorista.telefone
                    }
                });
            }
        }

        // Verificar passageiros
        const [passageiros] = await db.execute('SELECT * FROM passageiros WHERE email = ?', [email]);
        if (passageiros.length > 0) {
            const passageiro = passageiros[0];
            if (senha === passageiro.senha) {
                const token = gerarToken({ 
                    id: passageiro.id, 
                    tipo: 'passageiro',
                    email: passageiro.email 
                });

                return res.json({
                    success: true,
                    token,
                    tipo: 'passageiro',
                    usuario: {
                        id: passageiro.id,
                        nome: passageiro.nome,
                        email: passageiro.email,
                        telefone: passageiro.telefone
                    }
                });
            }
        }

        console.log('❌ Credenciais inválidas');
        res.status(401).json({ success: false, erro: 'Email ou senha incorretos' });

    } catch (error) {
        console.error('❌ Erro no login:', error);
        res.status(500).json({ success: false, erro: 'Erro interno do servidor' });
    }
});

// ===== CADASTRO DE PASSAGEIRO =====
router.post('/cadastro/passageiro', async (req, res) => {
    try {
        const { nome, email, telefone, endereco, senha } = req.body;

        if (!nome || !email || !telefone || !endereco || !senha) {
            return res.status(400).json({ success: false, erro: 'Todos os campos são obrigatórios' });
        }

        // Verificar se email já existe
        const [existentes] = await db.execute('SELECT id FROM passageiros WHERE email = ?', [email]);
        if (existentes.length > 0) {
            return res.status(400).json({ success: false, erro: 'Email já cadastrado' });
        }

        // Inserir no banco
        const [result] = await db.execute(
            `INSERT INTO passageiros (nome, email, telefone, endereco, senha, criado_em) 
             VALUES (?, ?, ?, ?, ?, NOW())`,
            [nome, email, telefone, endereco, senha]
        );

        console.log('✅ Passageiro cadastrado com ID:', result.insertId);

        // Buscar usuário criado
        const [novoUsuario] = await db.execute(
            'SELECT id, nome, email, telefone, endereco FROM passageiros WHERE id = ?',
            [result.insertId]
        );

        // Gerar token
        const token = gerarToken({ 
            id: result.insertId, 
            tipo: 'passageiro', 
            email 
        });

        res.status(201).json({
            success: true,
            mensagem: 'Passageiro cadastrado com sucesso!',
            token,
            tipo: 'passageiro',
            usuario: novoUsuario[0]
        });

    } catch (error) {
        console.error('❌ Erro no cadastro:', error);
        res.status(500).json({ success: false, erro: 'Erro interno do servidor' });
    }
});

// ===== VERIFICAR TOKEN =====
router.post('/verificar', async (req, res) => {
    try {
        const { token } = req.body;
        
        if (!token) {
            return res.json({ valido: false });
        }

        const decoded = verificarToken(token);
        
        if (!decoded) {
            return res.json({ valido: false });
        }

        // Verificar se usuário ainda existe no banco
        let tabela;
        if (decoded.tipo === 'admin') tabela = 'admin';
        else if (decoded.tipo === 'motorista') tabela = 'motoristas';
        else if (decoded.tipo === 'passageiro') tabela = 'passageiros';
        else return res.json({ valido: false });

        const [usuarios] = await db.execute(
            `SELECT id, nome, email FROM ${tabela} WHERE id = ?`,
            [decoded.id]
        );

        if (usuarios.length === 0) {
            return res.json({ valido: false });
        }

        res.json({ 
            valido: true, 
            tipo: decoded.tipo,
            usuario: usuarios[0]
        });

    } catch (error) {
        console.error('Erro ao verificar token:', error);
        res.json({ valido: false });
    }
});

module.exports = router;