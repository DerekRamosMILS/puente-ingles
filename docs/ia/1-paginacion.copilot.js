// Respuesta original de GitHub Copilot (28/nov/2026), sin cambios.
// Pregunta: ejemplo de paginación en GET con Express.js y MySQL usando mysql2 con promesas.
const express = require('express');
const mysql = require('mysql2/promise');

const app = express();

const pool = mysql.createPool({
  host: 'localhost',
  user: 'tu_usuario',
  password: 'tu_contraseña',
  database: 'tu_base_de_datos',
});

app.get('/api/users', async (req, res, next) => {
  const page = Number.parseInt(req.query.page, 10) || 1;
  const limit = Number.parseInt(req.query.limit, 10) || 10;

  if (page < 1 || limit < 1 || limit > 100) {
    return res.status(400).json({
      error: 'page debe ser >= 1 y limit debe estar entre 1 y 100',
    });
  }

  const offset = (page - 1) * limit;

  try {
    const [countRows] = await pool.execute(
      'SELECT COUNT(*) AS total FROM users'
    );
    const total = Number(countRows[0].total);

    const [records] = await pool.execute(
      'SELECT * FROM users ORDER BY id LIMIT ? OFFSET ?',
      [limit, offset]
    );

    res.json({
      data: records,
      meta: {
        total,
        totalPages: Math.ceil(total / limit),
        currentPage: page,
      },
    });
  } catch (error) {
    next(error);
  }
});

app.listen(3000);

// Explicación de Copilot: page y limit llegan por query string, por ejemplo /api/users?page=2&limit=10.
// El COUNT(*) obtiene el total y LIMIT/OFFSET recupera los registros de esa página; los parámetros
// se pasan por separado para evitar interpolarlos en SQL.
