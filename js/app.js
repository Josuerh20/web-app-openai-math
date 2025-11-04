/**
 * app.js — Calculadora con OpenAI (API Key dinámica desde MockAPI)
 * -----------------------------------------------------------
 * Funcionalidad principal:
 *  1) Obtiene la API Key de OpenAI mediante un GET a MockAPI.
 *  2) Envía la operación matemática escrita por el usuario a OpenAI.
 *  3) La IA responde un JSON con el resultado y la expresión LaTeX.
 *  4) Se muestra la respuesta en pantalla y se renderiza el LaTeX.
 *
 * Elementos que necesitas en el HTML:
 *  - Un input con id="operationInput"
 *  - Dos botones con id="btnEvaluate" y id="btnClear"
 *  - Contenedores con id="resultValue" y id="resultLatex"
 *  - Un elemento para mensajes de estado con id="statusMessage"
 *
 * Requiere MathJax para renderizar el LaTeX en el HTML.
 * -----------------------------------------------------------
 */

// ===============================
// 🔐 1) Obtener la API Key desde MockAPI
// ===============================

/**
 * URL donde resides tu API Key (MockAPI).
 * Este endpoint debe devolver un arreglo JSON como:
 * [
 *   { "id": "1", "apikey": "sk-proj-..." }
 * ]
 */
const API_KEY_URL = "https://690a3d871a446bb9cc21e9d1.mockapi.io/apiKeyOpenAI";

/**
 * Función asíncrona que solicita la API Key desde la MockAPI.
 * @returns {Promise<string>} La API Key para OpenAI.
 * @throws {Error} Si la petición falla o la estructura no es correcta.
 */
async function fetchApiKey() {
  const res = await fetch(API_KEY_URL);

  if (!res.ok) {
    throw new Error(`Error HTTP al obtener API Key: ${res.status}`);
  }

  const data = await res.json(); // MockAPI devuelve un arreglo
  const key = data[0]?.apikey; // Tomar el primer objeto del arreglo

  if (!key) {
    throw new Error("La respuesta no contenía la clave 'apikey'.");
  }

  return key;
}

// ===============================
// 🔗 2) Referencias al DOM
// ===============================

// Botones
const btnEvaluate = document.getElementById("btnEvaluate");
const btnClear = document.getElementById("btnClear");

// Entradas y salidas
const operationInput = document.getElementById("operationInput");
const statusMessage = document.getElementById("statusMessage");
const resultValue = document.getElementById("resultValue");
const resultLatex = document.getElementById("resultLatex");

// ===============================
// 🧩 3) Utilidades de la Interfaz (UI)
// ===============================

/**
 * Cambia el mensaje de estado con estilos.
 * @param {"muted"|"success"|"danger"|null} tone - tipo de estilo visual
 * @param {string} msg - texto que se mostrará
 */
function setStatus(tone, msg) {
  statusMessage.textContent = msg ?? "";
  statusMessage.classList.remove("text-muted", "text-success", "text-danger");
  if (tone) statusMessage.classList.add(`text-${tone}`);
}

/** Muestra indicadores de carga */
function setCalculating() {
  resultValue.innerHTML = '<span class="text-muted">Calculando…</span>';
  resultLatex.innerHTML = '<span class="text-muted">Calculando…</span>';
}

/** Renderiza el resultado y la expresión LaTeX */
function renderResult(resultado, latex) {
  resultValue.textContent = resultado;
  resultLatex.innerHTML = `$$${latex}$$`;

  if (window.MathJax?.typesetPromise) {
    window.MathJax.typesetPromise();
  }
}

/** Limpia toda la interfaz visual */
function clearUI() {
  operationInput.value = "";
  statusMessage.textContent = "";
  resultValue.innerHTML = '<span class="text-muted">Sin resultado aún…</span>';
  resultLatex.innerHTML = '<span class="text-muted">Sin resultado aún…</span>';
}

// ===============================
// ▶️ 4) Evento principal: Evaluar operación
// ===============================

btnEvaluate.addEventListener("click", async () => {
  const operation = operationInput.value.trim();

  // Validación temprana
  if (!operation) {
    setStatus("danger", "Escribe una operación primero.");
    return;
  }

  setStatus("muted", "Obteniendo API Key...");
  setCalculating();

  try {
    // 1) Obtener API Key desde MockAPI
    const OPENAI_API_KEY = await fetchApiKey();
    console.log("✅ API Key obtenida:", OPENAI_API_KEY);

    setStatus("muted", "Consultando OpenAI...");

    // 2) Llamada al endpoint de respuestas de OpenAI
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${OPENAI_API_KEY}`,
      },
      body: JSON.stringify({
        model: "gpt-4.1-mini",
        input: `
          Eres una calculadora matemática.
          Debes evaluar la siguiente operación:

          "${operation}"

          Debes responder solamente este JSON válido:
          {
            "resultado": number,
            "latex": string
          }
          Sin texto extra, sin bloques de código.
        `,
        temperature: 0, // sin creatividad para mantener formato fijo
      }),
    });

    if (!response.ok) {
      const err = await response.text();
      throw new Error(`Error HTTP ${response.status}: ${err}`);
    }

    const data = await response.json();

    // Buscar texto bruto de respuesta
    let rawText = data.output_text || data?.output?.[0]?.content?.[0]?.text;
    if (!rawText) {
      throw new Error("No se encontró texto en la respuesta de OpenAI.");
    }

    // Eliminar ``` si existen
    rawText = rawText.trim();
    if (rawText.startsWith("```")) {
      rawText = rawText.replace(/```/g, "").trim();
    }

    // Intentar parsear el JSON
    let parsed;
    try {
      parsed = JSON.parse(rawText);
    } catch (e) {
      throw new Error("La respuesta no era un JSON válido.");
    }

    // Validar campos
    const { resultado, latex } = parsed;
    if (typeof resultado !== "number" || typeof latex !== "string") {
      throw new Error("Los campos 'resultado' o 'latex' no son válidos.");
    }

    // Mostrar resultados
    renderResult(resultado, latex);
    setStatus("success", "Operación evaluada correctamente ✅");
  } catch (err) {
    console.error(err);
    setStatus("danger", "Ocurrió un error. Revisa la consola.");
    resultValue.innerHTML = '<span class="text-muted">Error…</span>';
    resultLatex.innerHTML = '<span class="text-muted">Error…</span>';
  }
});

// ===============================
// 🧹 5) Evento: Limpiar interfaz
// ===============================

btnClear.addEventListener("click", clearUI);
