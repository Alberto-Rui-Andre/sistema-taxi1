const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Garantir que as pastas existem
const pastas = [
    'public/uploads/motoristas',
    'public/uploads/carros',
    'public/uploads/documentos',
    'public/uploads/perfil'
];

pastas.forEach(pasta => {
    if (!fs.existsSync(pasta)) {
        fs.mkdirSync(pasta, { recursive: true });
        console.log(`📁 Pasta criada: ${pasta}`);
    }
});

// Configuração do storage para imagens
const storageImagens = multer.diskStorage({
    destination: (req, file, cb) => {
        let pasta = 'public/uploads/';
        
        // Mapeamento correto dos campos
        if (req.originalUrl.includes('motorista')) {
            pasta += 'motoristas/';
        } else if (req.originalUrl.includes('carro')) {
            pasta += 'carros/';
        } else if (req.originalUrl.includes('perfil')) {
            pasta += 'perfil/';
        } else {
            pasta += 'documentos/';
        }
        
        cb(null, pasta);
    },
    filename: (req, file, cb) => {
        const unique = Date.now() + '-' + Math.round(Math.random() * 1E9);
        const ext = path.extname(file.originalname);
        cb(null, unique + ext);
    }
});

// Configuração para PDFs
const storagePDFs = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, 'public/uploads/documentos/');
    },
    filename: (req, file, cb) => {
        const unique = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, unique + '.pdf');
    }
});

// Filtro de arquivos
const fileFilter = (req, file, cb) => {
    console.log('📁 Ficheiro recebido:', file.fieldname, file.mimetype, file.originalname);
    
    if (file.mimetype.startsWith('image/')) {
        cb(null, true);
    } else if (file.mimetype === 'application/pdf') {
        cb(null, true);
    } else {
        cb(new Error(`Formato não permitido: ${file.mimetype}`), false);
    }
};

// AUMENTAR OS LIMITES SIGNIFICATIVAMENTE
const uploadImagem = multer({ 
    storage: storageImagens,
    fileFilter: fileFilter,
    limits: { fileSize: 50 * 1024 * 1024 } // 50MB
});

const uploadPDF = multer({ 
    storage: storagePDFs,
    fileFilter: fileFilter,
    limits: { fileSize: 50 * 1024 * 1024 } // 50MB (igual para ambos)
});

module.exports = { uploadImagem, uploadPDF };