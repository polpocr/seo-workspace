export type LlmGeoInput = {
  url: string;
  title: string;
  h1: string[];
  h2: string[];
  h3: string[];
  excerpt: string;
  schemaTypes: string[];
  issueCodes: string[];
  heuristicGeo: number;
};

export type LlmGeoResult = {
  geo: number;
  notes: { criterion: string; delta: number }[];
};

const SYSTEM = `Eres un auditor GEO (Generative Engine Optimization). Puntúa 0-100 cómo de lista está una página para motores de IA: respuesta directa, estructura de headings, entidades, citabilidad, FAQ implícita, claridad. No inventes datos del negocio. Responde solo JSON: {"geo":number,"notes":[{"criterion":string,"delta":number}]}. delta es el ajuste respecto a 100, negativo si resta.`;

export function parseLlmGeoJson(raw: string): LlmGeoResult | null {
  const trimmed = raw.trim();
  const start = trimmed.indexOf('{');
  const end = trimmed.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try {
    const j: unknown = JSON.parse(trimmed.slice(start, end + 1));
    if (!j || typeof j !== 'object') return null;
    const geo = (j as { geo?: unknown }).geo;
    if (typeof geo !== 'number' || !Number.isFinite(geo)) return null;
    const notesRaw = (j as { notes?: unknown }).notes;
    const notes: { criterion: string; delta: number }[] = [];
    if (Array.isArray(notesRaw)) {
      for (const n of notesRaw) {
        if (!n || typeof n !== 'object') continue;
        const criterion = (n as { criterion?: unknown }).criterion;
        const delta = (n as { delta?: unknown }).delta;
        if (typeof criterion !== 'string' || typeof delta !== 'number' || !Number.isFinite(delta)) continue;
        notes.push({ criterion, delta });
      }
    }
    return { geo: Math.max(0, Math.min(100, Math.round(geo))), notes };
  } catch {
    return null;
  }
}

export async function mapPool<T>(items: T[], concurrency: number, fn: (item: T) => Promise<void>): Promise<void> {
  if (!items.length) return;
  let i = 0;
  const n = Math.max(1, Math.min(concurrency, items.length));
  await Promise.all(
    Array.from({ length: n }, async () => {
      while (i < items.length) {
        const idx = i;
        i += 1;
        const item = items[idx];
        if (item !== undefined) await fn(item);
      }
    }),
  );
}

export async function scoreGeoWithLlm(apiKey: string, input: LlmGeoInput): Promise<LlmGeoResult | null> {
  try {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        authorization: `Bearer ${apiKey}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        temperature: 0,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: SYSTEM },
          { role: 'user', content: JSON.stringify(input) },
        ],
      }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    return parseLlmGeoJson(data.choices?.[0]?.message?.content ?? '');
  } catch {
    return null;
  }
}
