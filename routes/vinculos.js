const express = require('express');
const router = express.Router();
const db = require('../config/database');
const { autenticar } = require('../config/jwt');

// ===== LISTAR VÍNCULOS ATIVOS =====
router.get('/', autenticar, async (req, res) => {
    try {
        const [vinculos] = await db.execute(`
            SELECT v.*, 
                   m.nome as motorista_nome, 
                   m.bi as motorista_bi,
                   m.telefone as motorista_telefone,
                   c.marca as carro_marca, 
                   c.modelo as carro_modelo, 
                   c.placa as carro_placa,
                   c.cor as carro_cor,
                   c.ano as carro_ano
            FROM vinculacoes v
            JOIN motoristas m ON v.motorista_id = m.id
            JOIN carros c ON v.carro_id = c.id
            WHERE v.status = 'ativo'
            ORDER BY v.data_inicio DESC
        `);
        
        res.json(vinculos);
    } catch (error) {
        console.error('Erro ao carregar vínculos:', error);
        res.status(500).json({ erro: 'Erro ao carregar vínculos' });
    }
});

// ===== LISTAR TODOS OS VÍNCULOS (ativos e inativos) =====
router.get('/todos', autenticar, async (req, res) => {
    try {
        const [vinculos] = await db.execute(`
            SELECT v.*, 
                   m.nome as motorista_nome, 
                   m.bi as motorista_bi,
                   c.marca as carro_marca, 
                   c.modelo as carro_modelo, 
                   c.placa as carro_placa
            FROM vinculacoes v
            JOIN motoristas m ON v.motorista_id = m.id
            JOIN carros c ON v.carro_id = c.id
            ORDER BY v.criado_em DESC
        `);
        
        res.json(vinculos);
    } catch (error) {
        console.error('Erro ao carregar vínculos:', error);
        res.status(500).json({ erro: 'Erro ao carregar vínculos' });
    }
});

// ===== CRIAR VÍNCULO =====
router.post('/', autenticar, async (req, res) => {
    try {
        const { motoristaId, carroId, dataInicio } = req.body;
        
        if (!motoristaId || !carroId) {
            return res.status(400).json({ 
                erro: 'Motorista e carro são obrigatórios' 
            });
        }
        
        // Verificar se motorista existe
        const [motorista] = await db.execute(
            'SELECT id, nome FROM motoristas WHERE id = ?', 
            [motoristaId]
        );
        
        if (motorista.length === 0) {
            return res.status(404).json({ erro: 'Motorista não encontrado' });
        }
        
        // Verificar se carro existe
        const [carro] = await db.execute(
            'SELECT id, placa FROM carros WHERE id = ?', 
            [carroId]
        );
        
        if (carro.length === 0) {
            return res.status(404).json({ erro: 'Carro não encontrado' });
        }
        
        // Verificar se motorista já tem vínculo ativo
        const [vinculoMotorista] = await db.execute(
            'SELECT id FROM vinculacoes WHERE motorista_id = ? AND status = "ativo"',
            [motoristaId]
        );
        
        if (vinculoMotorista.length > 0) {
            return res.status(400).json({ 
                erro: 'Motorista já possui um vínculo ativo' 
            });
        }
        
        // Verificar se carro já tem vínculo ativo
        const [vinculoCarro] = await db.execute(
            'SELECT id FROM vinculacoes WHERE carro_id = ? AND status = "ativo"',
            [carroId]
        );
        
        if (vinculoCarro.length > 0) {
            return res.status(400).json({ 
                erro: 'Carro já possui um vínculo ativo' 
            });
        }
        
        // Verificar se motorista e carro estão disponíveis
        const [motoristaStatus] = await db.execute(
            'SELECT status FROM motoristas WHERE id = ?',
            [motoristaId]
        );
        
        const [carroStatus] = await db.execute(
            'SELECT status FROM carros WHERE id = ?',
            [carroId]
        );
        
        // Criar novo vínculo
        const data = dataInicio || new Date().toISOString().split('T')[0];
        
        const [result] = await db.execute(
            `INSERT INTO vinculacoes 
             (motorista_id, carro_id, data_inicio, status) 
             VALUES (?, ?, ?, 'ativo')`,
            [motoristaId, carroId, data]
        );
        
        // Atualizar status do motorista para online
        await db.execute(
            'UPDATE motoristas SET status = "online" WHERE id = ?',
            [motoristaId]
        );
        
        // Atualizar status do carro para ocupado
        await db.execute(
            'UPDATE carros SET status = "ocupado" WHERE id = ?',
            [carroId]
        );
        
        console.log('✅ Vínculo criado:', result.insertId);
        
        res.json({ 
            success: true, 
            id: result.insertId,
            message: 'Vínculo realizado com sucesso' 
        });
        
    } catch (error) {
        console.error('Erro ao criar vínculo:', error);
        res.status(500).json({ erro: 'Erro ao criar vínculo' });
    }
});

// ===== FINALIZAR VÍNCULO =====
router.put('/:id/finalizar', autenticar, async (req, res) => {
    try {
        const { id } = req.params;
        const { dataFim } = req.body;
        
        // Buscar o vínculo para saber motorista e carro
        const [vinculo] = await db.execute(
            'SELECT motorista_id, carro_id FROM vinculacoes WHERE id = ?',
            [id]
        );
        
        if (vinculo.length === 0) {
            return res.status(404).json({ erro: 'Vínculo não encontrado' });
        }
        
        // Atualizar vínculo para inativo
        await db.execute(
            `UPDATE vinculacoes 
             SET status = 'inativo', data_fim = ? 
             WHERE id = ?`,
            [dataFim || new Date().toISOString().split('T')[0], id]
        );
        
        // Atualizar status do motorista para offline
        await db.execute(
            'UPDATE motoristas SET status = "offline" WHERE id = ?',
            [vinculo[0].motorista_id]
        );
        
        // Atualizar status do carro para disponivel
        await db.execute(
            'UPDATE carros SET status = "disponivel" WHERE id = ?',
            [vinculo[0].carro_id]
        );
        
        res.json({ 
            success: true, 
            message: 'Vínculo finalizado com sucesso' 
        });
        
    } catch (error) {
        console.error('Erro ao finalizar vínculo:', error);
        res.status(500).json({ erro: 'Erro ao finalizar vínculo' });
    }
});

// ===== VERIFICAR DISPONIBILIDADE =====
router.get('/verificar/:motoristaId/:carroId', autenticar, async (req, res) => {
    try {
        const { motoristaId, carroId } = req.params;
        
        // Verificar motorista
        const [motorista] = await db.execute(
            'SELECT id FROM vinculacoes WHERE motorista_id = ? AND status = "ativo"',
            [motoristaId]
        );
        
        // Verificar carro
        const [carro] = await db.execute(
            'SELECT id FROM vinculacoes WHERE carro_id = ? AND status = "ativo"',
            [carroId]
        );
        
        // Verificar status do motorista
        const [motoristaStatus] = await db.execute(
            'SELECT status FROM motoristas WHERE id = ?',
            [motoristaId]
        );
        
        // Verificar status do carro
        const [carroStatus] = await db.execute(
            'SELECT status FROM carros WHERE id = ?',
            [carroId]
        );
        
        res.json({
            motoristaDisponivel: motorista.length === 0,
            carroDisponivel: carro.length === 0,
            motoristaOnline: motoristaStatus[0]?.status === 'online',
            carroDisponivelStatus: carroStatus[0]?.status === 'disponivel'
        });
        
    } catch (error) {
        console.error('Erro ao verificar disponibilidade:', error);
        res.status(500).json({ erro: 'Erro ao verificar disponibilidade' });
    }
});

module.exports = router;