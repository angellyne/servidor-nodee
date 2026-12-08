const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');

const app = express();
const port = 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(__dirname)); // Permite servir os HTMLs da pasta

const connection = mysql.createConnection({
  host: '127.0.0.1',
  user: 'root',
  password: '',
  database: 'educontrol'
});

connection.connect((err) => {
  if (err) {
    console.error('Erro ao conectar ao MySQL: ', err.stack);
    return;
  }
  console.log('Conectado ao MySQL com sucesso!');

  // Criando tabelas EXATAMENTE como o diagrama oficial (nomes no singular)
  const queries = [
    `CREATE TABLE IF NOT EXISTS escola (
      id_escola INT AUTO_INCREMENT PRIMARY KEY,
      nome VARCHAR(255) NOT NULL,
      endereco VARCHAR(255) NOT NULL,
      cnpj VARCHAR(18) NOT NULL,
      telefone VARCHAR(20)
    )`,
    `CREATE TABLE IF NOT EXISTS professor (
      id_professor INT AUTO_INCREMENT PRIMARY KEY,
      nome VARCHAR(255) NOT NULL,
      cpf VARCHAR(14) NOT NULL UNIQUE,
      data_nascimento DATE,
      email VARCHAR(255) NOT NULL UNIQUE,
      id_escola INT,
      FOREIGN KEY (id_escola) REFERENCES escola(id_escola)
    )`,
    `CREATE TABLE IF NOT EXISTS aluno (
      id_aluno INT AUTO_INCREMENT PRIMARY KEY,
      nome VARCHAR(255) NOT NULL,
      cpf VARCHAR(14),
      data_nascimento DATE,
      link_foto VARCHAR(255),
      id_turma INT
    )`,
    `CREATE TABLE IF NOT EXISTS turma (
      id_turma INT AUTO_INCREMENT PRIMARY KEY,
      serie VARCHAR(100) NOT NULL,
      quantidade_aluno INT DEFAULT 0,
      chamada INT,
      ano_letivo INT NOT NULL,
      id_escola INT,
      FOREIGN KEY (id_escola) REFERENCES escola(id_escola)
    )`,
    `CREATE TABLE IF NOT EXISTS disciplina (
      id_disciplina INT AUTO_INCREMENT PRIMARY KEY,
      nome VARCHAR(100) NOT NULL,
      carga_horaria INT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS turma_disciplina_professor (
      id_turma INT,
      id_disciplina INT,
      id_professor INT,
      PRIMARY KEY (id_turma, id_disciplina, id_professor),
      FOREIGN KEY (id_turma) REFERENCES turma(id_turma),
      FOREIGN KEY (id_disciplina) REFERENCES disciplina(id_disciplina),
      FOREIGN KEY (id_professor) REFERENCES professor(id_professor)
    )`,
    `CREATE TABLE IF NOT EXISTS matricula (
      id_matricula INT AUTO_INCREMENT PRIMARY KEY,
      numero_matricula VARCHAR(50) NOT NULL UNIQUE,
      cpf VARCHAR(14),
      nome VARCHAR(255),
      comprovante_residencia VARCHAR(255),
      data_matricula DATETIME DEFAULT CURRENT_TIMESTAMP,
      status VARCHAR(50),
      id_aluno INT,
      FOREIGN KEY (id_aluno) REFERENCES aluno(id_aluno)
    )`,
    `CREATE TABLE IF NOT EXISTS historico_presenca (
      id_historico INT AUTO_INCREMENT PRIMARY KEY,
      data DATE NOT NULL,
      hora_entrada TIME,
      hora_saida TIME,
      entrada_aluno DATETIME,
      saida_aluno DATETIME,
      status_presenca VARCHAR(20),
      id_aluno INT,
      FOREIGN KEY (id_aluno) REFERENCES aluno(id_aluno)
    )`
  ];

  queries.forEach(q => connection.query(q, (err) => { if (err) console.error('Erro ao criar tabela:', err.message); }));
});

// ==========================================
// ROTAS DA API (Adequadas ao singular)
// ==========================================

// --- ESCOLAS ---
app.get('/escolas', (req, res) => connection.query('SELECT * FROM escola', (err, r) => res.json(r)));
app.post('/escolas', (req, res) => {
  const { nome, endereco, cnpj, telefone } = req.body;
  connection.query('INSERT INTO escola (nome, endereco, cnpj, telefone) VALUES (?, ?, ?, ?)', [nome, endereco, cnpj, telefone], (err, r) => res.json(r));
});

// --- PROFESSORES ---
app.get('/professores', (req, res) => {
  const sql = `SELECT p.*, e.nome AS escola FROM professor p LEFT JOIN escola e ON p.id_escola = e.id_escola`;
  connection.query(sql, (err, r) => res.json(r));
});
app.post('/professores', (req, res) => {
  const { nome, cpf, email, id_escola } = req.body;
  connection.query('INSERT INTO professor (nome, cpf, email, id_escola) VALUES (?, ?, ?, ?)', [nome, cpf, email, id_escola], (err, r) => {
    if (err) return res.status(500).json({ erro: err.message });
    res.json(r);
  });
});

// --- DISCIPLINAS ---
app.get('/disciplinas', (req, res) => connection.query('SELECT * FROM disciplina', (err, r) => res.json(r)));
app.post('/disciplinas', (req, res) => {
  const { nome, carga_horaria } = req.body;
  connection.query('INSERT INTO disciplina (nome, carga_horaria) VALUES (?, ?)', [nome, carga_horaria], (err, r) => res.json(r));
});

// --- TURMAS ---
app.get('/turmas', (req, res) => connection.query('SELECT * FROM turma', (err, r) => res.json(r)));
app.post('/turmas', (req, res) => {
  const { serie, ano_letivo, chamada, capacidade, id_escola } = req.body;
  connection.query('INSERT INTO turma (serie, ano_letivo, chamada, quantidade_aluno, id_escola) VALUES (?, ?, ?, ?, ?)', [serie, ano_letivo, chamada, capacidade, id_escola], (err, r) => res.json(r));
});

// --- MATRIZ ---
app.get('/matriz', (req, res) => {
  const sql = `SELECT m.*, t.serie AS turma, d.nome AS disciplina, p.nome AS professor FROM turma_disciplina_professor m JOIN turma t ON m.id_turma = t.id_turma JOIN disciplina d ON m.id_disciplina = d.id_disciplina JOIN professor p ON m.id_professor = p.id_professor`;
  connection.query(sql, (err, r) => res.json(r));
});
app.post('/matriz', (req, res) => {
  const { id_turma, id_disciplina, id_professor } = req.body;
  connection.query('INSERT INTO turma_disciplina_professor (id_turma, id_disciplina, id_professor) VALUES (?, ?, ?)', [id_turma, id_disciplina, id_professor], (err, r) => res.json(r));
});

// --- ALUNOS ---
app.get('/alunos', (req, res) => connection.query('SELECT * FROM aluno', (err, r) => res.json(r)));
app.post('/alunos', (req, res) => {
  const { nome, cpf, data_nascimento } = req.body;
  connection.query('INSERT INTO aluno (nome, cpf, data_nascimento) VALUES (?, ?, ?)', [nome, cpf, data_nascimento], (err, r) => res.json(r));
});

// --- MATRÍCULAS (Implementado!) ---
app.get('/matriculas', (req, res) => {
  const sql = `SELECT m.*, a.nome AS aluno FROM matricula m JOIN aluno a ON m.id_aluno = a.id_aluno`;
  connection.query(sql, (err, r) => res.json(r));
});
app.post('/matriculas', (req, res) => {
  const { id_aluno, periodo_letivo } = req.body; // O front envia periodo_letivo
  const numMatricula = 'MAT-' + Math.floor(Math.random() * 1000000); // Gera número único
  connection.query('INSERT INTO matricula (numero_matricula, id_aluno, status) VALUES (?, ?, ?)', [numMatricula, id_aluno, 'Ativa'], (err, r) => res.json(r));
});

// --- FREQUÊNCIA (Implementado!) ---
app.get('/frequencia', (req, res) => {
  const sql = `SELECT h.*, a.nome AS aluno FROM historico_presenca h JOIN aluno a ON h.id_aluno = a.id_aluno`;
  connection.query(sql, (err, r) => res.json(r));
});
app.post('/frequencia', (req, res) => {
  const { id_aluno, data, hora_entrada, hora_saida, status } = req.body;
  connection.query('INSERT INTO historico_presenca (id_aluno, data, hora_entrada, hora_saida, status_presenca) VALUES (?, ?, ?, ?, ?)', 
  [id_aluno, data, hora_entrada, hora_saida, status], (err, r) => res.json(r));
});

app.listen(port, () => {
  console.log(`Servidor rodando em http://localhost:${port}/`);
});