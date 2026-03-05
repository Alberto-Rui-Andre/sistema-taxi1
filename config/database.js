const mysql = require('mysql2');
require('dotenv').config();

console.log('🔌 Tentando conectar ao MySQL...');
console.log(`📌 Host: ${process.env.DB_HOST || 'localhost'}`);
console.log(`📌 User: ${process.env.DB_USER || 'root'}`);
console.log(`📌 Database: ${process.env.DB_NAME || 'sistema_taxi'}`);

const pool = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'sistema_taxi',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    connectTimeout: 10000 // 10 segundos
});

// Testar a conexão
pool.getConnection((err, connection) => {
    if (err) {
        console.error('❌ ERRO FATAL: Não foi possível conectar ao MySQL');
        console.error('📝 Detalhes do erro:', err.message);
        console.error('💡 Soluções possíveis:');
        console.error('   1. Inicia o MySQL (services.msc ou XAMPP)');
        console.error('   2. Verifica senha no arquivo .env');
        console.error('   3. Confere se o MySQL está na porta 3306');
        process.exit(1); // Encerra o servidor se não conectar
    } else {
        console.log('✅ Conectado ao MySQL com sucesso!');
        connection.release();
    }
});

module.exports = pool.promise();