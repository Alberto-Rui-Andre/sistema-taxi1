-- Drop e recria o banco (CUIDADO: apaga dados existentes)
DROP DATABASE IF EXISTS sistema_taxi;
CREATE DATABASE sistema_taxi;
USE sistema_taxi;

-- ===== TABELA ADMIN =====
CREATE TABLE admin (
    id INT PRIMARY KEY AUTO_INCREMENT,
    nome VARCHAR(100) NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    senha VARCHAR(255) NOT NULL,
    telefone VARCHAR(20),
    foto VARCHAR(255),
    criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ===== TABELA MOTORISTAS =====
CREATE TABLE motoristas (
    id INT PRIMARY KEY AUTO_INCREMENT,
    nome VARCHAR(100) NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    senha VARCHAR(255) NOT NULL,
    telefone VARCHAR(20) NOT NULL,
    telefone2 VARCHAR(20),
    bi VARCHAR(50) UNIQUE,
    nif VARCHAR(50),
    data_nasc DATE,
    endereco TEXT,
    carteira VARCHAR(50),
    experiencia VARCHAR(20),
    emergencia_nome VARCHAR(100),
    emergencia_telefone VARCHAR(20),
    foto VARCHAR(255),
    doc_bi VARCHAR(255),
    doc_carta VARCHAR(255),
    doc_certificado VARCHAR(255),
    status ENUM('online', 'offline', 'ocupado') DEFAULT 'offline',
    avaliacao DECIMAL(3,2) DEFAULT 0.0,
    total_corridas INT DEFAULT 0,
    latitude DECIMAL(10,8),
    longitude DECIMAL(11,8),
    ultima_atualizacao TIMESTAMP NULL,
    criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ===== TABELA CARROS =====
CREATE TABLE carros (
    id INT PRIMARY KEY AUTO_INCREMENT,
    marca VARCHAR(50) NOT NULL,
    modelo VARCHAR(50) NOT NULL,
    ano INT NOT NULL,
    cor VARCHAR(30) NOT NULL,
    placa VARCHAR(20) UNIQUE NOT NULL,
    chassis VARCHAR(50) UNIQUE,
    capacidade INT DEFAULT 4,
    combustivel VARCHAR(20) DEFAULT 'gasolina',
    ar BOOLEAN DEFAULT false,
    wifi BOOLEAN DEFAULT false,
    abs BOOLEAN DEFAULT false,
    airbag BOOLEAN DEFAULT false,
    camera BOOLEAN DEFAULT false,
    sensor BOOLEAN DEFAULT false,
    foto1 VARCHAR(255),
    foto2 VARCHAR(255),
    foto3 VARCHAR(255),
    foto4 VARCHAR(255),
    doc_livro VARCHAR(255),
    doc_seguro VARCHAR(255),
    doc_inspecao VARCHAR(255),
    data_aquisicao DATE,
    proxima_revisao DATE,
    status ENUM('disponivel', 'ocupado', 'manutencao') DEFAULT 'disponivel',
    criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ===== TABELA PASSAGEIROS =====
CREATE TABLE passageiros (
    id INT PRIMARY KEY AUTO_INCREMENT,
    nome VARCHAR(100) NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    senha VARCHAR(255) NOT NULL,
    telefone VARCHAR(20) NOT NULL,
    endereco TEXT,
    foto VARCHAR(255),
    carteira DECIMAL(10,2) DEFAULT 0.00,
    avaliacao DECIMAL(3,2) DEFAULT 0.0,
    total_corridas INT DEFAULT 0,
    criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ===== TABELA VINCULACOES =====
CREATE TABLE vinculacoes (
    id INT PRIMARY KEY AUTO_INCREMENT,
    motorista_id INT NOT NULL,
    carro_id INT NOT NULL,
    data_inicio DATE NOT NULL,
    data_fim DATE,
    status ENUM('ativo', 'inativo') DEFAULT 'ativo',
    criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (motorista_id) REFERENCES motoristas(id) ON DELETE CASCADE,
    FOREIGN KEY (carro_id) REFERENCES carros(id) ON DELETE CASCADE
);

-- ===== TABELA CORRIDAS =====
CREATE TABLE corridas (
    id INT PRIMARY KEY AUTO_INCREMENT,
    passageiro_id INT NOT NULL,
    motorista_id INT,
    carro_id INT,
    origem_endereco TEXT NOT NULL,
    origem_lat DECIMAL(10,8) NOT NULL,
    origem_lng DECIMAL(11,8) NOT NULL,
    destino_endereco TEXT NOT NULL,
    destino_lat DECIMAL(10,8) NOT NULL,
    destino_lng DECIMAL(11,8) NOT NULL,
    distancia_km DECIMAL(10,2),
    tempo_estimado INT,
    valor DECIMAL(10,2),
    status ENUM('solicitada', 'aceita', 'iniciada', 'finalizada', 'cancelada') DEFAULT 'solicitada',
    pagamento_status ENUM('pendente', 'pago') DEFAULT 'pendente',
    avaliacao INT,
    criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (passageiro_id) REFERENCES passageiros(id),
    FOREIGN KEY (motorista_id) REFERENCES motoristas(id),
    FOREIGN KEY (carro_id) REFERENCES carros(id)
);

-- ===== TABELA AVALIACOES =====
CREATE TABLE avaliacoes (
    id INT PRIMARY KEY AUTO_INCREMENT,
    corrida_id INT NOT NULL,
    passageiro_id INT NOT NULL,
    motorista_id INT NOT NULL,
    nota INT CHECK (nota >= 1 AND nota <= 5),
    comentario TEXT,
    criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (corrida_id) REFERENCES corridas(id),
    FOREIGN KEY (passageiro_id) REFERENCES passageiros(id),
    FOREIGN KEY (motorista_id) REFERENCES motoristas(id)
);

-- ===== TABELA FAVORITOS =====
CREATE TABLE favoritos (
    id INT PRIMARY KEY AUTO_INCREMENT,
    passageiro_id INT NOT NULL,
    motorista_id INT NOT NULL,
    criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (passageiro_id) REFERENCES passageiros(id),
    FOREIGN KEY (motorista_id) REFERENCES motoristas(id),
    UNIQUE KEY unique_favorito (passageiro_id, motorista_id)
);

-- ===== TABELA CONFIGURACOES =====
CREATE TABLE configuracoes (
    id INT PRIMARY KEY AUTO_INCREMENT,
    chave VARCHAR(50) UNIQUE NOT NULL,
    valor TEXT,
    tipo ENUM('texto', 'numero', 'booleano') DEFAULT 'texto',
    descricao VARCHAR(255),
    atualizado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- ===== TABELA FINANCEIRO =====
CREATE TABLE financeiro (
    id INT PRIMARY KEY AUTO_INCREMENT,
    tipo ENUM('entrada', 'saida') NOT NULL,
    descricao VARCHAR(255) NOT NULL,
    valor DECIMAL(10,2) NOT NULL,
    motorista_id INT,
    corrida_id INT,
    data DATE NOT NULL,
    criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (motorista_id) REFERENCES motoristas(id),
    FOREIGN KEY (corrida_id) REFERENCES corridas(id)
);

-- ===== TABELA RELATORIOS =====
CREATE TABLE relatorios (
    id INT PRIMARY KEY AUTO_INCREMENT,
    nome VARCHAR(255) NOT NULL,
    tipo VARCHAR(50) NOT NULL,
    caminho VARCHAR(255),
    data_inicio DATE,
    data_fim DATE,
    criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ===== INSERIR ADMIN PADRÃO =====
INSERT INTO admin (nome, email, senha, telefone) VALUES 
('Administrador', 'admin@moxicotaxi.co.ao', 'admin123', '+244 923 456 789');

-- ===== INSERIR PASSAGEIROS EXEMPLO =====
INSERT INTO passageiros (nome, email, senha, telefone, endereco, carteira) VALUES 
('Alberto Paulo', 'alberto@email.com', 'passageiro123', '+244 933 456 789', 'Bairro Comercial, Luena', 5000),
('João Cliente', 'joao@email.com', 'cliente123', '+244 923 111 222', 'Centro, Luena', 3000);

-- ===== INSERIR MOTORISTAS EXEMPLO =====
INSERT INTO motoristas (nome, email, senha, telefone, bi, status, avaliacao, total_corridas) VALUES 
('João Silva', 'joao@motorista.com', 'motorista123', '+244 923 456 789', '00546789LA045', 'online', 4.9, 1024),
('Maria Santos', 'maria@motorista.com', 'motorista123', '+244 987 654 321', '00987654LA032', 'online', 4.8, 856),
('António Fernando', 'antonio@motorista.com', 'motorista123', '+244 933 444 555', '00345678LA078', 'offline', 4.7, 523);

-- ===== INSERIR CARROS EXEMPLO =====
INSERT INTO carros (marca, modelo, ano, cor, placa, capacidade, ar, wifi, status) VALUES 
('Toyota', 'Corolla', 2023, 'Branco', 'ABC-24-12', 4, true, true, 'disponivel'),
('Honda', 'Fit', 2022, 'Prata', 'DEF-56-78', 5, true, false, 'disponivel'),
('Hyundai', 'HB20', 2023, 'Preto', 'GHI-78-90', 4, true, true, 'disponivel');

-- ===== VINCULAR MOTORISTAS A CARROS =====
INSERT INTO vinculacoes (motorista_id, carro_id, data_inicio, status) VALUES 
(1, 1, '2024-01-15', 'ativo'),
(2, 2, '2024-02-10', 'ativo');

-- ===== INSERIR CORRIDAS EXEMPLO =====
INSERT INTO corridas (passageiro_id, motorista_id, carro_id, origem_endereco, origem_lat, origem_lng, destino_endereco, destino_lat, destino_lng, distancia_km, valor, status) VALUES 
(1, 1, 1, 'Centro, Luena', -11.7833, 19.9167, 'Shopping Luena', -11.7900, 19.9200, 3.5, 1200, 'finalizada'),
(2, 2, 2, 'Bairro Comercial', -11.7850, 19.9150, 'Aeroporto', -11.7680, 19.9050, 8.2, 2100, 'finalizada');

-- ===== INSERIR AVALIACOES =====
INSERT INTO avaliacoes (corrida_id, passageiro_id, motorista_id, nota, comentario) VALUES 
(1, 1, 1, 5, 'Excelente motorista!'),
(2, 2, 2, 4, 'Boa viagem');

-- ===== INSERIR CONFIGURACOES PADRÃO =====
INSERT INTO configuracoes (chave, valor, tipo, descricao) VALUES
('precoBase', '500', 'numero', 'Preço base da corrida em Kz'),
('precoKm', '200', 'numero', 'Preço por quilômetro em Kz'),
('precoMinuto', '50', 'numero', 'Preço por minuto de espera em Kz'),
('taxaServico', '10', 'numero', 'Taxa de serviço em porcentagem'),
('raioBusca', '10', 'numero', 'Raio de busca de motoristas em km'),
('cidadeLat', '-11.7833', 'texto', 'Latitude do centro da cidade'),
('cidadeLng', '19.9167', 'texto', 'Longitude do centro da cidade'),
('tempoEspera', '5', 'numero', 'Tempo máximo de espera em minutos'),
('cancelamentoGratis', '2', 'numero', 'Tempo para cancelamento grátis em minutos'),
('notifEmail', 'true', 'booleano', 'Ativar notificações por email'),
('notifSMS', 'true', 'booleano', 'Ativar notificações por SMS'),
('notifPush', 'true', 'booleano', 'Ativar notificações push'),
('pagDinheiro', 'true', 'booleano', 'Aceitar pagamento em dinheiro'),
('pagCartao', 'true', 'booleano', 'Aceitar pagamento com cartão'),
('pagTransferencia', 'true', 'booleano', 'Aceitar transferência'),
('pagExpress', 'true', 'booleano', 'Aceitar Express'),
('idioma', 'pt', 'texto', 'Idioma padrão do sistema'),
('modoManutencao', 'false', 'booleano', 'Modo de manutenção ativo');

-- Atualizar todas as corridas solicitadas para ficarem disponíveis
UPDATE corridas 
SET motorista_id = NULL 
WHERE status = 'solicitada';

-- Verificar o resultado
SELECT id, passageiro_id, motorista_id, status, origem_endereco 
FROM corridas 
WHERE status = 'solicitada';

-- Locais favoritos do passageiro
CREATE TABLE favoritos_passageiro (
    id INT PRIMARY KEY AUTO_INCREMENT,
    passageiro_id INT NOT NULL,
    nome VARCHAR(100) NOT NULL,
    endereco TEXT NOT NULL,
    latitude DECIMAL(10,8) NOT NULL,
    longitude DECIMAL(11,8) NOT NULL,
    tipo ENUM('casa', 'trabalho', 'escola', 'familiar', 'outro') DEFAULT 'outro',
    criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (passageiro_id) REFERENCES passageiros(id) ON DELETE CASCADE
);

-- Pontos de interesse públicos (Moxico/Luena)
CREATE TABLE pontos_interesse (
    id INT PRIMARY KEY AUTO_INCREMENT,
    nome VARCHAR(100) NOT NULL,
    categoria ENUM('turístico', 'comercial', 'governo', 'saúde', 'educação', 'transporte') NOT NULL,
    endereco TEXT NOT NULL,
    latitude DECIMAL(10,8) NOT NULL,
    longitude DECIMAL(11,8) NOT NULL,
    telefone VARCHAR(20),
    horario_funcionamento VARCHAR(100),
    foto VARCHAR(255),
    criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO pontos_interesse (nome, categoria, endereco, latitude, longitude, telefone, horario_funcionamento) VALUES
-- Órgãos Públicos
('Governo Provincial do Moxico', 'governo', 'Centro, Luena', -11.783333, 19.916667, '+244 924 123 456', '08:00-16:00'),
('Administração Municipal do Luena', 'governo', 'Centro, Luena', -11.782500, 19.915833, '+244 924 123 457', '08:00-16:00'),
('Assembleia Provincial do Moxico', 'governo', 'Centro, Luena', -11.783800, 19.916200, '+244 924 123 458', '08:00-16:00'),
('Palácio da Justiça do Luena', 'governo', 'Centro, Luena', -11.784200, 19.915500, '+244 924 123 459', '08:00-16:00'),

-- Saúde
('Hospital Geral do Luena', 'saúde', 'Bairro Comercial, Luena', -11.785000, 19.918000, '+244 924 123 460', '24h'),
('Clínica Sagrada Esperança', 'saúde', 'Bairro Paz, Luena', -11.775000, 19.905000, '+244 924 123 461', '08:00-20:00'),
('Centro de Saúde do Bairro Popular', 'saúde', 'Bairro Popular, Luena', -11.778500, 19.912500, '+244 924 123 462', '08:00-18:00'),
('Maternidade do Luena', 'saúde', 'Centro, Luena', -11.783900, 19.917300, '+244 924 123 463', '24h'),
('Hospital Municipal', 'saúde', 'Centro, Luena', -11.784500, 19.916800, '+244 924 123 464', '24h'),

-- Educação
('Universidade Lueji A''Nkonda', 'educação', 'Campus Universitário, Luena', -11.770000, 19.910000, '+244 924 123 465', '08:00-22:00'),
('Instituto Médio de Saúde do Luena', 'educação', 'Bairro Popular, Luena', -11.778000, 19.912000, '+244 924 123 466', '08:00-18:00'),
('Escola do Magistério', 'educação', 'Centro, Luena', -11.779500, 19.914000, '+244 924 123 467', '08:00-17:00'),
('Colégio São José', 'educação', 'Centro, Luena', -11.781000, 19.915000, '+244 924 123 468', '07:30-18:00'),
('Liceu do Luena', 'educação', 'Centro, Luena', -11.782000, 19.914500, '+244 924 123 469', '07:30-18:00'),
('Escola Primária Nº 1', 'educação', 'Centro, Luena', -11.783000, 19.916000, '+244 924 123 470', '08:00-16:00'),

-- Comércio
('Shopping Luena', 'comercial', 'Bairro Comercial, Luena', -11.780000, 19.917000, '+244 924 123 471', '09:00-21:00'),
('Mercado Municipal', 'comercial', 'Centro, Luena', -11.784000, 19.916000, '+244 924 123 472', '06:00-18:00'),
('Mercado do Bairro Comercial', 'comercial', 'Bairro Comercial, Luena', -11.785500, 19.917500, '+244 924 123 473', '07:00-19:00'),
('Loja Candando', 'comercial', 'Centro, Luena', -11.781500, 19.915800, '+244 924 123 474', '09:00-21:00'),
('Supermercado Kero', 'comercial', 'Centro, Luena', -11.782300, 19.916300, '+244 924 123 475', '09:00-21:00'),
('Shoprite Luena', 'comercial', 'Centro, Luena', -11.780800, 19.916700, '+244 924 123 476', '09:00-21:00'),

-- Bancos
('Banco BAI - Luena', 'comercial', 'Centro, Luena', -11.783000, 19.916500, '+244 924 123 477', '08:00-15:00'),
('Banco BIC - Luena', 'comercial', 'Centro, Luena', -11.784500, 19.915500, '+244 924 123 478', '08:00-15:00'),
('Banco Económico', 'comercial', 'Centro, Luena', -11.783700, 19.916800, '+244 924 123 479', '08:00-15:00'),
('Banco Sol', 'comercial', 'Centro, Luena', -11.783200, 19.916200, '+244 924 123 480', '08:00-15:00'),
('Banco Keve', 'comercial', 'Centro, Luena', -11.783900, 19.915900, '+244 924 123 481', '08:00-15:00'),
('Banco BFA', 'comercial', 'Centro, Luena', -11.782800, 19.916100, '+244 924 123 482', '08:00-15:00'),

-- Hotéis
('Hotel Chicali', 'turístico', 'Centro, Luena', -11.781000, 19.915500, '+244 924 123 483', '24h'),
('Residencial Macua', 'turístico', 'Bairro Comercial, Luena', -11.786000, 19.917500, '+244 924 123 484', '24h'),
('Hotel Luena', 'turístico', 'Centro, Luena', -11.782500, 19.915000, '+244 924 123 485', '24h'),
('Pensão Central', 'turístico', 'Centro, Luena', -11.783500, 19.916300, '+244 924 123 486', '24h'),
('Residencial Paz', 'turístico', 'Bairro Paz, Luena', -11.776000, 19.908000, '+244 924 123 487', '24h'),

-- Transportes
('Aeroporto de Luena', 'transporte', 'Estrada do Aeroporto, Luena', -11.768000, 19.905000, '+244 924 123 488', '06:00-22:00'),
('Terminal Rodoviário do Luena', 'transporte', 'Bairro Industrial, Luena', -11.772000, 19.902000, '+244 924 123 489', '05:00-22:00'),
('Estação de Caminho de Ferro', 'transporte', 'Bairro Industrial, Luena', -11.774000, 19.904000, '+244 924 123 490', '06:00-18:00'),
('Paragem de Táxis - Centro', 'transporte', 'Centro, Luena', -11.783600, 19.916400, null, '24h'),

-- Locais de Culto
('Catedral de Luena', 'turístico', 'Centro, Luena', -11.783800, 19.916200, '+244 924 123 491', '06:00-19:00'),
('Igreja Batista do Luena', 'turístico', 'Bairro Paz, Luena', -11.776000, 19.907000, '+244 924 123 492', '08:00-18:00'),
('Igreja Adventista do 7º Dia', 'turístico', 'Centro, Luena', -11.780500, 19.915000, '+244 924 123 493', '08:00-18:00'),
('Mesquita do Luena', 'turístico', 'Centro, Luena', -11.782000, 19.914800, '+244 924 123 494', '06:00-19:00'),
('Igreja Universal', 'turístico', 'Centro, Luena', -11.783200, 19.916700, '+244 924 123 495', '08:00-20:00'),

-- Lazer
('Parque da Independência', 'turístico', 'Centro, Luena', -11.782000, 19.914000, null, '06:00-20:00'),
('Miradouro do Luena', 'turístico', 'Zona Alta, Luena', -11.770000, 19.920000, null, '24h'),
('Estádio das Mangueiras', 'turístico', 'Bairro Popular, Luena', -11.777000, 19.910000, '+244 924 123 496', '08:00-18:00'),
('Cinema África', 'turístico', 'Centro, Luena', -11.783400, 19.916500, '+244 924 123 497', '14:00-22:00'),
('Biblioteca Provincial', 'turístico', 'Centro, Luena', -11.782700, 19.915300, '+244 924 123 498', '09:00-17:00'),
('Jardim Público do Luena', 'turístico', 'Centro, Luena', -11.783100, 19.915700, null, '06:00-20:00'),

-- Restaurantes
('Restaurante Oásis', 'comercial', 'Centro, Luena', -11.782200, 19.915900, '+244 924 123 499', '10:00-23:00'),
('Restaurante Kilamba', 'comercial', 'Centro, Luena', -11.783300, 19.916200, '+244 924 123 500', '10:00-23:00'),
('Churrasqueira do Luena', 'comercial', 'Centro, Luena', -11.784100, 19.916800, '+244 924 123 501', '11:00-23:00'),
('Restaurante Palanca Negra', 'comercial', 'Centro, Luena', -11.781800, 19.915300, '+244 924 123 502', '10:00-23:00'),
('Pizzaria Luena', 'comercial', 'Centro, Luena', -11.782900, 19.916400, '+244 924 123 503', '11:00-23:00');