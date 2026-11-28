// Respuesta original de GitHub Copilot (28/nov/2026), sin cambios.
// Pregunta: ejemplo básico de cómo consumir una API externa REST desde Node.js (Express) y manejar
// su respuesta, con la Free Dictionary API en GET /api/diccionario/:palabra e incluyendo manejo de errores.
const express = require("express");

const app = express();

app.get("/api/diccionario/:palabra", async (req, res) => {
  const palabra = req.params.palabra;

  try {
    const respuesta = await fetch(
      `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(palabra)}`
    );

    if (respuesta.status === 404) {
      return res.status(404).json({ error: "Palabra no encontrada" });
    }

    if (!respuesta.ok) {
      return res.status(502).json({ error: "Error al consultar el diccionario" });
    }

    const datos = await respuesta.json();
    return res.json(datos);
  } catch (error) {
    console.error("Error consultando la API:", error);
    return res.status(502).json({ error: "No se pudo completar la consulta" });
  }
});

app.listen(3000, () => {
  console.log("Servidor escuchando en http://localhost:3000");
});

// Explicación de Copilot: la ruta codifica la palabra antes de incluirla en la URL y devuelve la respuesta
// de la API. Si no existe, responde 404; ante otros errores de la API o de conexión, responde 502.
// Requiere Node.js 18 o posterior para usar fetch integrado.
