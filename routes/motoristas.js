const express = require('express');
const router = express.Router();
const db = require('../config/database');
const { autenticar } = require('../config/jwt');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Configuração do multer para motoristas
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        let pasta = 'public/uploads/motoristas/';
        
        if (file.fieldname === 'foto') {
            pasta += 'fotos/';
        } else {
            pasta += 'documentos/';
        }
        
        if (!fs.existsSync(pasta)) {
            fs.mkdirSync(pasta, { recursive: true });
        }
        
        cb(null, pasta);
    },
    filename: (req, file, cb) => {
        const unique = Date.now() + '-' + Math.round(Math.random() * 1E9);
        const ext = path.extname(file.originalname);
        cb(null, file.fieldname + '-' + unique + ext);
    }
});

const upload = multer({ 
    storage: storage,
    limits: { fileSize: 50 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        if (file.fieldname === 'foto') {
            if (file.mimetype.startsWith('image/')) {
                cb(null, true);
            } else {
                cb(new Error('A foto deve ser uma imagem'));
            }
        } else {
            if (file.mimetype === 'application/pdf') {
                cb(null, true);
            } else {
                cb(new Error('Documento deve ser PDF'));
            }
        }
    }
});

// ===== LISTAR MOTORISTAS =====
router.get('/', autenticar, async (req, res) => {
    try {
        const [motoristas] = await db.execute(`
            SELECT m.*, 
                   c.modelo as carro_modelo, 
                   c.placa as carro_placa,
                   c.marca as carro_marca,
                   v.status as vinculo_status
            FROM motoristas m
            LEFT JOIN vinculacoes v ON m.id = v.motorista_id AND v.status = 'ativo'
            LEFT JOIN carros c ON v.carro_id = c.id
            ORDER BY m.criado_em DESC
        `);
        
        const motoristasComUrls = motoristas.map(m => ({
            ...m,
            foto_url: m.foto ? `/uploads/motoristas/fotos/${m.foto}` : null,
            doc_bi_url: m.doc_bi ? `/uploads/motoristas/documentos/${m.doc_bi}` : null,
            doc_carta_url: m.doc_carta ? `/uploads/motoristas/documentos/${m.doc_carta}` : null,
            doc_certificado_url: m.doc_certificado ? `/uploads/motoristas/documentos/${m.doc_certificado}` : null
        }));
        
        res.json(motoristasComUrls);
    } catch (error) {
        console.error('Erro ao carregar motoristas:', error);
        res.status(500).json({ erro: 'Erro ao carregar motoristas' });
    }
});

// ===== [NOVO] MOTORISTAS DISPONÍVEIS (para passageiro) =====
// Esta rota foi MOVIDA do api.js para cá e colocada ANTES de /:id
router.get('/disponiveis', async (req, res) => {
    try {
        const { lat, lng, raio = 10 } = req.query;
        
        console.log('📍 Buscando motoristas disponíveis:', { lat, lng, raio });
        
        let query = `
            SELECT 
                m.id,
                m.nome,
                m.avaliacao,
                m.foto,
                m.latitude,
                m.longitude,
                m.ultima_atualizacao,
                c.modelo as carro,
                c.placa as carro_placa,
                c.cor as carro_cor,
                c.ano as carro_ano,
                c.capacidade,
                c.ar,
                c.wifi,
                c.foto1 as carro_foto
        `;
        
        if (lat && lng) {
            query += `,
                (6371 * acos(cos(radians(?)) * cos(radians(m.latitude)) * 
                 cos(radians(m.longitude) - radians(?)) + 
                 sin(radians(?)) * sin(radians(m.latitude)))) AS distancia
            `;
        }
        
        query += `
            FROM motoristas m
            LEFT JOIN vinculacoes v ON m.id = v.motorista_id AND v.status = 'ativo'
            LEFT JOIN carros c ON v.carro_id = c.id
            WHERE m.status = 'online'
              AND m.latitude IS NOT NULL 
              AND m.longitude IS NOT NULL
        `;
        
        if (lat && lng) {
            query += ` HAVING distancia < ?`;
            query += ` ORDER BY distancia ASC`;
        } else {
            query += ` ORDER BY m.ultima_atualizacao DESC`;
        }
        
        query += ` LIMIT 20`;
        
        const params = [];
        if (lat && lng) {
            params.push(lat, lng, lat, raio);
        }
        
        const [motoristas] = await db.execute(query, params);
        
        console.log(`✅ Encontrados ${motoristas.length} motoristas disponíveis`);
        
        const motoristasComUrls = motoristas.map(m => ({
            ...m,
            foto_url: m.foto ? `/uploads/motoristas/fotos/${m.foto}` : null,
            carro_foto_url: m.carro_foto ? `/uploads/carros/fotos/${m.carro_foto}` : null,
            distancia: m.distancia ? parseFloat(m.distancia).toFixed(1) : null
        }));
        
        res.json(motoristasComUrls);
        
    } catch (error) {
        console.error('❌ Erro ao carregar motoristas disponíveis:', error);
        res.status(500).json({ erro: 'Erro ao carregar motoristas' });
    }
});

// ===== ATUALIZAR LOCALIZAÇÃO DO MOTORISTA =====
router.post('/localizacao', autenticar, async (req, res) => {
    try {
        const { motoristaId, latitude, longitude } = req.body;
        
        if (!motoristaId || !latitude || !longitude) {
            return res.status(400).json({ 
                erro: 'motoristaId, latitude e longitude são obrigatórios' 
            });
        }
        
        await db.execute(
            `UPDATE motoristas 
             SET latitude = ?, longitude = ?, ultima_atualizacao = NOW() 
             WHERE id = ?`,
            [latitude, longitude, motoristaId]
        );
        
        res.json({ success: true });
        
    } catch (error) {
        console.error('Erro ao atualizar localização:', error);
        res.status(500).json({ erro: 'Erro ao atualizar localização' });
    }
});

// ===== ATUALIZAR STATUS DO MOTORISTA =====
router.patch('/:id/status', autenticar, async (req, res) => {
    try {
        const { id } = req.params;
        const { status } = req.body;
        
        const statusValidos = ['online', 'offline', 'ocupado'];
        if (!statusValidos.includes(status)) {
            return res.status(400).json({ 
                erro: 'Status inválido. Use: online, offline ou ocupado' 
            });
        }
        
        const [motorista] = await db.execute(
            'SELECT id FROM motoristas WHERE id = ?', 
            [id]
        );
        
        if (motorista.length === 0) {
            return res.status(404).json({ erro: 'Motorista não encontrado' });
        }
        
        await db.execute(
            'UPDATE motoristas SET status = ? WHERE id = ?',
            [status, id]
        );
        
        console.log(`✅ Status do motorista ${id} atualizado para: ${status}`);
        
        res.json({ 
            success: true, 
            message: 'Status atualizado com sucesso',
            status: status 
        });
        
    } catch (error) {
        console.error('Erro ao atualizar status:', error);
        res.status(500).json({ erro: 'Erro ao atualizar status' });
    }
});

// ===== BUSCAR MOTORISTA POR ID =====
router.get('/:id', autenticar, async (req, res) => {
    try {
        const { id } = req.params;
        
        console.log(`🔍 Buscando motorista ID: ${id}`);
        
        const [motorista] = await db.execute(`
            SELECT 
                m.id,
                m.nome,
                m.email,
                m.telefone,
                m.telefone2,
                m.bi,
                m.nif,
                m.data_nasc,
                m.endereco,
                m.carteira,
                m.experiencia,
                m.emergencia_nome,
                m.emergencia_telefone,
                m.foto,
                m.doc_bi,
                m.doc_carta,
                m.doc_certificado,
                m.status,
                m.avaliacao,
                m.total_corridas,
                m.latitude,
                m.longitude,
                m.ultima_atualizacao,
                c.modelo as carro_modelo,
                c.placa as carro_placa,
                c.marca as carro_marca,
                c.cor as carro_cor
            FROM motoristas m
            LEFT JOIN vinculacoes v ON m.id = v.motorista_id AND v.status = 'ativo'
            LEFT JOIN carros c ON v.carro_id = c.id
            WHERE m.id = ?
        `, [id]);
        
        if (motorista.length === 0) {
            console.log(`❌ Motorista ID ${id} não encontrado`);
            return res.status(404).json({ erro: 'Motorista não encontrado' });
        }
        
        const m = motorista[0];
        
        const resultado = {
            ...m,
            foto_url: m.foto ? `/uploads/motoristas/fotos/${m.foto}` : null,
            doc_bi_url: m.doc_bi ? `/uploads/motoristas/documentos/${m.doc_bi}` : null,
            doc_carta_url: m.doc_carta ? `/uploads/motoristas/documentos/${m.doc_carta}` : null,
            doc_certificado_url: m.doc_certificado ? `/uploads/motoristas/documentos/${m.doc_certificado}` : null
        };
        
        console.log(`✅ Motorista ${m.nome} encontrado`);
        res.json(resultado);
        
    } catch (error) {
        console.error('❌ Erro ao buscar motorista:', error);
        res.status(500).json({ 
            erro: 'Erro ao buscar motorista',
            detalhe: error.message 
        });
    }
});

// ===== CADASTRAR MOTORISTA =====
router.post('/', autenticar, (req, res, next) => {
    upload.fields([
        { name: 'foto', maxCount: 1 },
        { name: 'docBI', maxCount: 1 },
        { name: 'docCarta', maxCount: 1 },
        { name: 'docCertificado', maxCount: 1 }
    ])(req, res, function(err) {
        if (err) {
            console.error('❌ Erro no upload:', err);
            return res.status(400).json({ 
                erro: 'Erro no upload dos ficheiros',
                detalhe: err.message 
            });
        }
        next();
    });
}, async (req, res) => {
    try {
        console.log('📥 Dados recebidos:', req.body);
        console.log('📎 Arquivos recebidos:', req.files);
        
        const { 
            nome, dataNasc, bi, nif, email, telefone, telefone2, endereco,
            carteira, experiencia, senha, emergenciaNome, emergenciaTelefone 
        } = req.body;
        
        if (!nome || !email || !telefone || !senha) {
            return res.status(400).json({ 
                erro: 'Campos obrigatórios: nome, email, telefone e senha' 
            });
        }
        
        const [existente] = await db.execute(
            'SELECT id FROM motoristas WHERE email = ?', 
            [email]
        );
        
        if (existente.length > 0) {
            return res.status(400).json({ erro: 'Email já cadastrado' });
        }
        
        const files = req.files || {};
        
        const valores = [
            nome || null, 
            dataNasc || null, 
            bi || null, 
            nif || null, 
            email, 
            telefone, 
            telefone2 || null, 
            endereco || null,
            carteira || null, 
            experiencia || null, 
            senha, 
            emergenciaNome || null, 
            emergenciaTelefone || null,
            files.foto?.[0]?.filename || null,
            files.docBI?.[0]?.filename || null,
            files.docCarta?.[0]?.filename || null,
            files.docCertificado?.[0]?.filename || null
        ];
        
        const [result] = await db.execute(
            `INSERT INTO motoristas 
            (nome, data_nasc, bi, nif, email, telefone, telefone2, endereco, 
             carteira, experiencia, senha, emergencia_nome, emergencia_telefone,
             foto, doc_bi, doc_carta, doc_certificado, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'offline')`,
            valores
        );
        
        console.log('✅ Motorista cadastrado com ID:', result.insertId);
        
        res.json({ 
            success: true, 
            id: result.insertId, 
            message: 'Motorista cadastrado com sucesso' 
        });
        
    } catch (error) {
        console.error('❌ ERRO NO SERVIDOR:', error);
        res.status(500).json({ 
            erro: 'Erro ao cadastrar motorista',
            detalhe: error.message 
        });
    }
});

// ===== ATUALIZAR MOTORISTA =====
router.put('/:id', autenticar, async (req, res) => {
    try {
        const id = req.params.id;
        const updates = req.body;
        
        if (Object.keys(updates).length === 1 && updates.status) {
            const { status } = updates;
            
            const statusValidos = ['online', 'offline', 'ocupado'];
            if (!statusValidos.includes(status)) {
                return res.status(400).json({ 
                    erro: 'Status inválido. Use: online, offline ou ocupado' 
                });
            }
            
            await db.execute(
                'UPDATE motoristas SET status = ? WHERE id = ?',
                [status, id]
            );
            
            return res.json({ 
                success: true, 
                message: 'Status atualizado com sucesso' 
            });
        }
        
        upload.fields([
            { name: 'foto', maxCount: 1 },
            { name: 'docBI', maxCount: 1 },
            { name: 'docCarta', maxCount: 1 },
            { name: 'docCertificado', maxCount: 1 }
        ])(req, res, async function(err) {
            if (err) {
                console.error('❌ Erro no upload:', err);
                return res.status(400).json({ 
                    erro: 'Erro no upload dos ficheiros',
                    detalhe: err.message 
                });
            }
            
            try {
                const { 
                    nome, dataNasc, bi, nif, email, telefone, telefone2, endereco,
                    carteira, experiencia, emergenciaNome, emergenciaTelefone 
                } = req.body;
                
                const files = req.files || {};
                
                let updates = [];
                let valores = [];
                
                if (nome) { updates.push('nome = ?'); valores.push(nome); }
                if (dataNasc) { updates.push('data_nasc = ?'); valores.push(dataNasc); }
                if (bi) { updates.push('bi = ?'); valores.push(bi); }
                if (nif) { updates.push('nif = ?'); valores.push(nif); }
                if (email) { updates.push('email = ?'); valores.push(email); }
                if (telefone) { updates.push('telefone = ?'); valores.push(telefone); }
                if (telefone2) { updates.push('telefone2 = ?'); valores.push(telefone2); }
                if (endereco) { updates.push('endereco = ?'); valores.push(endereco); }
                if (carteira) { updates.push('carteira = ?'); valores.push(carteira); }
                if (experiencia) { updates.push('experiencia = ?'); valores.push(experiencia); }
                if (emergenciaNome) { updates.push('emergencia_nome = ?'); valores.push(emergenciaNome); }
                if (emergenciaTelefone) { updates.push('emergencia_telefone = ?'); valores.push(emergenciaTelefone); }
                if (files.foto?.[0]?.filename) { updates.push('foto = ?'); valores.push(files.foto[0].filename); }
                if (files.docBI?.[0]?.filename) { updates.push('doc_bi = ?'); valores.push(files.docBI[0].filename); }
                if (files.docCarta?.[0]?.filename) { updates.push('doc_carta = ?'); valores.push(files.docCarta[0].filename); }
                if (files.docCertificado?.[0]?.filename) { updates.push('doc_certificado = ?'); valores.push(files.docCertificado[0].filename); }
                
                if (updates.length === 0) {
                    return res.status(400).json({ erro: 'Nenhum dado para atualizar' });
                }
                
                valores.push(id);
                
                await db.execute(
                    `UPDATE motoristas SET ${updates.join(', ')} WHERE id = ?`,
                    valores
                );
                
                res.json({ success: true, message: 'Motorista atualizado com sucesso' });
                
            } catch (error) {
                console.error('Erro ao atualizar motorista:', error);
                res.status(500).json({ erro: 'Erro ao atualizar motorista' });
            }
        });
        
    } catch (error) {
        console.error('Erro ao atualizar motorista:', error);
        res.status(500).json({ erro: 'Erro ao atualizar motorista' });
    }
});

// ===== BUSCAR CORRIDAS DISPONÍVEIS PARA MOTORISTA =====
router.get('/corridas/disponiveis', autenticar, async (req, res) => {
    try {
        console.log('🔍 ===== ROTA /corridas/disponiveis CHAMADA =====');
        console.log('👤 Motorista autenticado ID:', req.usuario.id);
        console.log('👤 Tipo de usuário:', req.usuario.tipo);
        
        // Primeiro, verificar quantas corridas existem no total
        const [totalCorridas] = await db.execute('SELECT COUNT(*) as total FROM corridas');
        console.log('📊 Total de corridas no banco:', totalCorridas[0].total);
        
        // Verificar corridas solicitadas (qualquer motorista_id)
        const [solicitadas] = await db.execute(
            'SELECT COUNT(*) as total FROM corridas WHERE status = "solicitada"'
        );
        console.log('📊 Corridas com status solicitada:', solicitadas[0].total);
        
        // Verificar corridas com motorista_id NULL
        const [disponiveis] = await db.execute(
            'SELECT COUNT(*) as total FROM corridas WHERE status = "solicitada" AND motorista_id IS NULL'
        );
        console.log('📊 Corridas disponíveis (motorista_id NULL):', disponiveis[0].total);
        
        // Buscar as corridas com JOIN
        const [corridas] = await db.execute(`
            SELECT 
                c.id,
                c.passageiro_id,
                c.motorista_id,
                c.origem_endereco,
                c.origem_lat,
                c.origem_lng,
                c.destino_endereco,
                c.destino_lat,
                c.destino_lng,
                c.distancia_km,
                c.tempo_estimado,
                c.valor,
                c.status,
                c.criado_em,
                p.nome as passageiro_nome,
                p.telefone as passageiro_telefone,
                p.avaliacao as passageiro_avaliacao
            FROM corridas c
            INNER JOIN passageiros p ON c.passageiro_id = p.id
            WHERE c.status = 'solicitada'
              AND c.motorista_id IS NULL
            ORDER BY c.criado_em DESC
        `);
        
        console.log(`✅ Corridas encontradas pela query: ${corridas.length}`);
        
        if (corridas.length > 0) {
            console.log('📋 Primeira corrida:', {
                id: corridas[0].id,
                passageiro: corridas[0].passageiro_nome,
                origem: corridas[0].origem_endereco,
                destino: corridas[0].destino_endereco
            });
        } else {
            console.log('❌ NENHUMA corrida encontrada pela query');
            
            // Debug: mostrar todas as corridas solicitadas (mesmo com motorista_id)
            const [todasSolicitadas] = await db.execute(`
                SELECT id, motorista_id, status 
                FROM corridas 
                WHERE status = 'solicitada'
            `);
            console.log('📋 Todas corridas solicitadas (incluindo com motorista_id):', todasSolicitadas);
        }
        
        res.json(corridas);
        
    } catch (error) {
        console.error('❌ ERRO NA ROTA:', error);
        res.status(500).json({ 
            erro: 'Erro ao buscar corridas',
            detalhe: error.message 
        });
    }
});

// ===== ACEITAR CORRIDA (motorista) =====
router.post('/corridas/:id/aceitar', autenticar, async (req, res) => {
    try {
        const { id } = req.params;
        const { motorista_id } = req.body;
        
        console.log('🚀 Rota /corridas/:id/aceitar chamada');
        console.log('📦 ID da corrida:', id);
        console.log('👤 Motorista ID:', motorista_id);
        console.log('👤 Usuário autenticado:', req.usuario);
        
        if (!motorista_id) {
            return res.status(400).json({ 
                success: false,
                erro: 'ID do motorista é obrigatório' 
            });
        }
        
        // Verificar se a corrida ainda está disponível
        const [corrida] = await db.execute(
            'SELECT * FROM corridas WHERE id = ? AND status = "solicitada" AND motorista_id IS NULL',
            [id]
        );
        
        console.log('📋 Corrida encontrada:', corrida);
        
        if (corrida.length === 0) {
            return res.status(400).json({ 
                success: false,
                erro: 'Corrida não está mais disponível' 
            });
        }
        
        // Atualizar corrida com o motorista
        await db.execute(
            `UPDATE corridas 
             SET motorista_id = ?, status = 'aceita' 
             WHERE id = ?`,
            [motorista_id, id]
        );
        
        console.log('✅ Corrida atualizada com sucesso');
        
        // Buscar dados completos da corrida
        const [corridaAtualizada] = await db.execute(`
            SELECT 
                c.*, 
                p.nome as passageiro_nome, 
                p.telefone as passageiro_telefone,
                m.nome as motorista_nome
            FROM corridas c
            JOIN passageiros p ON c.passageiro_id = p.id
            LEFT JOIN motoristas m ON c.motorista_id = m.id
            WHERE c.id = ?
        `, [id]);
        
        console.log('📋 Corrida atualizada:', corridaAtualizada[0]);
        
        res.json({ 
            success: true, 
            message: 'Corrida aceita com sucesso',
            corrida: corridaAtualizada[0]
        });
        
    } catch (error) {
        console.error('❌ Erro ao aceitar corrida:', error);
        res.status(500).json({ 
            success: false,
            erro: 'Erro ao aceitar corrida',
            detalhe: error.message 
        });
    }
});

// ===== INICIAR CORRIDA =====
router.post('/corridas/:id/iniciar', autenticar, async (req, res) => {
    try {
        const { id } = req.params;
        
        await db.execute(
            `UPDATE corridas SET status = 'iniciada' WHERE id = ?`,
            [id]
        );
        
        res.json({ success: true, message: 'Corrida iniciada' });
    } catch (error) {
        console.error('Erro ao iniciar corrida:', error);
        res.status(500).json({ erro: 'Erro ao iniciar corrida' });
    }
});

// ===== FINALIZAR CORRIDA =====
router.post('/corridas/:id/finalizar', autenticar, async (req, res) => {
    try {
        const { id } = req.params;
        
        await db.execute(
            `UPDATE corridas SET status = 'finalizada' WHERE id = ?`,
            [id]
        );
        
        res.json({ success: true, message: 'Corrida finalizada' });
    } catch (error) {
        console.error('Erro ao finalizar corrida:', error);
        res.status(500).json({ erro: 'Erro ao finalizar corrida' });
    }
});

// ===== CANCELAR CORRIDA =====
router.post('/corridas/:id/cancelar', autenticar, async (req, res) => {
    try {
        const { id } = req.params;
        
        await db.execute(
            `UPDATE corridas SET status = 'cancelada' WHERE id = ?`,
            [id]
        );
        
        res.json({ success: true, message: 'Corrida cancelada' });
    } catch (error) {
        console.error('Erro ao cancelar corrida:', error);
        res.status(500).json({ erro: 'Erro ao cancelar corrida' });
    }
});

// ===== EXCLUIR MOTORISTA =====
router.delete('/:id', autenticar, async (req, res) => {
    try {
        await db.execute('DELETE FROM motoristas WHERE id = ?', [req.params.id]);
        res.json({ success: true, message: 'Motorista excluído com sucesso' });
    } catch (error) {
        console.error('Erro ao excluir motorista:', error);
        res.status(500).json({ erro: 'Erro ao excluir motorista' });
    }
});

module.exports = router;