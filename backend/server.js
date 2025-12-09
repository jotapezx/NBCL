const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');
const path = require('path');
const multer = require('multer');
const fs = require('fs');
const session = require('express-session');

const app = express();
const PORT = 3000;

const pool = new Pool({
    user: 'postgres',
    host: 'localhost',
    database: 'nextgen',
    password: '1234',
    port: 5432,
});

const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        const uploadDir = './uploads';
        if (!fs.existsSync(uploadDir)) {
            fs.mkdirSync(uploadDir, { recursive: true });
        }
        cb(null, uploadDir);
    },
    filename: function (req, file, cb) {
        cb(null, Date.now() + '-' + file.originalname);
    }
});

const upload = multer({ 
    storage: storage,
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: function (req, file, cb) {
        if (file.mimetype.startsWith('image/')) {
            cb(null, true);
        } else {
            cb(new Error('Apenas imagens são permitidas!'), false);
        }
    }
});

pool.connect((err, client, release) => {
    if (err) {
        console.error('❌ Erro ao conectar com PostgreSQL:', err);
    } else {
        console.log('✅ Conectado ao PostgreSQL com sucesso!');
        release();
        initializeDatabase();
    }
});

// CONFIGURAÇÃO CORS
app.use(cors({
    origin: true,
    credentials: true
}));

app.use(express.json());
app.use(express.static(path.join(__dirname, '../frontend')));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// CONFIGURAÇÃO DE SESSÃO
app.use(session({
    secret: 'nextgen-secret-key-2025',
    resave: false,
    saveUninitialized: false,
    cookie: {
        secure: false,
        maxAge: 24 * 60 * 60 * 1000
    }
}));

// MIDDLEWARE DE AUTENTICAÇÃO
function requireAuth(req, res, next) {
    if (req.session.isAuthenticated) {
        next();
    } else {
        res.status(401).json({ error: 'Não autorizado' });
    }
}

// PROTEGER ROTAS DA API (exceto login e check-auth)
app.use('/api', (req, res, next) => {
    if (req.path === '/login' || req.path === '/check-auth' || req.path === '/debug') {
        return next();
    }
    requireAuth(req, res, next);
});

// ROTA DE DEBUG
app.get('/api/debug', (req, res) => {
    res.json({ 
        status: 'online', 
        message: 'Backend funcionando!',
        timestamp: new Date().toISOString()
    });
});

// ROTA DE LOGIN
app.post('/api/login', express.json(), (req, res) => {
    try {
        const { username, password } = req.body;
        console.log('Tentativa de login:', username);

        if (username === 'adminpotiguar' && password === 'Asdf@2025') {
            req.session.isAuthenticated = true;
            req.session.user = { username: 'adminpotiguar' };
            
            console.log('✅ Login bem-sucedido');
            res.json({ 
                success: true, 
                message: 'Login realizado com sucesso!' 
            });
        } else {
            console.log('❌ Credenciais inválidas');
            res.status(401).json({ 
                success: false, 
                message: 'Credenciais inválidas!' 
            });
        }
    } catch (error) {
        console.error('Erro no login:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Erro interno do servidor' 
        });
    }
});

// ROTA DE LOGOUT
app.post('/api/logout', (req, res) => {
    req.session.destroy((err) => {
        if (err) {
            return res.status(500).json({ 
                success: false, 
                message: 'Erro ao fazer logout' 
            });
        }
        res.json({ 
            success: true, 
            message: 'Logout realizado com sucesso!' 
        });
    });
});

// ROTA PARA VERIFICAR AUTENTICAÇÃO
app.get('/api/check-auth', (req, res) => {
    if (req.session.isAuthenticated) {
        res.json({ 
            authenticated: true, 
            user: req.session.user 
        });
    } else {
        res.json({ 
            authenticated: false 
        });
    }
});

// INICIALIZAÇÃO DO BANCO
async function initializeDatabase() {
    try {
        console.log('🔄 Inicializando banco de dados...');
        
        await pool.query(`
            CREATE TABLE IF NOT EXISTS causas (
                id SERIAL PRIMARY KEY,
                nome VARCHAR(255) NOT NULL UNIQUE
            )
        `);

        await pool.query(`
            CREATE TABLE IF NOT EXISTS locais (
                id SERIAL PRIMARY KEY,
                nome VARCHAR(255) NOT NULL UNIQUE
            )
        `);

        await pool.query(`
            CREATE TABLE IF NOT EXISTS tipos_produto (
                id SERIAL PRIMARY KEY,
                nome VARCHAR(255) NOT NULL UNIQUE
            )
        `);

        await pool.query(`
            CREATE TABLE IF NOT EXISTS tipos_avaria (
                id SERIAL PRIMARY KEY,
                nome VARCHAR(255) NOT NULL UNIQUE
            )
        `);

        await pool.query(`
            CREATE TABLE IF NOT EXISTS avarias (
                id SERIAL PRIMARY KEY,
                data DATE NOT NULL,
                hora TIME NOT NULL,
                local_id INTEGER REFERENCES locais(id),
                funcionario VARCHAR(255) NOT NULL,
                tipo_produto_id INTEGER REFERENCES tipos_produto(id),
                dimensoes VARCHAR(100) NOT NULL,
                codigo_produto VARCHAR(100) NOT NULL,
                lote VARCHAR(100),
                quantidade INTEGER NOT NULL,
                tipo_avaria_id INTEGER REFERENCES tipos_avaria(id),
                causa_id INTEGER REFERENCES causas(id),
                descricao TEXT NOT NULL,
                valor_estimado DECIMAL(10,2) NOT NULL,
                acoes_corretivas TEXT,
                fotos TEXT[],
                status VARCHAR(50) DEFAULT 'pendente',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);

        await insertInitialData();
        console.log('✅ Banco de dados inicializado com sucesso!');
        
    } catch (error) {
        console.error('❌ Erro ao inicializar banco:', error);
    }
}

async function insertInitialData() {
    const causas = [
        'Manuseio inadequado',
        'Empilhamento excessivo', 
        'Falha no equipamento',
        'Condições inadequadas de armazenagem',
        'Embalagem danificada',
        'Queda durante movimentação'
    ];

    for (const causa of causas) {
        await pool.query('INSERT INTO causas (nome) VALUES ($1) ON CONFLICT (nome) DO NOTHING', [causa]);
    }

    const locais = [
        'Setor de Estocagem A',
        'Setor de Estocagem B',
        'Setor de Estocagem C',
        'Doca de Carga 1',
        'Doca de Carga 2',
        'Área de Movimentação'
    ];

    for (const local of locais) {
        await pool.query('INSERT INTO locais (nome) VALUES ($1) ON CONFLICT (nome) DO NOTHING', [local]);
    }

    const tiposProduto = ['Porcelanato', 'Cerâmica', 'Grês', 'Outro'];
    for (const tipo of tiposProduto) {
        await pool.query('INSERT INTO tipos_produto (nome) VALUES ($1) ON CONFLICT (nome) DO NOTHING', [tipo]);
    }

    const tiposAvaria = ['Quebra', 'Trinca', 'Risco', 'Mancha', 'Outro'];
    for (const tipo of tiposAvaria) {
        await pool.query('INSERT INTO tipos_avaria (nome) VALUES ($1) ON CONFLICT (nome) DO NOTHING', [tipo]);
    }
}

// NOVAS ROTAS PARA RELATÓRIOS DETALHADOS

// 🔍 ANÁLISE DETALHADA POR CAUSA - VERSÃO CORRIGIDA
app.get('/api/relatorios/analise-causas', async (req, res) => {
    try {
        const { dataInicio, dataFim } = req.query;

        const params = [];
        let whereClause = '';
        if (dataInicio && dataFim) {
            params.push(dataInicio, dataFim);
            whereClause = ' AND a.data BETWEEN $1 AND $2';
        }

        console.log('📈 Gerando análise de causas com filtro:', whereClause);

        // Consulta principal corrigida
        const result = await pool.query(`
            SELECT 
                c.nome as causa,
                COUNT(a.id) as total_avarias,
                COALESCE(SUM(a.quantidade), 0) as total_pecas,
                COALESCE(SUM(a.valor_estimado), 0) as total_valor,
                COALESCE(ROUND(AVG(a.valor_estimado), 2), 0) as valor_medio_por_avaria,
                ROUND((COUNT(a.id) * 100.0 / NULLIF((SELECT COUNT(*) FROM avarias WHERE 1=1 ${dataInicio && dataFim ? ' AND data BETWEEN $1 AND $2' : ''}), 0)), 2) as percentual_total
            FROM avarias a
            JOIN causas c ON a.causa_id = c.id
            WHERE 1=1 ${whereClause}
            GROUP BY c.nome 
            ORDER BY total_valor DESC
        `, params);

        // Dados adicionais para o relatório - CONSULTA CORRIGIDA
        const totalGeralResult = await pool.query(`
            SELECT 
                COUNT(*) as total_avarias,
                COALESCE(SUM(valor_estimado), 0) as total_valor,
                COALESCE(SUM(quantidade), 0) as total_pecas
            FROM avarias 
            ${dataInicio && dataFim ? 'WHERE data BETWEEN $1 AND $2' : ''}
        `, params);

        const evolucaoMensalResult = await pool.query(`
            SELECT 
                TO_CHAR(data, 'YYYY-MM') as mes,
                COUNT(*) as total_avarias,
                COALESCE(SUM(valor_estimado), 0) as total_valor
            FROM avarias 
            ${dataInicio && dataFim ? 'WHERE data BETWEEN $1 AND $2' : ''}
            GROUP BY TO_CHAR(data, 'YYYY-MM')
            ORDER BY mes
            LIMIT 12
        `, params);

        console.log('✅ Análise de causas gerada com sucesso');

        res.json({
            analiseCausas: result.rows,
            totais: totalGeralResult.rows[0],
            evolucaoMensal: evolucaoMensalResult.rows,
            periodo: {
                dataInicio: dataInicio || 'Início dos registros',
                dataFim: dataFim || 'Data atual'
            }
        });
    } catch (error) {
        console.error('❌ Erro na análise de causas:', error);
        res.status(500).json({ 
            error: 'Erro interno do servidor',
            details: error.message
        });
    }
});

// 💰 RELATÓRIO FINANCEIRO DETALHADO - VERSÃO CORRIGIDA
app.get('/api/relatorios/financeiro', async (req, res) => {
    try {
        const { dataInicio, dataFim } = req.query;

        const params = [];
        let whereClause = '';
        if (dataInicio && dataFim) {
            params.push(dataInicio, dataFim);
            whereClause = ' WHERE data BETWEEN $1 AND $2';
        }

        console.log('📊 Gerando relatório financeiro com filtro:', whereClause);

        // Dados financeiros principais - CONSULTA CORRIGIDA
        const financeiroResult = await pool.query(`
            SELECT 
                COUNT(*) as total_avarias,
                COALESCE(SUM(valor_estimado), 0) as total_perdas,
                COALESCE(SUM(quantidade), 0) as total_pecas_avariadas,
                COALESCE(ROUND(AVG(valor_estimado), 2), 0) as valor_medio_por_avaria,
                COALESCE(ROUND(MIN(valor_estimado), 2), 0) as menor_valor,
                COALESCE(ROUND(MAX(valor_estimado), 2), 0) as maior_valor,
                COUNT(DISTINCT local_id) as locais_afetados,
                COUNT(DISTINCT tipo_produto_id) as tipos_produto_afetados
            FROM avarias
            ${whereClause}
        `, params);

        // Perdas por mês - CONSULTA CORRIGIDA
        const perdasMensaisResult = await pool.query(`
            SELECT 
                TO_CHAR(data, 'YYYY-MM') as mes,
                TO_CHAR(data, 'MM/YYYY') as mes_formatado,
                COUNT(*) as total_avarias,
                COALESCE(SUM(valor_estimado), 0) as total_perdas,
                COALESCE(SUM(quantidade), 0) as total_pecas
            FROM avarias 
            ${whereClause}
            GROUP BY TO_CHAR(data, 'YYYY-MM'), TO_CHAR(data, 'MM/YYYY')
            ORDER BY mes
            LIMIT 12
        `, params);

        // Top 5 produtos com maiores perdas - CONSULTA CORRIGIDA
        const topProdutosResult = await pool.query(`
            SELECT 
                tp.nome as produto,
                COUNT(*) as total_avarias,
                COALESCE(SUM(a.valor_estimado), 0) as total_perdas,
                COALESCE(SUM(a.quantidade), 0) as total_pecas
            FROM avarias a
            JOIN tipos_produto tp ON a.tipo_produto_id = tp.id
            ${dataInicio && dataFim ? 'WHERE a.data BETWEEN $1 AND $2' : ''}
            GROUP BY tp.nome
            ORDER BY total_perdas DESC
            LIMIT 5
        `, params);

        // Top 5 causas com maiores perdas - CONSULTA CORRIGIDA
        const topCausasResult = await pool.query(`
            SELECT 
                c.nome as causa,
                COUNT(*) as total_avarias,
                COALESCE(SUM(a.valor_estimado), 0) as total_perdas
            FROM avarias a
            JOIN causas c ON a.causa_id = c.id
            ${dataInicio && dataFim ? 'WHERE a.data BETWEEN $1 AND $2' : ''}
            GROUP BY c.nome
            ORDER BY total_perdas DESC
            LIMIT 5
        `, params);

        // Projeção para próximo mês (baseada na média dos últimos 3 meses) - CONSULTA CORRIGIDA
        const projecaoResult = await pool.query(`
            SELECT 
                COALESCE(ROUND(AVG(perdas_mensais), 2), 0) as projecao_proximo_mes
            FROM (
                SELECT 
                    COALESCE(SUM(valor_estimado), 0) as perdas_mensais
                FROM avarias 
                WHERE data >= CURRENT_DATE - INTERVAL '3 months'
                ${dataInicio && dataFim ? ' AND data BETWEEN $1 AND $2' : ''}
                GROUP BY TO_CHAR(data, 'YYYY-MM')
                ORDER BY TO_CHAR(data, 'YYYY-MM') DESC
                LIMIT 3
            ) as ultimos_meses
        `, params);

        console.log('✅ Relatório financeiro gerado com sucesso');

        res.json({
            resumo: financeiroResult.rows[0],
            perdasMensais: perdasMensaisResult.rows,
            topProdutos: topProdutosResult.rows,
            topCausas: topCausasResult.rows,
            projecao: projecaoResult.rows[0],
            periodo: {
                dataInicio: dataInicio || 'Início dos registros',
                dataFim: dataFim || 'Data atual'
            }
        });
    } catch (error) {
        console.error('❌ Erro no relatório financeiro:', error);
        res.status(500).json({ 
            error: 'Erro interno do servidor',
            details: error.message
        });
    }
});

// ROTAS EXISTENTES DA API

app.get('/api/dashboard', async (req, res) => {
    try {
        const totalAvariasResult = await pool.query(
            "SELECT COUNT(*) as total FROM avarias WHERE DATE_PART('month', data) = DATE_PART('month', CURRENT_DATE)"
        );
        
        const valorPerdasResult = await pool.query(
            "SELECT COALESCE(SUM(valor_estimado), 0) as total FROM avarias WHERE DATE_PART('month', data) = DATE_PART('month', CURRENT_DATE)"
        );

        const causaPrincipalResult = await pool.query(`
            SELECT c.nome, COUNT(*) as count 
            FROM avarias a 
            JOIN causas c ON a.causa_id = c.id 
            GROUP BY c.nome 
            ORDER BY count DESC 
            LIMIT 1
        `);

        const produtoMaisAfetadoResult = await pool.query(`
            SELECT tp.nome, COUNT(*) as count 
            FROM avarias a 
            JOIN tipos_produto tp ON a.tipo_produto_id = tp.id 
            GROUP BY tp.nome 
            ORDER BY count DESC 
            LIMIT 1
        `);

        const causasChartResult = await pool.query(`
            SELECT c.nome, COUNT(*) as quantidade
            FROM avarias a 
            JOIN causas c ON a.causa_id = c.id 
            GROUP BY c.nome 
            ORDER BY quantidade DESC
            LIMIT 5
        `);

        const produtosChartResult = await pool.query(`
            SELECT tp.nome, COUNT(*) as quantidade
            FROM avarias a 
            JOIN tipos_produto tp ON a.tipo_produto_id = tp.id 
            GROUP BY tp.nome 
            ORDER BY quantidade DESC
        `);

        const monthlyTrendResult = await pool.query(`
            SELECT 
                TO_CHAR(data, 'YYYY-MM') as mes,
                COUNT(*) as quantidade
            FROM avarias 
            WHERE data >= CURRENT_DATE - INTERVAL '6 months'
            GROUP BY TO_CHAR(data, 'YYYY-MM')
            ORDER BY mes
        `);

        res.json({
            totalAvarias: parseInt(totalAvariasResult.rows[0]?.total) || 0,
            valorPerdas: parseFloat(valorPerdasResult.rows[0]?.total) || 0,
            causaPrincipal: causaPrincipalResult.rows[0]?.nome || 'Nenhuma avaria',
            produtoMaisAfetado: produtoMaisAfetadoResult.rows[0]?.nome || 'Nenhum',
            graficos: {
                causas: causasChartResult.rows,
                produtos: produtosChartResult.rows,
                tendenciaMensal: monthlyTrendResult.rows
            }
        });
    } catch (error) {
        console.error('Erro no dashboard:', error);
        res.status(500).json({ error: 'Erro interno do servidor' });
    }
});

app.post('/api/upload', upload.array('fotos', 5), (req, res) => {
    try {
        if (!req.files || req.files.length === 0) {
            return res.status(400).json({ error: 'Nenhum arquivo enviado' });
        }

        // ✅ CORREÇÃO: Garantir URLs limpas e consistentes
        const fileUrls = req.files.map(file => `/uploads/${file.filename}`);
        
        console.log('📸 Upload realizado - URLs geradas:', fileUrls);
        
        res.json({ 
            success: true,
            urls: fileUrls 
        });
    } catch (error) {
        console.error('Erro no upload:', error);
        res.status(500).json({ error: 'Erro no upload de imagens' });
    }
});

app.get('/api/avarias', async (req, res) => {
    try {
        const { limit, busca, status, causa } = req.query;
        
        let query = `
            SELECT 
                a.id,
                a.data,
                a.hora,
                l.nome as local,
                a.funcionario,
                tp.nome as tipo_produto,
                a.dimensoes,
                a.codigo_produto,
                a.lote,
                a.quantidade,
                ta.nome as tipo_avaria,
                c.nome as causa,
                a.descricao,
                a.valor_estimado as valor,
                a.acoes_corretivas,
                a.fotos,
                a.status
            FROM avarias a
            LEFT JOIN locais l ON a.local_id = l.id
            LEFT JOIN tipos_produto tp ON a.tipo_produto_id = tp.id
            LEFT JOIN tipos_avaria ta ON a.tipo_avaria_id = ta.id
            LEFT JOIN causas c ON a.causa_id = c.id
            WHERE 1=1
        `;
        
        const params = [];
        let paramCount = 0;

        if (busca) {
            paramCount++;
            query += ` AND (a.codigo_produto ILIKE $${paramCount} OR a.funcionario ILIKE $${paramCount} OR l.nome ILIKE $${paramCount})`;
            params.push(`%${busca}%`);
        }
        
        if (status) {
            paramCount++;
            query += ` AND a.status = $${paramCount}`;
            params.push(status);
        }
        
        if (causa) {
            paramCount++;
            query += ` AND a.causa_id = $${paramCount}`;
            params.push(causa);
        }
        
        query += ` ORDER BY a.data DESC, a.created_at DESC`;
        
        if (limit) {
            paramCount++;
            query += ` LIMIT $${paramCount}`;
            params.push(parseInt(limit));
        }
        
        const result = await pool.query(query, params);
        
        const avarias = result.rows.map(row => {
            let fotosArray = [];
            
            if (row.fotos) {
                if (Array.isArray(row.fotos)) {
                    // ✅ CORREÇÃO: Sanitizar cada URL do array
                    fotosArray = row.fotos.map(foto => {
                        if (typeof foto === 'string') {
                            return foto
                                .replace(/^\{?\"/, '')  // Remove {"
                                .replace(/\"\}?$/, '')  // Remove "}
                                .replace(/^\[|\]$/g, '') // Remove [ e ]
                                .trim();
                        }
                        return foto;
                    }).filter(foto => foto && foto !== ''); // Remover URLs vazias
                } else if (typeof row.fotos === 'string') {
                    try {
                        const parsed = JSON.parse(row.fotos);
                        if (Array.isArray(parsed)) {
                            fotosArray = parsed.map(foto => {
                                if (typeof foto === 'string') {
                                    return foto
                                        .replace(/^\{?\"/, '')
                                        .replace(/\"\}?$/, '')
                                        .replace(/^\[|\]$/g, '')
                                        .trim();
                                }
                                return foto;
                            }).filter(foto => foto && foto !== '');
                        } else {
                            // Se for um objeto único, converter para array
                            const cleanUrl = String(parsed)
                                .replace(/^\{?\"/, '')
                                .replace(/\"\}?$/, '')
                                .trim();
                            if (cleanUrl) {
                                fotosArray = [cleanUrl];
                            }
                        }
                    } catch (e) {
                        // Se não for JSON válido, tratar como string simples
                        const cleanUrl = String(row.fotos)
                            .replace(/^\{?\"/, '')
                            .replace(/\"\}?$/, '')
                            .trim();
                        if (cleanUrl) {
                            fotosArray = [cleanUrl];
                        }
                    }
                }
            }

            console.log(`📸 Avaria ${row.id} - Fotos processadas:`, fotosArray);
            
            return {
                id: `AV-${String(row.id).padStart(3, '0')}`,
                data: row.data,
                produto: `${row.tipo_produto} ${row.dimensoes}`,
                local: row.local,
                causa: row.causa,
                quantidade: row.quantidade,
                valor: parseFloat(row.valor),
                status: row.status,
                descricao: row.descricao,
                acoesCorretivas: row.acoes_corretivas,
                fotos: fotosArray,
                tipoProduto: row.tipo_produto,
                dimensoes: row.dimensoes,
                codigo: row.codigo_produto,
                lote: row.lote,
                funcionario: row.funcionario
            };
        });
        
        res.json(avarias);
    } catch (error) {
        console.error('Erro ao buscar avarias:', error);
        res.status(500).json({ error: 'Erro interno do servidor' });
    }
});

app.post('/api/avarias', async (req, res) => {
    try {
        const {
            data, hora, local, funcionario, tipoProduto, dimensoes,
            codigoProduto, lote, quantidade, tipoAvaria, causaProvavel,
            descricao, valorEstimado, acoesCorretivas, fotos
        } = req.body;

        console.log('📸 Dados recebidos para avaria - Fotos:', fotos);

        let fotosArray = [];
        if (fotos) {
            if (Array.isArray(fotos)) {
                // ✅ CORREÇÃO: Sanitizar cada URL do array
                fotosArray = fotos.map(url => {
                    if (typeof url === 'string') {
                        // Remover caracteres JSON problemáticos
                        return url
                            .replace(/^\{?\"/, '')  // Remove {"
                            .replace(/\"\}?$/, '')  // Remove "}
                            .replace(/^\[|\]$/g, '') // Remove [ e ]
                            .trim();
                    }
                    return url;
                }).filter(url => url && url !== ''); // Remover URLs vazias
            } else if (typeof fotos === 'string') {
                try {
                    const parsed = JSON.parse(fotos);
                    if (Array.isArray(parsed)) {
                        fotosArray = parsed.map(url => {
                            if (typeof url === 'string') {
                                return url
                                    .replace(/^\{?\"/, '')
                                    .replace(/\"\}?$/, '')
                                    .replace(/^\[|\]$/g, '')
                                    .trim();
                            }
                            return url;
                        }).filter(url => url && url !== '');
                    } else {
                        fotosArray = [parsed].map(url => {
                            if (typeof url === 'string') {
                                return url
                                    .replace(/^\{?\"/, '')
                                    .replace(/\"\}?$/, '')
                                    .trim();
                            }
                            return url;
                        }).filter(url => url && url !== '');
                    }
                } catch (e) {
                    // Se não for JSON, usar como string simples
                    const cleanUrl = fotos
                        .replace(/^\{?\"/, '')
                        .replace(/\"\}?$/, '')
                        .trim();
                    if (cleanUrl) {
                        fotosArray = [cleanUrl];
                    }
                }
            }
        }

        console.log('📸 URLs sanitizadas:', fotosArray);

        const query = `
            INSERT INTO avarias (
                data, hora, local_id, funcionario, tipo_produto_id, dimensoes,
                codigo_produto, lote, quantidade, tipo_avaria_id, causa_id,
                descricao, valor_estimado, acoes_corretivas, fotos
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
            RETURNING id
        `;

        const result = await pool.query(query, [
            data, hora, local, funcionario, tipoProduto, dimensoes,
            codigoProduto, lote, quantidade, tipoAvaria, causaProvavel,
            descricao, valorEstimado, acoesCorretivas, fotosArray.length > 0 ? fotosArray : null
        ]);

        res.json({ 
            message: 'Avaria registrada com sucesso!',
            id: result.rows[0].id
        });
    } catch (error) {
        console.error('Erro ao registrar avaria:', error);
        res.status(500).json({ error: 'Erro interno do servidor' });
    }
});

app.get('/api/avarias/:id', async (req, res) => {
    try {
        const id = req.params.id.replace('AV-', '');
        
        const query = `
            SELECT 
                a.*,
                l.nome as local_nome,
                tp.nome as tipo_produto_nome,
                ta.nome as tipo_avaria_nome,
                c.nome as causa_nome
            FROM avarias a
            LEFT JOIN locais l ON a.local_id = l.id
            LEFT JOIN tipos_produto tp ON a.tipo_produto_id = tp.id
            LEFT JOIN tipos_avaria ta ON a.tipo_avaria_id = ta.id
            LEFT JOIN causas c ON a.causa_id = c.id
            WHERE a.id = $1
        `;
        
        const result = await pool.query(query, [id]);
        
        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Avaria não encontrada' });
        }
        
        const row = result.rows[0];
        
        let fotosArray = [];
        if (row.fotos) {
            if (Array.isArray(row.fotos)) {
                fotosArray = row.fotos;
            } else if (typeof row.fotos === 'string') {
                try {
                    fotosArray = JSON.parse(row.fotos);
                } catch (e) {
                    fotosArray = [row.fotos];
                }
            }
        }
        
        const avaria = {
            id: `AV-${String(row.id).padStart(3, '0')}`,
            data: row.data,
            produto: `${row.tipo_produto_nome} ${row.dimensoes}`,
            local: row.local_nome,
            causa: row.causa_nome,
            quantidade: row.quantidade,
            valor: parseFloat(row.valor_estimado),
            status: row.status,
            descricao: row.descricao,
            acoesCorretivas: row.acoes_corretivas,
            fotos: fotosArray,
            tipoProduto: row.tipo_produto_nome,
            dimensoes: row.dimensoes,
            codigoProduto: row.codigo_produto,
            lote: row.lote,
            funcionario: row.funcionario
        };
        
        res.json(avaria);
    } catch (error) {
        console.error('Erro ao buscar avaria:', error);
        res.status(500).json({ error: 'Erro interno do servidor' });
    }
});

// Causas
app.get('/api/causas', async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM causas ORDER BY nome');
        res.json(result.rows);
    } catch (error) {
        console.error('Erro ao buscar causas:', error);
        res.status(500).json({ error: 'Erro interno do servidor' });
    }
});

app.post('/api/causas', async (req, res) => {
    try {
        const { nome } = req.body;
        const result = await pool.query('INSERT INTO causas (nome) VALUES ($1) RETURNING id', [nome]);
        res.json({ 
            message: 'Causa adicionada com sucesso!',
            id: result.rows[0].id
        });
    } catch (error) {
        console.error('Erro ao adicionar causa:', error);
        res.status(500).json({ error: 'Erro interno do servidor' });
    }
});

app.delete('/api/causas/:id', async (req, res) => {
    try {
        const { id } = req.params;
        await pool.query('DELETE FROM causas WHERE id = $1', [id]);
        res.json({ message: 'Causa removida com sucesso!' });
    } catch (error) {
        console.error('Erro ao remover causa:', error);
        res.status(500).json({ error: 'Erro interno do servidor' });
    }
});

app.get('/api/locais', async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM locais ORDER BY nome');
        res.json(result.rows);
    } catch (error) {
        console.error('Erro ao buscar locais:', error);
        res.status(500).json({ error: 'Erro interno do servidor' });
    }
});

app.get('/api/produtos', async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM tipos_produto ORDER BY nome');
        res.json(result.rows);
    } catch (error) {
        console.error('Erro ao buscar produtos:', error);
        res.status(500).json({ error: 'Erro interno do servidor' });
    }
});

app.get('/api/tipos-avaria', async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM tipos_avaria ORDER BY nome');
        res.json(result.rows);
    } catch (error) {
        console.error('Erro ao buscar tipos de avaria:', error);
        res.status(500).json({ error: 'Erro interno do servidor' });
    }
});

app.get('/api/configuracoes', async (req, res) => {
    res.json({
        empresaNome: "NextGen - Empresa Potiguar",
        notificacoesEmail: "avarias@nextgen.com.br",
        limiteAvaria: 300,
        notificarCriticas: true
    });
});

app.post('/api/configuracoes', async (req, res) => {
    res.json({ message: 'Configurações salvas com sucesso!' });
});

app.get('/api/relatorios', async (req, res) => {
    res.json([]);
});

app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, '../frontend/index.html'));
});

// Importar o PDF Generator
const PDFGenerator = require('./pdfGenerator');

// 📄 ROTA PARA EXPORTAR ANÁLISE DE CAUSAS EM PDF
app.get('/api/exportar/analise-causas-pdf', async (req, res) => {
    try {
        const { dataInicio, dataFim } = req.query;

        console.log('📊 Gerando PDF - Análise de Causas');

        // Buscar os dados (reutilizando a mesma lógica)
        const params = [];
        let whereClause = '';
        if (dataInicio && dataFim) {
            params.push(dataInicio, dataFim);
            whereClause = ' AND a.data BETWEEN $1 AND $2';
        }

        const result = await pool.query(`
            SELECT 
                c.nome as causa,
                COUNT(a.id) as total_avarias,
                COALESCE(SUM(a.quantidade), 0) as total_pecas,
                COALESCE(SUM(a.valor_estimado), 0) as total_valor,
                COALESCE(ROUND(AVG(a.valor_estimado), 2), 0) as valor_medio_por_avaria,
                ROUND((COUNT(a.id) * 100.0 / NULLIF((SELECT COUNT(*) FROM avarias WHERE 1=1 ${dataInicio && dataFim ? ' AND data BETWEEN $1 AND $2' : ''}), 0)), 2) as percentual_total
            FROM avarias a
            JOIN causas c ON a.causa_id = c.id
            WHERE 1=1 ${whereClause}
            GROUP BY c.nome 
            ORDER BY total_valor DESC
        `, params);

        const totalGeralResult = await pool.query(`
            SELECT 
                COUNT(*) as total_avarias,
                COALESCE(SUM(valor_estimado), 0) as total_valor,
                COALESCE(SUM(quantidade), 0) as total_pecas
            FROM avarias 
            ${dataInicio && dataFim ? 'WHERE data BETWEEN $1 AND $2' : ''}
        `, params);

        const data = {
            analiseCausas: result.rows,
            totais: totalGeralResult.rows[0],
            periodo: {
                dataInicio: dataInicio || 'Início dos registros',
                dataFim: dataFim || 'Data atual'
            }
        };

        // Gerar PDF
        const pdfGenerator = new PDFGenerator();
        pdfGenerator.generateAnaliseCausasPDF(data, res);

    } catch (error) {
        console.error('❌ Erro ao gerar PDF de análise de causas:', error);
        res.status(500).json({ 
            error: 'Erro ao gerar PDF',
            details: error.message 
        });
    }
});

// 💰 ROTA PARA EXPORTAR RELATÓRIO FINANCEIRO EM PDF
app.get('/api/exportar/relatorio-financeiro-pdf', async (req, res) => {
    try {
        const { dataInicio, dataFim } = req.query;

        console.log('💰 Gerando PDF - Relatório Financeiro');

        const params = [];
        let whereClause = '';
        if (dataInicio && dataFim) {
            params.push(dataInicio, dataFim);
            whereClause = ' WHERE data BETWEEN $1 AND $2';
        }

        // Dados financeiros principais
        const financeiroResult = await pool.query(`
            SELECT 
                COUNT(*) as total_avarias,
                COALESCE(SUM(valor_estimado), 0) as total_perdas,
                COALESCE(SUM(quantidade), 0) as total_pecas_avariadas,
                COALESCE(ROUND(AVG(valor_estimado), 2), 0) as valor_medio_por_avaria,
                COALESCE(ROUND(MIN(valor_estimado), 2), 0) as menor_valor,
                COALESCE(ROUND(MAX(valor_estimado), 2), 0) as maior_valor,
                COUNT(DISTINCT local_id) as locais_afetados,
                COUNT(DISTINCT tipo_produto_id) as tipos_produto_afetados
            FROM avarias
            ${whereClause}
        `, params);

        // Perdas por mês
        const perdasMensaisResult = await pool.query(`
            SELECT 
                TO_CHAR(data, 'YYYY-MM') as mes,
                TO_CHAR(data, 'MM/YYYY') as mes_formatado,
                COUNT(*) as total_avarias,
                COALESCE(SUM(valor_estimado), 0) as total_perdas,
                COALESCE(SUM(quantidade), 0) as total_pecas
            FROM avarias 
            ${whereClause}
            GROUP BY TO_CHAR(data, 'YYYY-MM'), TO_CHAR(data, 'MM/YYYY')
            ORDER BY mes
            LIMIT 12
        `, params);

        // Top 5 produtos com maiores perdas
        const topProdutosResult = await pool.query(`
            SELECT 
                tp.nome as produto,
                COUNT(*) as total_avarias,
                COALESCE(SUM(a.valor_estimado), 0) as total_perdas,
                COALESCE(SUM(a.quantidade), 0) as total_pecas
            FROM avarias a
            JOIN tipos_produto tp ON a.tipo_produto_id = tp.id
            ${dataInicio && dataFim ? 'WHERE a.data BETWEEN $1 AND $2' : ''}
            GROUP BY tp.nome
            ORDER BY total_perdas DESC
            LIMIT 5
        `, params);

        // Top 5 causas com maiores perdas
        const topCausasResult = await pool.query(`
            SELECT 
                c.nome as causa,
                COUNT(*) as total_avarias,
                COALESCE(SUM(a.valor_estimado), 0) as total_perdas
            FROM avarias a
            JOIN causas c ON a.causa_id = c.id
            ${dataInicio && dataFim ? 'WHERE a.data BETWEEN $1 AND $2' : ''}
            GROUP BY c.nome
            ORDER BY total_perdas DESC
            LIMIT 5
        `, params);

        // Projeção para próximo mês
        const projecaoResult = await pool.query(`
            SELECT 
                COALESCE(ROUND(AVG(perdas_mensais), 2), 0) as projecao_proximo_mes
            FROM (
                SELECT 
                    COALESCE(SUM(valor_estimado), 0) as perdas_mensais
                FROM avarias 
                WHERE data >= CURRENT_DATE - INTERVAL '3 months'
                ${dataInicio && dataFim ? ' AND data BETWEEN $1 AND $2' : ''}
                GROUP BY TO_CHAR(data, 'YYYY-MM')
                ORDER BY TO_CHAR(data, 'YYYY-MM') DESC
                LIMIT 3
            ) as ultimos_meses
        `, params);

        const data = {
            resumo: financeiroResult.rows[0],
            perdasMensais: perdasMensaisResult.rows,
            topProdutos: topProdutosResult.rows,
            topCausas: topCausasResult.rows,
            projecao: projecaoResult.rows[0],
            periodo: {
                dataInicio: dataInicio || 'Início dos registros',
                dataFim: dataFim || 'Data atual'
            }
        };

        // Gerar PDF
        const pdfGenerator = new PDFGenerator();
        pdfGenerator.generateRelatorioFinanceiroPDF(data, res);

    } catch (error) {
        console.error('❌ Erro ao gerar PDF do relatório financeiro:', error);
        res.status(500).json({ 
            error: 'Erro ao gerar PDF',
            details: error.message 
        });
    }
});

app.listen(PORT, () => {
    console.log(`NEXTGEN - Servidor rodando em http://localhost:${PORT}`);
    console.log(`Usuário: adminpotiguar`);
    console.log(`Senha: Asdf@2025`);
});