// Supabase Edge Function: parse-quote-request
// Analiza mensajes de WhatsApp y/o archivos PDF/imagen usando Gemini Flash Latest
// (con fallback automático a gemini-flash-lite-latest si devuelve 404, 429 o 503)
// para extraer partidas estructuradas empatadas contra el Tarifario v4.
// Secret requerido: GEMINI_API_KEY (configurar con `supabase secrets set GEMINI_API_KEY=...`)

declare const Deno: {
  env: {
    get(key: string): string | undefined;
  };
  serve(handler: (req: Request) => Response | Promise<Response>): void;
};

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB
const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
]);

interface CatalogSummaryItem {
  code: string;
  name: string;
  billing_unit: string;
  category: string;
}

interface CurrentPaperItem {
  id?: string;
  code: string;
  name: string;
  grammage: string;
  sheet_width_cm: number;
  sheet_height_cm: number;
  price_per_millar: number;
}

interface RequestPayload {
  mode?: 'quote' | 'lozano_prices';
  text?: string;
  fileBase64?: string;
  mimeType?: string;
  catalogSummary?: CatalogSummaryItem[];
  pdfText?: string;
  currentPapers?: CurrentPaperItem[];
}

const FALLBACK_STATUS_CODES = new Set([404, 429, 503]);

async function callGeminiJson(
  apiKey: string,
  parts: Array<Record<string, unknown>>
): Promise<{ parsed: any } | { errorResponse: Response }> {
  const modelsToTry = ['gemini-flash-latest', 'gemini-flash-lite-latest'];
  const requestBody = JSON.stringify({
    contents: [{ role: 'user', parts }],
    generationConfig: {
      responseMimeType: 'application/json',
      temperature: 0.1,
    },
  });

  let geminiRes: Response | null = null;
  let lastErrorText = '';
  let usedModel = modelsToTry[0];
  const attemptedStatuses: number[] = [];

  for (let i = 0; i < modelsToTry.length; i++) {
    usedModel = modelsToTry[i];
    const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${usedModel}:generateContent?key=${encodeURIComponent(
      apiKey
    )}`;

    geminiRes = await fetch(geminiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: requestBody,
    });

    if (geminiRes.ok) {
      break;
    }

    attemptedStatuses.push(geminiRes.status);
    lastErrorText = await geminiRes.text();
    console.error(`Error de API Gemini (${usedModel}):`, geminiRes.status, lastErrorText);

    // Fallback automático si el modelo principal devuelve 404, 429 (rate limit) o 503 (high demand)
    if (!FALLBACK_STATUS_CODES.has(geminiRes.status) || i === modelsToTry.length - 1) {
      break;
    }
    if (geminiRes.status === 503) {
      console.warn(
        `Modelo ${usedModel} devolvió 503; esperando 2s antes de reintentar con ${modelsToTry[i + 1]}...`
      );
      await new Promise((resolve) => setTimeout(resolve, 2000));
    } else {
      console.warn(
        `Modelo ${usedModel} devolvió ${geminiRes.status}; reintentando con ${modelsToTry[i + 1]}...`
      );
    }
  }

  if (!geminiRes || !geminiRes.ok) {
    const status = geminiRes ? geminiRes.status : 500;
    const allOverloaded =
      attemptedStatuses.length === modelsToTry.length &&
      attemptedStatuses.every((code) => code === 503 || code === 429);

    if (allOverloaded) {
      return {
        errorResponse: jsonResponse(
          {
            ok: false,
            errorCode: 'AI_OVERLOADED',
            error:
              'El servicio de IA está saturado en este momento. Por favor, intenta de nuevo en unos segundos.',
          },
          200
        ),
      };
    }

    return {
      errorResponse: jsonResponse(
        {
          error: `Gemini API devolvió error (${status}) con modelo ${usedModel}. Verifica GEMINI_API_KEY y cuota disponible.`,
        },
        502
      ),
    };
  }

  const geminiJson = await geminiRes.json();
  const candidateText =
    geminiJson?.candidates?.[0]?.content?.parts
      ?.map((p: any) => (typeof p?.text === 'string' ? p.text : ''))
      .join('') || '';

  if (!candidateText.trim()) {
    return {
      errorResponse: jsonResponse(
        { error: 'Gemini no devolvió contenido analizable. Intenta con un archivo o texto más claro.' },
        502
      ),
    };
  }

  return { parsed: extractJsonObject(candidateText) };
}

function normalizeLozanoUpdates(raw: any, currentPapers: CurrentPaperItem[]) {
  const byCode = new Map(
    currentPapers.map((p) => [String(p.code || '').trim().toUpperCase(), p])
  );
  const rawUpdates = Array.isArray(raw?.updates) ? raw.updates : [];
  const seen = new Set<string>();
  const updates = [];

  for (const item of rawUpdates) {
    const code = String(item?.code || '').trim().toUpperCase();
    if (!code || seen.has(code)) continue;
    const match = byCode.get(code);
    if (!match) continue;

    const newPrice = normalizeNumber(item?.new_price);
    if (!newPrice || newPrice <= 0) continue;

    const rawConf = String(item?.confidence || '').toUpperCase();
    const confidence: 'HIGH' | 'MEDIUM' | 'LOW' =
      rawConf === 'HIGH' || rawConf === 'MEDIUM' || rawConf === 'LOW' ? rawConf : 'MEDIUM';

    seen.add(code);
    updates.push({
      id: match.id || '',
      code: match.code,
      name: match.name,
      current_price: Number(match.price_per_millar),
      new_price: Math.round(newPrice * 100) / 100,
      confidence,
      source_line:
        typeof item?.source_line === 'string' ? item.source_line.trim() : '',
    });
  }

  return { updates };
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...CORS_HEADERS,
      'Content-Type': 'application/json; charset=utf-8',
    },
  });
}

function stripDataUrlPrefix(base64: string): string {
  const idx = base64.indexOf(',');
  if (idx !== -1 && base64.slice(0, idx).includes('base64')) {
    return base64.slice(idx + 1).trim();
  }
  return base64.trim();
}

function extractJsonObject(rawText: string): any {
  const trimmed = rawText.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenced?.[1]) {
      return JSON.parse(fenced[1].trim());
    }
    const firstBrace = trimmed.indexOf('{');
    const lastBrace = trimmed.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return JSON.parse(trimmed.slice(firstBrace, lastBrace + 1));
    }
    throw new Error('La respuesta del modelo no contiene JSON válido.');
  }
}

function normalizeNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const num = Number(value);
  return Number.isFinite(num) && num >= 0 ? num : null;
}

function normalizeResult(raw: any, validCodes: Set<string>) {
  const projectTitle =
    typeof raw?.project_title === 'string' && raw.project_title.trim()
      ? raw.project_title.trim()
      : 'Cotización importada';

  const rawHint = raw?.client_hint && typeof raw.client_hint === 'object' ? raw.client_hint : {};
  const clientHint: Record<string, string> = {};
  for (const key of ['name', 'phone', 'email', 'rfc'] as const) {
    if (typeof rawHint[key] === 'string' && rawHint[key].trim()) {
      clientHint[key] = rawHint[key].trim();
    }
  }

  const rawItems = Array.isArray(raw?.items) ? raw.items : [];
  const items = rawItems.map((it: any) => {
    const candidateCode =
      typeof it?.matched_code === 'string' ? it.matched_code.trim().toUpperCase() : null;
    const matchedCode = candidateCode && validCodes.has(candidateCode) ? candidateCode : null;

    const rawConfidence = String(it?.confidence || '').toUpperCase();
    const confidence: 'HIGH' | 'MEDIUM' | 'LOW' =
      rawConfidence === 'HIGH' || rawConfidence === 'MEDIUM' || rawConfidence === 'LOW'
        ? rawConfidence
        : matchedCode
        ? 'MEDIUM'
        : 'LOW';

    const quantityNum = normalizeNumber(it?.quantity);
    const widthM = normalizeNumber(it?.width_m);
    const heightM = normalizeNumber(it?.height_m);

    return {
      matched_code: matchedCode,
      raw_description:
        typeof it?.raw_description === 'string' && it.raw_description.trim()
          ? it.raw_description.trim()
          : 'Partida detectada',
      quantity: quantityNum && quantityNum > 0 ? quantityNum : 1,
      width_m: widthM && widthM > 0 ? widthM : null,
      height_m: heightM && heightM > 0 ? heightM : null,
      use_nesting: Boolean(it?.use_nesting),
      notes: typeof it?.notes === 'string' ? it.notes.trim() : '',
      confidence: matchedCode ? confidence : 'LOW',
      warning:
        typeof it?.warning === 'string' && it.warning.trim()
          ? it.warning.trim()
          : !matchedCode
          ? 'No se encontró coincidencia exacta en el Tarifario v4; selecciona el producto manualmente.'
          : null,
    };
  });

  return {
    project_title: projectTitle,
    client_hint: Object.keys(clientHint).length > 0 ? clientHint : undefined,
    items,
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Método no permitido. Usa POST.' }, 405);
  }

  const apiKey = Deno.env.get('GEMINI_API_KEY');
  if (!apiKey) {
    return jsonResponse(
      {
        error:
          'Falta la variable de entorno GEMINI_API_KEY en la Edge Function. Configúrala con: supabase secrets set GEMINI_API_KEY=tu_clave',
      },
      500
    );
  }

  let body: RequestPayload;
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: 'El cuerpo de la petición no es JSON válido.' }, 400);
  }

  // Modo especial: actualización de precios de Papelera Lozano desde texto extraído de PDF
  if (body.mode === 'lozano_prices') {
    const pdfText = typeof body.pdfText === 'string' ? body.pdfText.trim() : '';
    const currentPapers = Array.isArray(body.currentPapers) ? body.currentPapers : [];

    if (!pdfText) {
      return jsonResponse({ error: 'Falta el texto extraído del PDF (pdfText).' }, 400);
    }
    if (currentPapers.length === 0) {
      return jsonResponse({ error: 'Falta la lista de papeles actuales (currentPapers).' }, 400);
    }

    const lozanoPrompt = [
      'Eres un asistente especializado en compras para imprenta en México.',
      'Empata cada papel del catálogo actual (por nombre, gramaje y medida de pliego en cm) con su precio por MILLAR (MXN) en el texto extraído de la lista de precios de Papelera Lozano.',
      'Devuelve ESTRICTAMENTE JSON válido con esta estructura exacta (sin markdown ni texto extra):',
      '{',
      '  "updates": [',
      '    {',
      '      "id": "id del papel en currentPapers",',
      '      "code": "código exacto del papel en currentPapers",',
      '      "name": "nombre del papel",',
      '      "current_price": 0,',
      '      "new_price": 0,',
      '      "confidence": "HIGH | MEDIUM | LOW",',
      '      "source_line": "línea exacta del PDF de donde se tomó el precio"',
      '    }',
      '  ]',
      '}',
      'Reglas obligatorias:',
      '- Incluye ÚNICAMENTE los papeles de currentPapers para los que encuentres un precio por millar claro en pdfText.',
      '- NO inventes códigos ni precios. Si un precio está por pliego y es evidente, multiplícalo por 1000 para reportarlo por millar y marca confidence: "MEDIUM".',
      '- Verifica cuidadosamente el gramaje (ej. 150 g ≠ 200 g) y la medida (ej. 57×87 ≠ 70×95).',
    ].join('\n');

    try {
      const result = await callGeminiJson(apiKey, [
        { text: lozanoPrompt },
        { text: `Catálogo actual (currentPapers):\n${JSON.stringify(currentPapers)}` },
        { text: `Líneas extraídas del PDF de Papelera Lozano:\n${pdfText.slice(0, 45000)}` },
      ]);
      if ('errorResponse' in result) return result.errorResponse;
      return jsonResponse(normalizeLozanoUpdates(result.parsed, currentPapers), 200);
    } catch (err: any) {
      console.error('Excepción en modo lozano_prices:', err);
      return jsonResponse(
        { error: err?.message || 'Error interno analizando precios de Papelera Lozano.' },
        500
      );
    }
  }

  const text = typeof body.text === 'string' ? body.text.trim() : '';
  const rawBase64 = typeof body.fileBase64 === 'string' ? stripDataUrlPrefix(body.fileBase64) : '';
  const rawMime = typeof body.mimeType === 'string' ? body.mimeType.trim().toLowerCase() : '';
  const normalizedMime = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;
  const catalogSummary = Array.isArray(body.catalogSummary) ? body.catalogSummary : [];

  if (!text && !rawBase64) {
    return jsonResponse(
      { error: 'Envía texto de WhatsApp y/o un archivo PDF o imagen para analizar.' },
      400
    );
  }

  if (rawBase64) {
    const estimatedBytes = Math.floor((rawBase64.length * 3) / 4);
    if (estimatedBytes > MAX_FILE_BYTES) {
      return jsonResponse({ error: 'El archivo excede el límite máximo permitido de 10 MB.' }, 413);
    }
    if (!ALLOWED_MIME_TYPES.has(normalizedMime)) {
      return jsonResponse(
        { error: `Tipo de archivo no soportado (${normalizedMime || 'desconocido'}). Usa PDF, PNG, JPG o WEBP.` },
        400
      );
    }
  }

  const validCodes = new Set(
    catalogSummary.map((item) => String(item?.code || '').trim().toUpperCase()).filter(Boolean)
  );

  const systemPrompt = [
    'Eres un asistente comercial experto en imprenta, gran formato, señalización, rígidos, DTF, digital láser, offset, estructuras, playeras y promocionales en México.',
    'Analiza la solicitud del cliente (texto de WhatsApp y/o PDF/imagen adjunta) y empata cada partida con el catálogo del Tarifario v4 proporcionado.',
    'Devuelve ESTRICTAMENTE un objeto JSON válido con esta estructura exacta (sin markdown ni texto extra):',
    '{',
    '  "project_title": "string (título breve y ejecutivo del proyecto)",',
    '  "client_hint": { "name": "string opcional", "phone": "string opcional", "email": "string opcional", "rfc": "string opcional" },',
    '  "items": [',
    '    {',
    '      "matched_code": "código exacto del catálogo proporcionado o null si no hay coincidencia clara",',
    '      "raw_description": "descripción original del cliente",',
    '      "quantity": 1,',
    '      "width_m": null,',
    '      "height_m": null,',
    '      "use_nesting": false,',
    '      "notes": "acabados, colores o detalles detectados (ej. con ojillos, laminado mate, fondo amarillo)",',
    '      "confidence": "HIGH | MEDIUM | LOW",',
    '      "warning": "string opcional si falta medida, material o requiere confirmación"',
    '    }',
    '  ]',
    '}',
    'Reglas obligatorias:',
    '- Convierte SIEMPRE todas las medidas a metros en width_m y height_m (ej. 50 cm -> 0.5, 300 mm -> 0.3, 1.50 m -> 1.5). Si no se especifica medida, usa null.',
    '- Usa use_nesting: true únicamente cuando se trate de etiquetas, stickers o piezas múltiples cortadas en rollo o en placa rígida (ej. "1000 etiquetas de 5x10 cm", "12 letreros de 30x40 cm en PVC").',
    '- Usa use_nesting: false para lonas o viniles vendidos por área directa, productos por hoja/pieza estándar, playeras, estructuras o promocionales.',
    '- matched_code debe ser EXACTAMENTE uno de los códigos del catálogo enviado o null si no estás seguro.',
    '- Si el cliente pide un acabado ya incluido en el material (ej. vinil impreso laminado y corte a registro), prefiere el SKU combinado (ECO-013, ECO-012, UV-007, UV-008, RIG-007..009).',
    '- Asigna confidence: "LOW" o "MEDIUM" y explica en warning cuando falten medidas, material ambiguo o haya baja certeza.',
    '- Si hay varias partidas en una tabla o mensaje, extrae TODAS por separado.',
  ].join('\n');

  const compactCatalog = JSON.stringify(catalogSummary);
  const parts: Array<Record<string, unknown>> = [
    { text: systemPrompt },
    { text: `Catálogo Tarifario v4 disponible:\n${compactCatalog}` },
  ];

  if (text) {
    parts.push({ text: `Texto / mensaje del cliente:\n${text}` });
  }

  if (rawBase64) {
    parts.push({
      inlineData: {
        mimeType: normalizedMime,
        data: rawBase64,
      },
    });
  }

  try {
    const result = await callGeminiJson(apiKey, parts);
    if ('errorResponse' in result) return result.errorResponse;
    const normalized = normalizeResult(result.parsed, validCodes);
    return jsonResponse(normalized, 200);
  } catch (err: any) {
    console.error('Excepción en parse-quote-request:', err);
    return jsonResponse(
      { error: err?.message || 'Error interno procesando la solicitud con Gemini Flash.' },
      500
    );
  }
});
