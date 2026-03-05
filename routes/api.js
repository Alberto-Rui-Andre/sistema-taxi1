const express = require('express');
const router = express.Router();
const db = require('../config/database');
const { autenticar } = require('../config/jwt');
const multer = require('multer');
const uploadPerfil = multer({ dest: 'public/uploads/perfil/' });

// ========== DASHBOARD ==========
router.get('/dashboard', autenticar, async (req, res) => {
    try {
        const [motoristas] = await db.execute('SELECT COUNT(*) as total FROM motoristas');
        const [carros] = await db.execute('SELECT COUNT(*) as total FROM carros');
        const [passageiros] = await db.execute('SELECT COUNT(*) as total FROM passageiros');
        const [online] = await db.execute('SELECT COUNT(*) as total FROM motoristas WHERE status = "online"');
        const [corridasHoje] = await db.execute(
            'SELECT COUNT(*) as total, COALESCE(SUM(valor), 0) as totalValor FROM corridas WHERE DATE(criado_em) = CURDATE()'
        );
        
        res.json({
            totalMotoristas: motoristas[0].total,
            totalCarros: carros[0].total,
            totalPassageiros: passageiros[0].total,
            faturamentoHoje: corridasHoje[0].totalValor,
            onlineCount: online[0].total,
            corridasHoje: corridasHoje[0].total,
            taxaOcupacao: carros[0].total > 0 ? Math.round((online[0].total / carros[0].total) * 100) : 0
        });
    } catch (error) {
        console.error('Erro dashboard:', error);
        res.status(500).json({ erro: 'Erro ao carregar dashboard' });
    }
});

// ========== PASSAGEIROS ==========
router.get('/passageiros', autenticar, async (req, res) => {
    try {
        const [passageiros] = await db.execute(`
            SELECT p.*, COUNT(c.id) as corridas, AVG(a.nota) as avaliacao
            FROM passageiros p
            LEFT JOIN corridas c ON p.id = c.passageiro_id
            LEFT JOIN avaliacoes a ON c.id = a.corrida_id
            GROUP BY p.id
            ORDER BY p.criado_em DESC
        `);
        res.json(passageiros);
    } catch (error) {
        console.error('Erro ao carregar passageiros:', error);
        res.status(500).json({ erro: 'Erro ao carregar passageiros' });
    }
});

// ========== CORRIDAS ==========
router.get('/corridas', autenticar, async (req, res) => {
    try {
        const { filtro = 'todas' } = req.query;
        let whereClause = '';
        
        if (filtro === 'hoje') {
            whereClause = 'WHERE DATE(c.criado_em) = CURDATE()';
        } else if (filtro === 'semana') {
            whereClause = 'WHERE YEARWEEK(c.criado_em) = YEARWEEK(CURDATE())';
        } else if (filtro === 'mes') {
            whereClause = 'WHERE MONTH(c.criado_em) = MONTH(CURDATE()) AND YEAR(c.criado_em) = YEAR(CURDATE())';
        }
        
        const [corridas] = await db.execute(`
            SELECT c.*, p.nome as passageiro, m.nome as motorista, 
                   car.modelo as carro, car.placa as carroPlaca
            FROM corridas c
            JOIN passageiros p ON c.passageiro_id = p.id
            LEFT JOIN motoristas m ON c.motorista_id = m.id
            LEFT JOIN carros car ON c.carro_id = car.id
            ${whereClause}
            ORDER BY c.criado_em DESC
        `);
        res.json(corridas);
    } catch (error) {
        console.error('Erro ao carregar corridas:', error);
        res.status(500).json({ erro: 'Erro ao carregar corridas' });
    }
});

router.get('/ultimas-corridas', autenticar, async (req, res) => {
    try {
        const { limite = 5 } = req.query;
        const [corridas] = await db.execute(`
            SELECT c.*, p.nome as passageiro, m.nome as motorista
            FROM corridas c
            JOIN passageiros p ON c.passageiro_id = p.id
            LEFT JOIN motoristas m ON c.motorista_id = m.id
            ORDER BY c.criado_em DESC
            LIMIT ?
        `, [parseInt(limite)]);
        res.json(corridas);
    } catch (error) {
        console.error('Erro ao carregar últimas corridas:', error);
        res.status(500).json({ erro: 'Erro ao carregar últimas corridas' });
    }
});

// ========== FINANCEIRO ==========
router.get('/financeiro', autenticar, async (req, res) => {
    try {
        const [hoje] = await db.execute('SELECT COALESCE(SUM(valor), 0) as total FROM corridas WHERE DATE(criado_em) = CURDATE()');
        const [semana] = await db.execute('SELECT COALESCE(SUM(valor), 0) as total FROM corridas WHERE YEARWEEK(criado_em) = YEARWEEK(CURDATE())');
        const [mes] = await db.execute('SELECT COALESCE(SUM(valor), 0) as total FROM corridas WHERE MONTH(criado_em) = MONTH(CURDATE()) AND YEAR(criado_em) = YEAR(CURDATE())');
        const [media] = await db.execute('SELECT COALESCE(AVG(valor), 0) as media FROM corridas');
        const [aReceber] = await db.execute('SELECT COALESCE(SUM(valor), 0) as total FROM corridas WHERE status = "finalizada" AND pagamento_status = "pendente"');
        
        res.json({
            saldoAtual: semana[0].total * 0.8,
            aReceber: aReceber[0].total,
            faturamentoHoje: hoje[0].total,
            faturamentoSemana: semana[0].total,
            faturamentoMes: mes[0].total,
            mediaCorrida: Math.round(media[0].media)
        });
    } catch (error) {
        console.error('Erro ao carregar financeiro:', error);
        res.status(500).json({ erro: 'Erro ao carregar financeiro' });
    }
});

router.get('/ultimos-pagamentos', autenticar, async (req, res) => {
    try {
        const [pagamentos] = await db.execute(`
            SELECT m.nome as motorista, c.valor, c.criado_em as data
            FROM corridas c
            JOIN motoristas m ON c.motorista_id = m.id
            WHERE c.status = 'finalizada'
            ORDER BY c.criado_em DESC
            LIMIT 5
        `);
        res.json(pagamentos);
    } catch (error) {
        console.error('Erro ao carregar pagamentos:', error);
        res.status(500).json({ erro: 'Erro ao carregar pagamentos' });
    }
});

// ========== PERFIL ADMIN ==========
// ========== PERFIL ADMIN (SEM UPLOAD DE FOTO) ==========
router.put('/admin/perfil', autenticar, uploadPerfil.single('foto'), async (req, res) => {
    try {
        const { nome, email, telefone, senhaAtual, novaSenha } = req.body;
        const adminId = req.usuario.id;
        
        // Validar campos obrigatórios
        if (!nome || !email) {
            return res.status(400).json({ erro: 'Nome e email são obrigatórios' });
        }
        
        // Buscar admin atual
        const [admin] = await db.execute('SELECT senha FROM admin WHERE id = ?', [adminId]);
        if (admin.length === 0) {
            return res.status(404).json({ erro: 'Admin não encontrado' });
        }
        
        // Se for alterar senha, verificar senha atual
        if (novaSenha) {
            if (!senhaAtual) {
                return res.status(400).json({ erro: 'Senha atual é obrigatória para alterar a senha' });
            }
            
            if (admin[0].senha !== senhaAtual) {
                return res.status(400).json({ erro: 'Senha atual incorreta' });
            }
            
            // Atualizar com nova senha
            await db.execute(
                'UPDATE admin SET nome = ?, email = ?, telefone = ?, senha = ? WHERE id = ?',
                [nome, email, telefone || null, novaSenha, adminId]
            );
        } else {
            // Atualizar sem alterar senha
            await db.execute(
                'UPDATE admin SET nome = ?, email = ?, telefone = ? WHERE id = ?',
                [nome, email, telefone || null, adminId]
            );
        }
        
        // Se tiver foto, atualizar
        if (req.file) {
            await db.execute('UPDATE admin SET foto = ? WHERE id = ?', [req.file.filename, adminId]);
        }
        
        // Buscar dados atualizados
        const [adminAtualizado] = await db.execute(
            'SELECT id, nome, email, telefone FROM admin WHERE id = ?',
            [adminId]
        );
        
        res.json({ 
            success: true, 
            message: 'Perfil atualizado com sucesso',
            usuario: adminAtualizado[0]
        });
        
    } catch (error) {
        console.error('Erro ao atualizar perfil:', error);
        res.status(500).json({ erro: 'Erro ao atualizar perfil' });
    }
});

// ========== CONFIGURAÇÕES ==========
router.get('/configuracoes', autenticar, async (req, res) => {
    try {
        const [configs] = await db.execute('SELECT chave, valor FROM configuracoes ORDER BY chave');
        const result = {};
        configs.forEach(c => result[c.chave] = c.valor);
        res.json(result);
    } catch (error) {
        console.error('Erro ao carregar configurações:', error);
        res.status(500).json({ erro: 'Erro ao carregar configurações' });
    }
});

router.post('/configuracoes', autenticar, async (req, res) => {
    try {
        const dados = req.body;
        
        for (const [chave, valor] of Object.entries(dados)) {
            await db.execute(
                'INSERT INTO configuracoes (chave, valor) VALUES (?, ?) ON DUPLICATE KEY UPDATE valor = ?',
                [chave, valor, valor]
            );
        }
        
        res.json({ success: true, message: 'Configurações salvas com sucesso' });
    } catch (error) {
        console.error('Erro ao salvar configurações:', error);
        res.status(500).json({ erro: 'Erro ao salvar configurações' });
    }
});

// ========== ROTA PÚBLICA PARA CONFIGURAÇÕES ==========
router.get('/configuracoes/publicas', async (req, res) => {
    try {
        const [configs] = await db.execute(
            "SELECT chave, valor FROM configuracoes WHERE chave IN ('precoBase', 'precoKm', 'precoMinuto')"
        );
        const result = {};
        configs.forEach(c => result[c.chave] = c.valor);
        res.json(result);
    } catch (error) {
        res.json({ precoBase: '500', precoKm: '200', precoMinuto: '50' });
    }
});
// ========== SOLICITAR CORRIDA (passageiro) ==========
router.post('/solicitar-corrida', autenticar, async (req, res) => {
    try {
        const { 
            passageiro_id, 
            origem_endereco, 
            origem_lat, 
            origem_lng, 
            destino_endereco, 
            destino_lat, 
            destino_lng,
            distancia_km,
            valor
        } = req.body;
        
        if (!passageiro_id || !origem_endereco || !destino_endereco) {
            return res.status(400).json({ 
                erro: 'Dados incompletos para solicitar corrida' 
            });
        }
        
        if (!origem_lat || !origem_lng) {
            return res.status(400).json({ 
                erro: 'Coordenadas de origem são obrigatórias' 
            });
        }
        
        const destinoLat = destino_lat || origem_lat;
        const destinoLng = destino_lng || origem_lng;
        
        console.log('📦 Inserindo corrida SEM motorista específico');
        
        // CORRIGIDO: motorista_id = NULL (disponível para qualquer motorista)
        const [result] = await db.execute(
            `INSERT INTO corridas 
            (passageiro_id, motorista_id, origem_endereco, origem_lat, origem_lng, 
             destino_endereco, destino_lat, destino_lng, distancia_km, valor, status)
            VALUES (?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, 'solicitada')`,
            [
                passageiro_id,
                origem_endereco,
                origem_lat,
                origem_lng,
                destino_endereco,
                destinoLat,
                destinoLng,
                distancia_km || null,
                valor || null
            ]
        );
        
        console.log(`✅ Corrida solicitada com ID: ${result.insertId}`);
        
        const [corrida] = await db.execute(`
            SELECT c.*, p.nome as passageiro_nome, p.telefone as passageiro_telefone
            FROM corridas c
            JOIN passageiros p ON c.passageiro_id = p.id
            WHERE c.id = ?
        `, [result.insertId]);
        
        res.json({ 
            success: true, 
            message: 'Corrida solicitada com sucesso',
            corrida: corrida[0]
        });
        
    } catch (error) {
        console.error('❌ Erro ao solicitar corrida:', error);
        res.status(500).json({ 
            erro: 'Erro ao solicitar corrida',
            detalhe: error.message 
        });
    }
});



// ===== BUSCAR CORRIDAS DISPONÍVEIS PARA MOTORISTA =====
router.get('/corridas/disponiveis', autenticar, async (req, res) => {
    try {
        console.log('🔍 Buscando corridas disponíveis');
        console.log('👤 Motorista ID:', req.usuario.id);
        
        // Buscar corridas solicitadas (NÃO filtradas por motorista_id)
        // Assim o motorista vê todas as corridas disponíveis
        const [corridas] = await db.execute(`
            SELECT c.*, p.nome as passageiro_nome, p.telefone as passageiro_telefone,
                   p.avaliacao as passageiro_avaliacao
            FROM corridas c
            JOIN passageiros p ON c.passageiro_id = p.id
            WHERE c.status = 'solicitada'
            ORDER BY c.criado_em DESC
        `);
        
        console.log(`📋 Corridas encontradas: ${corridas.length}`);
        res.json(corridas);
        
    } catch (error) {
        console.error('❌ Erro:', error);
        res.status(500).json({ erro: 'Erro ao buscar corridas' });
    }
});

// ========== BUSCAR DESTINOS (INTELIGENTE) ==========
router.get('/buscar-destinos', autenticar, async (req, res) => {
    try {
        const { termo, passageiro_id } = req.query;
        
        if (!termo || termo.length < 2) {
            return res.json([]);
        }
        
        console.log(`🔍 Buscando destinos: "${termo}" para passageiro ${passageiro_id}`);
        
        // Buscar favoritos do passageiro
        const [favoritos] = await db.execute(
            `SELECT 
                id,
                nome,
                endereco,
                latitude,
                longitude,
                tipo,
                'favorito' as origem
            FROM favoritos_passageiro 
            WHERE passageiro_id = ? 
              AND (nome LIKE ? OR endereco LIKE ?)`,
            [passageiro_id, `%${termo}%`, `%${termo}%`]
        );
        
        // Buscar pontos de interesse públicos
        const [pontos] = await db.execute(
            `SELECT 
                id,
                nome,
                endereco,
                latitude,
                longitude,
                categoria,
                'publico' as origem
            FROM pontos_interesse 
            WHERE nome LIKE ? OR endereco LIKE ?
            LIMIT 10`,
            [`%${termo}%`, `%${termo}%`]
        );
        
        // Combinar resultados (favoritos primeiro)
        const resultados = [...favoritos, ...pontos];
        
        console.log(`✅ Encontrados ${resultados.length} resultados`);
        res.json(resultados);
        
    } catch (error) {
        console.error('❌ Erro na busca de destinos:', error);
        res.status(500).json({ erro: 'Erro na busca' });
    }
});

// ===== SALVAR FAVORITO =====
router.post('/favoritos', autenticar, async (req, res) => {
    try {
        const { passageiro_id, nome, tipo, endereco, latitude, longitude } = req.body;
        
        if (!passageiro_id || !nome || !latitude || !longitude) {
            return res.status(400).json({ erro: 'Dados incompletos' });
        }
        
        await db.execute(
            `INSERT INTO favoritos_passageiro 
            (passageiro_id, nome, tipo, endereco, latitude, longitude)
            VALUES (?, ?, ?, ?, ?, ?)`,
            [passageiro_id, nome, tipo, endereco, latitude, longitude]
        );
        
        res.json({ success: true, message: 'Favorito guardado com sucesso' });
        
    } catch (error) {
        console.error('❌ Erro ao salvar favorito:', error);
        res.status(500).json({ erro: 'Erro ao salvar favorito' });
    }
});

// ===== LISTAR FAVORITOS DO PASSAGEIRO =====
router.get('/favoritos/:passageiro_id', autenticar, async (req, res) => {
    try {
        const { passageiro_id } = req.params;
        
        const [favoritos] = await db.execute(
            'SELECT * FROM favoritos_passageiro WHERE passageiro_id = ? ORDER BY nome',
            [passageiro_id]
        );
        
        res.json(favoritos);
        
    } catch (error) {
        console.error('❌ Erro ao listar favoritos:', error);
        res.status(500).json({ erro: 'Erro ao listar favoritos' });
    }
});

// ===== DELETAR FAVORITO =====
router.delete('/favoritos/:id', autenticar, async (req, res) => {
    try {
        const { id } = req.params;
        
        await db.execute('DELETE FROM favoritos_passageiro WHERE id = ?', [id]);
        
        res.json({ success: true, message: 'Favorito removido' });
        
    } catch (error) {
        console.error('❌ Erro ao deletar favorito:', error);
        res.status(500).json({ erro: 'Erro ao deletar favorito' });
    }
});

// ===== BUSCAR PONTOS DE INTERESSE =====
router.get('/pontos-interesse', async (req, res) => {
    try {
        const [pontos] = await db.execute(
            'SELECT * FROM pontos_interesse ORDER BY nome'
        );
        res.json(pontos);
    } catch (error) {
        console.error('❌ Erro ao carregar pontos de interesse:', error);
        res.status(500).json({ erro: 'Erro ao carregar pontos' });
    }
});

module.exports = router;
