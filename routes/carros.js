const express = require('express');
const router = express.Router();
const db = require('../config/database');
const { autenticar } = require('../config/jwt');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Configuração do multer para carros
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        let pasta = 'public/uploads/carros/';
        
        if (file.fieldname.startsWith('foto')) {
            pasta += 'fotos/';
        } else {
            pasta += 'documentos/';
        }
        
        // Criar pasta se não existir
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
    limits: { fileSize: 50 * 1024 * 1024 }, // 50MB
    fileFilter: (req, file, cb) => {
        if (file.fieldname.startsWith('foto')) {
            // Para fotos, aceitar apenas imagens
            if (file.mimetype.startsWith('image/')) {
                cb(null, true);
            } else {
                cb(new Error('A foto deve ser uma imagem'));
            }
        } else {
            // Para documentos, aceitar PDF
            if (file.mimetype === 'application/pdf') {
                cb(null, true);
            } else {
                cb(new Error('Documento deve ser PDF'));
            }
        }
    }
});

// ===== LISTAR CARROS =====
router.get('/', autenticar, async (req, res) => {
    try {
        const [carros] = await db.execute(`
            SELECT c.*, 
                   m.nome as motorista_nome,
                   v.status as vinculo_status
            FROM carros c
            LEFT JOIN vinculacoes v ON c.id = v.carro_id AND v.status = 'ativo'
            LEFT JOIN motoristas m ON v.motorista_id = m.id
            ORDER BY c.criado_em DESC
        `);
        
        // Adicionar URLs para fotos e documentos
        const carrosComUrls = carros.map(c => ({
            ...c,
            foto1_url: c.foto1 ? `/uploads/carros/fotos/${c.foto1}` : null,
            foto2_url: c.foto2 ? `/uploads/carros/fotos/${c.foto2}` : null,
            foto3_url: c.foto3 ? `/uploads/carros/fotos/${c.foto3}` : null,
            foto4_url: c.foto4 ? `/uploads/carros/fotos/${c.foto4}` : null,
            doc_livro_url: c.doc_livro ? `/uploads/carros/documentos/${c.doc_livro}` : null,
            doc_seguro_url: c.doc_seguro ? `/uploads/carros/documentos/${c.doc_seguro}` : null,
            doc_inspecao_url: c.doc_inspecao ? `/uploads/carros/documentos/${c.doc_inspecao}` : null
        }));
        
        res.json(carrosComUrls);
    } catch (error) {
        console.error('Erro ao carregar carros:', error);
        res.status(500).json({ erro: 'Erro ao carregar carros' });
    }
});

// ===== CADASTRAR CARRO =====
router.post('/', autenticar, (req, res, next) => {
    upload.fields([
        { name: 'foto1', maxCount: 1 },
        { name: 'foto2', maxCount: 1 },
        { name: 'foto3', maxCount: 1 },
        { name: 'foto4', maxCount: 1 },
        { name: 'docLivro', maxCount: 1 },
        { name: 'docSeguro', maxCount: 1 },
        { name: 'docInspecao', maxCount: 1 }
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
            marca, modelo, ano, cor, placa, chassis, capacidade, combustivel,
            ar, wifi, abs, airbag, camera, sensor, dataAquisicao, proximaRevisao 
        } = req.body;
        
        // Validar campos obrigatórios
        if (!marca || !modelo || !ano || !cor || !placa || !capacidade) {
            return res.status(400).json({ 
                erro: 'Campos obrigatórios: marca, modelo, ano, cor, placa, capacidade' 
            });
        }
        
        // Verificar se placa já existe
        const [existente] = await db.execute(
            'SELECT id FROM carros WHERE placa = ?', 
            [placa]
        );
        
        if (existente.length > 0) {
            return res.status(400).json({ erro: 'Placa já cadastrada' });
        }
        
        const files = req.files || {};
        
        // Converter valores booleanos
        const converterBooleano = (valor) => {
            if (valor === 'true' || valor === 'on' || valor === true || valor === 1) return 1;
            return 0;
        };
        
        // Converter undefined para null
        const valores = [
            marca, 
            modelo, 
            ano, 
            cor, 
            placa, 
            chassis || null, 
            capacidade, 
            combustivel || 'gasolina',
            converterBooleano(ar), 
            converterBooleano(wifi), 
            converterBooleano(abs), 
            converterBooleano(airbag), 
            converterBooleano(camera), 
            converterBooleano(sensor),
            dataAquisicao || null, 
            proximaRevisao || null,
            files.foto1?.[0]?.filename || null,
            files.foto2?.[0]?.filename || null,
            files.foto3?.[0]?.filename || null,
            files.foto4?.[0]?.filename || null,
            files.docLivro?.[0]?.filename || null,
            files.docSeguro?.[0]?.filename || null,
            files.docInspecao?.[0]?.filename || null
        ];
        
        const [result] = await db.execute(
            `INSERT INTO carros 
            (marca, modelo, ano, cor, placa, chassis, capacidade, combustivel,
             ar, wifi, abs, airbag, camera, sensor, data_aquisicao, proxima_revisao,
             foto1, foto2, foto3, foto4, doc_livro, doc_seguro, doc_inspecao, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'disponivel')`,
            valores
        );
        
        console.log('✅ Carro cadastrado com ID:', result.insertId);
        
        res.json({ 
            success: true, 
            id: result.insertId, 
            message: 'Carro cadastrado com sucesso' 
        });
        
    } catch (error) {
        console.error('❌ ERRO NO SERVIDOR:', error);
        res.status(500).json({ 
            erro: 'Erro ao cadastrar carro',
            detalhe: error.message 
        });
    }
});

// ===== BUSCAR CARRO POR ID =====
router.get('/:id', autenticar, async (req, res) => {
    try {
        const [carro] = await db.execute(`
            SELECT c.*, 
                   m.nome as motorista_nome,
                   v.data_inicio as vinculo_data
            FROM carros c
            LEFT JOIN vinculacoes v ON c.id = v.carro_id AND v.status = 'ativo'
            LEFT JOIN motoristas m ON v.motorista_id = m.id
            WHERE c.id = ?
        `, [req.params.id]);
        
        if (carro.length === 0) {
            return res.status(404).json({ erro: 'Carro não encontrado' });
        }
        
        const c = carro[0];
        
        res.json({
            ...c,
            foto1_url: c.foto1 ? `/uploads/carros/fotos/${c.foto1}` : null,
            foto2_url: c.foto2 ? `/uploads/carros/fotos/${c.foto2}` : null,
            foto3_url: c.foto3 ? `/uploads/carros/fotos/${c.foto3}` : null,
            foto4_url: c.foto4 ? `/uploads/carros/fotos/${c.foto4}` : null,
            doc_livro_url: c.doc_livro ? `/uploads/carros/documentos/${c.doc_livro}` : null,
            doc_seguro_url: c.doc_seguro ? `/uploads/carros/documentos/${c.doc_seguro}` : null,
            doc_inspecao_url: c.doc_inspecao ? `/uploads/carros/documentos/${c.doc_inspecao}` : null
        });
        
    } catch (error) {
        console.error('Erro ao buscar carro:', error);
        res.status(500).json({ erro: 'Erro ao buscar carro' });
    }
});

// ===== ATUALIZAR CARRO =====
router.put('/:id', autenticar, upload.fields([
    { name: 'foto1', maxCount: 1 },
    { name: 'foto2', maxCount: 1 },
    { name: 'foto3', maxCount: 1 },
    { name: 'foto4', maxCount: 1 },
    { name: 'docLivro', maxCount: 1 },
    { name: 'docSeguro', maxCount: 1 },
    { name: 'docInspecao', maxCount: 1 }
]), async (req, res) => {
    try {
        const id = req.params.id;
        const { 
            marca, modelo, ano, cor, placa, chassis, capacidade, combustivel,
            ar, wifi, abs, airbag, camera, sensor, dataAquisicao, proximaRevisao, status
        } = req.body;
        
        const files = req.files || {};
        
        // Construir query dinamicamente
        let updates = [];
        let valores = [];
        
        if (marca) { updates.push('marca = ?'); valores.push(marca); }
        if (modelo) { updates.push('modelo = ?'); valores.push(modelo); }
        if (ano) { updates.push('ano = ?'); valores.push(ano); }
        if (cor) { updates.push('cor = ?'); valores.push(cor); }
        if (placa) { updates.push('placa = ?'); valores.push(placa); }
        if (chassis) { updates.push('chassis = ?'); valores.push(chassis); }
        if (capacidade) { updates.push('capacidade = ?'); valores.push(capacidade); }
        if (combustivel) { updates.push('combustivel = ?'); valores.push(combustivel); }
        if (ar !== undefined) { updates.push('ar = ?'); valores.push(ar === 'true' || ar === true ? 1 : 0); }
        if (wifi !== undefined) { updates.push('wifi = ?'); valores.push(wifi === 'true' || wifi === true ? 1 : 0); }
        if (abs !== undefined) { updates.push('abs = ?'); valores.push(abs === 'true' || abs === true ? 1 : 0); }
        if (airbag !== undefined) { updates.push('airbag = ?'); valores.push(airbag === 'true' || airbag === true ? 1 : 0); }
        if (camera !== undefined) { updates.push('camera = ?'); valores.push(camera === 'true' || camera === true ? 1 : 0); }
        if (sensor !== undefined) { updates.push('sensor = ?'); valores.push(sensor === 'true' || sensor === true ? 1 : 0); }
        if (dataAquisicao) { updates.push('data_aquisicao = ?'); valores.push(dataAquisicao); }
        if (proximaRevisao) { updates.push('proxima_revisao = ?'); valores.push(proximaRevisao); }
        if (status) { updates.push('status = ?'); valores.push(status); }
        
        // Fotos
        if (files.foto1?.[0]?.filename) { updates.push('foto1 = ?'); valores.push(files.foto1[0].filename); }
        if (files.foto2?.[0]?.filename) { updates.push('foto2 = ?'); valores.push(files.foto2[0].filename); }
        if (files.foto3?.[0]?.filename) { updates.push('foto3 = ?'); valores.push(files.foto3[0].filename); }
        if (files.foto4?.[0]?.filename) { updates.push('foto4 = ?'); valores.push(files.foto4[0].filename); }
        
        // Documentos
        if (files.docLivro?.[0]?.filename) { updates.push('doc_livro = ?'); valores.push(files.docLivro[0].filename); }
        if (files.docSeguro?.[0]?.filename) { updates.push('doc_seguro = ?'); valores.push(files.docSeguro[0].filename); }
        if (files.docInspecao?.[0]?.filename) { updates.push('doc_inspecao = ?'); valores.push(files.docInspecao[0].filename); }
        
        if (updates.length === 0) {
            return res.status(400).json({ erro: 'Nenhum dado para atualizar' });
        }
        
        valores.push(id);
        
        await db.execute(
            `UPDATE carros SET ${updates.join(', ')} WHERE id = ?`,
            valores
        );
        
        res.json({ success: true, message: 'Carro atualizado com sucesso' });
        
    } catch (error) {
        console.error('Erro ao atualizar carro:', error);
        res.status(500).json({ erro: 'Erro ao atualizar carro' });
    }
});

// ===== EXCLUIR CARRO =====
router.delete('/:id', autenticar, async (req, res) => {
    try {
        await db.execute('DELETE FROM carros WHERE id = ?', [req.params.id]);
        res.json({ success: true, message: 'Carro excluído com sucesso' });
    } catch (error) {
        console.error('Erro ao excluir carro:', error);
        res.status(500).json({ erro: 'Erro ao excluir carro' });
    }
});

module.exports = router;