# PRD: SEO Workspace

| Campo | Valor |
| --- | --- |
| Producto | SEO Workspace (nombre provisional) |
| Estado | Borrador para validación |
| Versión | 1.3 |
| Fecha | 2026-08-17 |
| Origen | Generalización de las herramientas SEO del admin de Axento. El producto resultante es independiente de ese CMS y de esa marca. |

## 1. Resumen

SaaS multiusuario para auditar sitios web públicos y producir un plan SEO accionable **sin conectar Google Analytics, Search Console ni el CMS del cliente**.

El usuario registra una URL pública. La plataforma rastrea HTML, sitemap y enlaces internos, y entrega:

- Inventario de páginas
- Problemas técnicos y on-page con evidencia
- Scores heurísticos comparables entre auditorías
- Recomendaciones priorizadas
- Keywords y clusters editoriales (sin posiciones reales)
- Briefs, metadatos y borradores exportables

**Promesa:** registrar la URL, obtener un diagnóstico y llevarse el contenido listo para implementarlo en cualquier CMS.

**No promesa:** no hay analítica web. Nada de GA4, Google Tag Manager, tráfico, eventos, conversiones, posiciones, impresiones, CTR ni Core Web Vitals reales.

Fuentes de la v1: HTML público (crawl HTTP), sitemap, enlaces internos, metadatos, keywords manuales, heurísticas, IA, y DOM renderizado on-demand con Playwright. GEO es módulo opcional de la fase 1.1.

## 2. Problema

Las suites SEO comerciales o bien exigen integraciones con Google, o bien están atadas a un único sitio / un CMS. Un consultor o un equipo que trabaja varios dominios de clientes necesita:

1. Auditar un sitio **sin instalar nada** y **sin pedir acceso a GA4/GSC**.
2. Separar datos por dominio y por organización.
3. Ver problemas con evidencia (URL, campo, valor encontrado).
4. Priorizar qué arreglar primero.
5. Generar piezas implementables (title, description, brief, borrador) y exportarlas.

El admin actual de Axento ya cubre crawl, auditoría HTML, recomendaciones y GEO, pero está acoplado a un CMS single-site, a páginas internas (`pages._id`) y a módulos de marca. Este producto extrae esa capacidad y la convierte en una herramienta general.

## 3. Objetivo

Centralizar el diagnóstico y la planificación SEO de múltiples sitios públicos en una herramienta independiente del CMS y de Google.

### Resultados medibles del MVP

No son features. Son condiciones de éxito:

- Un editor crea un proyecto, lanza un crawl y ve inventario + incidencias **sin ninguna cuenta de Google**.
- El tiempo desde “crear proyecto” hasta “ver resumen de auditoría” es menor a 10 minutos en un sitio de ≤100 URLs HTML.
- Dos proyectos de la misma organización nunca mezclan crawls, keywords ni recomendaciones.
- Cada incidencia muestra evidencia reproducible (URL, campo, valor) y una recomendación.
- Viewer no puede disparar crawls, diagnósticos Playwright ni generaciones de IA.
- Toda salida de contenido se edita y se exporta; nada se publica en el sitio analizado.

### Fuera de este documento

Diseño visual y plan de sprints. El stack queda fijado en la sección 4.

## 4. Stack técnico

Monorepo. Un proceso de producto, dos apps.

| Pieza | Tecnología | Rol |
| --- | --- | --- |
| API | NestJS | HTTP, auth, jobs de crawl/diagnóstico/IA, sirve el frontend en prod |
| Datos | MySQL + Prisma | persistencia; Prisma es el único acceso a SQL |
| Web | Vite + React | UI |
| Diagnóstico renderizado | Playwright (Chromium) | DOM después de JS, evidencia visual; no es el crawler masivo |

**Desarrollo:** API y Vite corren en paralelo. Vite hace proxy de `/api` al Nest. Hot reload en ambos.

**Producción:** `vite build` genera estáticos; Nest los sirve junto con la API (mismo origen, un servicio). No hay servidor Node aparte para el frontend.

Estructura mínima:

```
apps/api     NestJS, Prisma, workers
apps/web     Vite + React
packages/    tipos/contratos compartidos solo si hacen falta
```

**Crawl vs Playwright**

- El inventario de hasta 500 URLs se obtiene con HTTP GET del HTML. Barato, paralelo con techo, sin browser.
- Playwright se usa **bajo demanda** para diagnosticar una URL (o un lote chico: home + N peores páginas). Extrae el DOM renderizado, screenshot y discrepancias HTML vs render.
- Playwright no recorre las 500 URLs del crawl. Un Chromium por URL no aguanta ese volumen en el MVP.

Misma política SSRF que el crawler: Playwright no navega a IPs privadas, `file://`, loopback ni metadata cloud.

## 5. Fuera de alcance

### Permanente — analítica GA4 y Google Tag Manager

No entra en ninguna fase. No se conecta, no se audita, no se configura, no se reporta.

- Google Analytics 4 (property, Data API, Measurement Protocol, informes, audiencias)
- Google Tag Manager (contenedores, tags, triggers, variables, preview, debug)
- `dataLayer`, `gtag.js`, IDs `G-` / `GTM-`, disparo de tags, eventos, ecommerce
- Sesiones, usuarios, conversiones, tráfico, funnels, píxeles de medición
- Issues del tipo “falta GTM”, “GA4 no dispara” o “tag mal configurado”
- Playwright no se usa para espiar red de analytics ni validar hits

GSC, si aparece, es fase 2 y opcional. No arrastra GA4 ni GTM.

### MVP y fase 1.1 (además de lo permanente)

- Search Console, posiciones reales, impresiones, clics, CTR
- Publicación en WordPress u otros CMS
- Edición visual del sitio analizado
- Formularios, contactos, biblioteca de medios
- Contenido o módulos específicos de Axento
- Core Web Vitals / CrUX / PageSpeed (Playwright no se vende como Lighthouse)
- Páginas privadas, login, basic auth, IP allowlists
- Recorrer el sitio entero con browser (Playwright no sustituye el crawl HTTP)
- Backlinks de proveedores externos
- Facturación, white label, API pública, webhooks

El historial de auditorías y los scores internos **sí** son producto. No son analítica web.

### Limitación de producto que debe verse en la UI

El crawl HTTP no ejecuta JavaScript. Si el HTML de respuesta viene casi vacío, la UI lo dice y ofrece **diagnosticar con Playwright** esa URL. No se presenta un “SEO score 0” mudo.

## 6. Usuarios

Tres roles. El comprador típico es una agencia o un equipo de contenidos; el usuario diario es el editor SEO.

| Rol | Trabajo que viene a hacer | Puede | No puede |
| --- | --- | --- | --- |
| Admin de organización | Montar la cuenta y los proyectos de clientes | Crear/eliminar proyectos y usuarios, credenciales IA, límites de crawl, ejecutar y borrar auditorías, exportar | — |
| Editor SEO | Diagnosticar y producir entregables | Ejecutar crawls, diagnósticos Playwright y generaciones, keywords, recomendaciones, exportar | Gestionar usuarios ni secretos globales |
| Viewer | Revisar el informe (cliente interno o stakeholder) | Ver proyectos, auditorías, descargar exportaciones | Cambiar config, ejecutar crawl, diagnosticar con Playwright, gastar IA |

Todo control de acceso se aplica en backend. La UI oculta acciones, el API las rechaza.

## 7. Principios

1. La unidad de trabajo es el **proyecto (sitio)**, no una página de un CMS.
2. Multi-sitio desde el modelo inicial: toda entidad operativa lleva `siteId`.
3. El sitio externo es **fuente de solo lectura**. Nunca se escribe en él.
4. El MVP genera y exporta; no publica.
5. Keywords son editoriales. La UI dice que no hay posiciones ni tráfico.
6. GA4 y Google Tag Manager no forman parte del producto. GSC, si se hace, es fase 2 y opcional.
7. El crawler técnico es el núcleo. Sin crawl no hay producto.
8. Heurística ≠ factor oficial de Google. Scores y recomendaciones se etiquetan.
9. GEO es SEO opcional (fase 1.1), no analítica.
10. Se respeta `robots.txt` por defecto. El usuario es responsable de auditar sitios para los que tiene mandato.
11. El crawl HTTP escala el inventario. Playwright diagnostica páginas, no recorre el sitio.

## 8. Flujo principal (MVP)

1. El admin crea la organización y invita editores.
2. El editor crea un proyecto: nombre, URL, idioma, marca, mercado, límite de páginas.
3. La plataforma valida que la URL sea HTTP(S) pública y no pertenezca a redes privadas.
4. Descubre `robots.txt` y sitemaps.
5. Ejecuta un crawl **manual** en background, con progreso visible.
6. Persiste páginas a medida que las rastrea. Un 404 no cancela el crawl.
7. Calcula incidencias y scores.
8. Muestra dashboard: score, conteo de problemas, peores URLs, top issues.
9. El editor abre una URL o un problema, ve evidencia y recomendación.
10. Si el HTML es pobre o la página es SPA, lanza un diagnóstico Playwright de esa URL y compara HTML vs DOM renderizado.
11. Carga keywords (manual o CSV) y, si quiere, pide sugerencias por IA.
12. Genera title/description/brief/borrador, edita, exporta Markdown/HTML/CSV.
13. Más adelante lanza otro crawl y compara contra el anterior.

Fase 1.1 añade crawl programado, PDF, enlace de solo lectura, GEO y competidores.

## 9. Requisitos funcionales

Cada RF indica fase. Si un RF mezcla fases, el comportamiento de fase posterior **no** se implementa en el MVP.

### RF-01 — Proyectos — MVP

Un proyecto = un sitio independiente.

**Campos:** nombre, URL principal, dominio normalizado, marca, idioma principal, país/mercado, descripción opcional del negocio, máximo de páginas por crawl (default 500, tope de org).

**Comportamiento**

- Una organización tiene N proyectos. Un usuario puede estar en varios.
- URL solo HTTP o HTTPS. Se rechazan `localhost`, RFC1918, link-local, metadata services (`169.254.169.254`, etc.).
- El dominio se normaliza (host en minúsculas, sin path, sin `www` forzado: se guarda el host tal cual tras redirección inicial de validación).
- Nada de un proyecto es visible desde otro.

**Aceptación:** crear ≥5 proyectos; datos inmezclables; URL privada rechazada con mensaje claro.

### RF-02 — Dashboard del proyecto — MVP

Muestra: score SEO actual, fecha de última auditoría, páginas rastreadas, conteo crítico/warning/oportunidad, peores páginas, problemas más frecuentes, recomendaciones top, sparkline de score entre crawls, acciones rápidas (nuevo crawl, exportar, keywords).

No muestra tráfico, GA4, GTM ni GSC.

**Fase 1.1:** estado de crawls programados.

### RF-03 — Crawl — MVP (manual) / 1.1 (programado)

**Descubrimiento:** home, sitemap XML, índices de sitemap, enlaces internos, URLs pegadas a mano.

**Config MVP:** máximo de páginas, respetar robots.txt (on por defecto), include/exclude de paths, incluir/excluir subdominios, user-agent identificable (`SEOWorkspaceBot/1.0 (+url-de-producto)`), timeout por página, concurrencia baja y delay entre requests.

**Fase 1.1:** frecuencia semanal o mensual.

**Por cada URL se guarda:** URL final, status HTTP, cadena de redirects, title, meta description, canonical, meta robots, H1–H3, idioma, enlaces in/out, imágenes y alt, JSON-LD, tamaño HTML, profundidad, URL descubridora.

**Reglas**

- Background job. Progreso en UI. Resultados parciales persistidos.
- Cada redirect se revalida contra la política SSRF (no seguir a IPs privadas).
- El crawl masivo **no** ejecuta JavaScript. El diagnóstico renderizado es RF-15 (Playwright, on-demand).
- Idempotencia: re-ejecutar un crawl crea un `CrawlRun` nuevo; no pisa el anterior.
- Cancelable. Estados: `pending | running | completed | cancelled | failed`.
- Error por URL no tumba el run. Se registra y se sigue.

**Aceptación:** sitio con sitemap + enlaces internos produce inventario; 500 URLs es el piso de capacidad del MVP; robots.txt Disallow se respeta.

### RF-04 — Inventario — MVP

Tabla de URLs del último crawl (con selector de crawl histórico).

**Filtros:** status HTTP, indexable, tipo de página (heurística: home, listado, detalle, otro), idioma, score, severidad máxima, canonical sí/no, schema sí/no, profundidad, texto en URL o title.

**Acciones MVP:** abrir auditoría de URL, re-rastrear una URL, diagnosticar con Playwright, copiar URL, exportar selección, comparar campos contra el crawl anterior.

**Fase 1.1:** ignorar incidencia desde la fila (supresión a nivel sitio). En MVP la supresión vive en RF-07.

### RF-05 — Auditoría técnica — MVP

Detecciones mínimas:

- 4xx / 5xx
- Cadenas de redirect >2 y loops
- Title ausente, duplicado, corto (<30) o largo (>60)
- Meta description ausente, duplicada, corta (<70) o larga (>160)
- H1 ausente o múltiple
- Canonical ausente, cruzado a otro host, o contradictorio con la URL final
- noindex / robots bloqueado
- Imágenes sin alt
- Enlaces internos rotos (hacia URLs ya rastreadas o HEAD/GET de muestra)
- Huérfanas (en sitemap o enlaces, no alcanzables desde home)
- Profundidad >4
- Exceso de enlaces internos (>150 como umbral inicial)
- Contenido escaso (<200 palabras en texto visible)
- Duplicación **literal o casi literal** (hash de texto normalizado / title+canonical)
- JSON-LD inválido o tipos recomendados ausentes (Organization, WebSite, Article según tipo de página)
- Sitemap ausente o con URLs de error
- Errores básicos de robots.txt (sintaxis, sitemap referenciado inaccesible)

**Fase 1.1:** duplicación semántica y canibalización por solapamiento de contenido.

Umbrales (30/60, 70/160, 200 palabras, profundidad 4) son defaults editables a nivel org más adelante; en MVP van fijos y documentados en la UI de scores.

### RF-06 — Scores — MVP

Tres scores por página, 0–100, heurísticos, **no oficiales de Google**:

| Score | Mira | Peso inicial en el agregado de página |
| --- | --- | --- |
| SEO | metadatos, indexación, headings, enlaces, imágenes, contenido | 50% |
| AI Readiness | claridad, estructura, respuesta directa, entidades, legibilidad | 30% |
| Rich Results | validez y cobertura de Schema.org | 20% |

El score del proyecto es la media ponderada por importancia de URL: home peso 3, profundidad 1 peso 2, resto peso 1. Solo entran páginas 200 indexables.

**Debe**

- Listar criterios y puntos descontados
- Ser comparable entre crawls (misma fórmula versionada, p. ej. `scoreFormulaVersion: 1`)
- Distinguir evidencia observada vs recomendación heurística, y fuente `http` vs `playwright`

Si cambia la fórmula, los scores históricos no se recalculan en silencio: se muestra la versión.

### RF-07 — Recomendaciones e incidencias — MVP

Cada incidencia:

- código estable (`title_missing`, `canonical_conflict`, …)
- descripción
- evidencia (campo + valor + URL)
- URLs afectadas (agrupable)
- severidad: crítica / alta / media / baja
- impacto estimado y esfuerzo estimado (S/M/L, heurística fija, no ML)
- recomendación y ejemplo de arreglo
- estado en el crawl actual: `open | in_progress | resolved | ignored`

**Severidad**

- Crítica: rastreo, indexación o acceso
- Alta: on-page que afecta snippets o duplicación grave
- Media: optimización recomendada
- Baja: editorial / oportunidad

Las incidencias son **snapshot del crawl**. El estado se copia al siguiente crawl si la misma clave (`code` + URL canónica) sigue existiendo; si desaparece, se marca resuelta automáticamente.

Supresiones (`ignored`) se guardan a nivel sitio para no reabrir el mismo issue en el próximo crawl.

### RF-08 — Keywords y clusters — MVP

Sin GSC. La UI muestra un aviso permanente: “Sin datos de posición, impresiones ni tráfico”.

**MVP:** alta manual, import CSV (`keyword,cluster,intent,targetUrl`), keyword principal/secundarias, intención, URL objetivo, detectar keywords sin URL, detectar canibalización **por asignación** (misma keyword → varias URLs).

**Fase 1.1:** sugerencias IA más agresivas, cobertura semántica, canibalización por contenido.

Sugerir keywords con IA es MVP si hay proveedor configurado; si no, el CSV/manual basta y la acción IA se deshabilita.

### RF-09 — Asesor de contenido — MVP

Entrada: HTML rastreado, titles/headings, keywords, marca/mercado/idioma, páginas ya cubiertas.

Salida: tema, keyword, cluster, intención, prioridad, justificación, outline, enlaces internos sugeridos, posibles caníbales internos, brechas, páginas superficiales o viejas (por señal de contenido escaso o fechas en HTML si existen).

No asume sector SAP ni menciona Axento. No inventa cifras, clientes ni testimonios.

### RF-10 — Generación de contenido — MVP

Generable: meta title, meta description, extracto, outline H2/H3, brief, FAQ, JSON-LD sugerido, borrador, reescritura, alt text.

**Reglas**

- Nunca se publica
- Siempre editable antes de exportar
- Se etiqueta origen: original rastreado vs generado
- Se muestra proveedor y modelo
- El prompt incluye marca, idioma, mercado y “no inventar datos comerciales”
- Se registra coste aproximado (tokens) por generación

**Export MVP:** Markdown, HTML, texto, CSV de metadatos, JSON-LD, portapapeles.

**Fase 1.1:** PDF del informe (RF-12), no de cada pieza.

### RF-11 — Monitor GEO — Fase 1.1

Consultas a motores de IA para ver si la marca aparece. Motores iniciales: OpenAI y Perplexity. Claude/Gemini solo cuando la integración exista de verdad.

Resultados = muestras variables, no cuota de mercado. Fuera del MVP.

### RF-12 — Informes y exportación — MVP parcial

**MVP:** CSV de inventario, CSV de incidencias, export de contenido (RF-10), resumen en pantalla.

**Fase 1.1:** PDF, enlace compartible de solo lectura revocable, paquete completo de auditoría.

El informe 1.1 incluye: ejecutivo, score, distribución, críticos, URLs, recomendaciones top, diff vs crawl anterior, oportunidades de contenido.

### RF-13 — Usuarios y colaboración — MVP

Invitación por email, roles admin/editor/viewer, acceso por proyecto (un usuario puede ser editor en A y viewer en B), audit log de quién lanzó el crawl y quién cambió estado de incidencias, aislamiento entre organizaciones.

**Fase 1.1:** enlaces compartibles revocables (el viewer autenticado cubre el MVP).

### RF-14 — Configuración — MVP

**Proyecto:** URL, marca y aliases, idioma/mercado, límites de crawler, includes/excludes.

**Organización:** usuarios, proveedor IA (OpenAI en MVP), techo de consumo, retención de crawls (default: últimos 20 runs o 90 días, lo que ocurra primero).

**Fase 1.1:** competidores, frecuencia de crawl, más proveedores.

Secretos de proveedores: cifrados en servidor, nunca al browser.

### RF-15 — Diagnóstico Playwright — MVP

Acción on-demand sobre una URL ya del inventario (o la home del proyecto). No es un crawl.

**Qué hace**

- Navega con Chromium (Playwright) aplicando la misma allowlist SSRF.
- Espera red en reposo o timeout corto (p. ej. 10 s).
- Captura: DOM renderizado (title, description, H1–H3, texto visible, canonical, JSON-LD inyectado), status de documentos/red básicos, screenshot, tiempo hasta contenido usable.
- Compara con el HTML del crawl: “vacío en HTTP, contenido en DOM” es una incidencia (`js_rendered_content`), no un score mudo.

**Qué no hace**

- No recorre el sitio.
- No mide Core Web Vitals / Lighthouse.
- No inspecciona GTM, `dataLayer` ni hits de GA4.
- No rellena el inventario de 500 URLs.
- Viewer no puede lanzarlo (gasta CPU).

**Límites MVP:** 1 browser a la vez por organización; techo de diagnósticos por día; resultado persistido y ligado a `CrawledPage` + `CrawlRun`.

**Aceptación:** una SPA con HTML vacío muestra el aviso, el diagnóstico extrae title/H1 del DOM, y la evidencia indica fuente `playwright`.

## 10. Modelo de datos

Todas las entidades de trabajo llevan `organizationId` y, salvo org/user/membership/secret, `siteId`.

```
Organization
  User <> Membership (role, siteIds[])
  AiProviderSecret
  Site
    CrawlRun (config snapshot, status, formulaVersion)
      CrawledPage
      PageScore
      AuditIssue (snapshot; keyed by code+url)
      PageDiagnostic     # Playwright on-demand: dom, screenshot, htmlVsRender
    IssueSuppression (code+url, site-level)
    Keyword / KeywordCluster
    ContentRecommendation
    GeneratedContent
    Export
    Competitor          # 1.1
    GeoQuery / GeoResult # 1.1
```

Un `CrawlRun` es inmutable al completar. Comparar auditorías = diff de dos runs. El dashboard lee el run `completed` más reciente.

## 11. Requisitos no funcionales

### Seguridad

- Bloquear loopback, RFC1918, link-local, metadata cloud, IPv6 equivalente
- Revalidar host/IP en cada redirect
- Cap de tamaño de respuesta y tiempo de download
- El crawl HTTP no ejecuta JS. Playwright sí, solo en el worker de diagnóstico, con la misma allowlist SSRF (incluye bloquear `file://`)
- RBAC en backend
- Secretos cifrados
- Rate limit por organización (crawls, diagnósticos Playwright y llamadas IA)
- Audit log de acciones admin y de gasto (crawl, Playwright, IA)

### Crawl y diagnóstico

- Crawl HTTP: background, progreso, parciales persistidos
- Reintentos con backoff (máx. 2) solo en 429/5xx/timeout
- Concurrencia baja (p. ej. 2) y delay ≥300 ms — techo: sites grandes se cubren con más tiempo, no con hammering
- User-agent identificable y página de contacto
- Playwright: worker del API Nest, nunca en el request de la UI; 1 Chromium a la vez por org; browsers instalados en la imagen de prod
- Jobs (crawl, Playwright, IA) no bloquean el event loop del HTTP: colas en proceso o worker Nest. Sin Redis en el MVP.

### Confiabilidad

- Cancelación
- Estados de run explícitos
- Error por URL
- Idempotencia a nivel de run (no de página entre runs)

### Transparencia

- Cómo se calcula cada score (versión + criterios)
- Qué salió de IA
- Fecha, fuente de la evidencia (`http` | `playwright`) y copy que prohíbe vender heurísticas como ranking factors

### Privacidad

El HTML rastreado puede contener datos personales. Retención acotada. No se usan páginas crawladas para entrenar modelos propios. El usuario debe tener derecho a analizar el dominio.

### Capacidad MVP

≥500 URLs por proyecto por crawl. Un crawl de 500 URLs no debe dejar la UI irresponsive; el trabajo es asíncrono.

## 12. Criterios de aceptación del MVP

1. Crear al menos cinco proyectos separados en una org.
2. Registrar cualquier URL HTTP(S) pública válida; rechazar privadas/internas.
3. Descubrir páginas desde sitemap y enlaces internos.
4. Cada crawl guarda dominio, config, fecha, estado y `scoreFormulaVersion`.
5. Cero fugas de datos entre proyectos y entre organizaciones.
6. Inventario con metadatos y estado SEO por URL.
7. Detección de los issues de RF-05 (duplicación = literal, no semántica).
8. Cada incidencia tiene evidencia + recomendación + código estable.
9. Comparar dos crawls (al menos score, conteo de issues y URLs nuevas/desaparecidas).
10. Keywords sin GSC, con aviso visible de “sin posiciones”.
11. Asesor usa solo contenido rastreado + keywords del proyecto.
12. Generar, editar y exportar metadatos/briefs/borradores sin CMS.
13. Admin / editor / viewer se cumplen en API, no solo en botones.
14. Cero GA4, GTM o analítica de tráfico. Cero dependencia de GSC.
15. Sitio con HTML casi vacío muestra el aviso y permite diagnóstico Playwright; el score no se presenta mudo.
16. El diagnóstico Playwright de una SPA extrae title/H1 del DOM y etiqueta la evidencia como `playwright`.
17. Viewer que llama a “run crawl”, “diagnose” o “generate” recibe 403.
18. En prod, Nest sirve el build de Vite y la API en el mismo origen.

## 13. Priorización

| Capacidad | MVP | 1.1 | 2 |
| --- | --- | --- | --- |
| Auth, orgs, RBAC | x | | |
| Proyectos multi-sitio | x | | |
| Crawl HTTP masivo + inventario | x | | |
| Diagnóstico Playwright on-demand | x | | |
| Auditoría + scores + historial | x | | |
| Recomendaciones y estados | x | | |
| Keywords manuales / CSV | x | | |
| Asesor + generación + export archivos | x | | |
| OpenAI como proveedor | x | | |
| Crawls programados | | x | |
| PDF + link de solo lectura | | x | |
| GEO (OpenAI, Perplexity) | | x | |
| Competidores | | x | |
| Duplicación semántica / canibalización de contenido | | x | |
| Crawl Playwright de muestra automática (home + peores N) | | x | |
| Mail de crawl listo | | x | |
| GSC / PageSpeed / CWV opcionales (nunca GA4 ni GTM) | | | x |
| WordPress, backlinks, API, webhooks, white label, billing | | | x |

## 14. Riesgos y supuestos

| Riesgo | Mitigación |
| --- | --- |
| El MVP es grande (crawl + IA + colaboración). Si hay que recortar, el núcleo intocable es RF-01 a RF-07 + export CSV. Asesor y generación salen a 1.1. | Decidir antes de implementar. Pregunta abierta #1. |
| Sitios JS-heavy parecen vacíos en el crawl HTTP. | Aviso en UI + RF-15 Playwright on-demand. No usar Playwright para las 500 URLs. |
| Chromium en prod (imagen, RAM, timeouts). | 1 browser por org; techo diario; worker aparte del HTTP; imagen con deps de Playwright. |
| SSRF vía crawl o vía Playwright. | Allowlist de esquemas, DNS, bloqueo de IPs privadas y `file://` en cada hop/navegación. |
| Crawl de sitios ajenos sin permiso. | ToS: el usuario declara mandato. Respeto a robots.txt. Bot identificable. |
| Scores percibidos como “nota de Google”. | Copy, versión de fórmula, desglose de puntos. |
| Coste de IA descontrolado. | Techo por org, registro de tokens, viewer sin gasto. |
| Comparar crawls si las incidencias son snapshots. | Clave estable `code+url`; supresiones a nivel sitio. |

**Supuestos**

- El usuario tiene derecho a analizar los dominios que registra.
- El HTML estático basta para el inventario; Playwright cubre el diagnóstico de SPAs puntuales.
- OpenAI es suficiente como único proveedor en MVP.
- Un crawl HTTP a la vez por proyecto es aceptable.
- Un Chromium a la vez por organización es aceptable.

## 15. Preguntas abiertas

1. ¿El MVP incluye asesor y generación (RF-09/10) o se recorta al núcleo crawl → incidencias → CSV?
2. ¿Se permite auditar cualquier URL pública (clientes de una agencia) o solo dominios verificados por DNS/meta tag?
3. ¿UI solo en español, o i18n desde el inicio? El contenido auditado ya es multilingüe.
4. ¿Nombre definitivo y user-agent público?
5. ¿Verificación de dominio en MVP o más tarde?
6. ¿Un crawl concurrente por org o por proyecto?
7. ¿Retención 90 días / 20 runs es aceptable para agencias que necesitan histórico anual?
8. ¿Tras un crawl, diagnosticar automático el home (y N páginas con HTML pobre), o solo al clic?

## 16. Glosario

- **Proyecto / Site:** un dominio (o host) bajo una organización.
- **CrawlRun:** una ejecución de rastreo, inmutable al completar.
- **Incidencia:** hallazgo de un crawl, con código estable y evidencia.
- **Score:** nota interna 0–100, heurística, versionada.
- **Keyword editorial:** término objetivo sin posición medida.
- **GEO:** presencia de marca en respuestas de motores de IA. No es analítica web.
- **Analítica web (fuera):** GA4, GTM, tráfico, eventos, conversiones. Los scores internos no son esto.
- **AI Readiness:** qué tan fácil es extraer entidades y respuestas del HTML. No es ranking en ChatGPT.
- **Supresión:** “ignored” persistente a nivel sitio para no reabrir el mismo issue.
- **Diagnóstico Playwright:** visita on-demand de una URL con Chromium para ver el DOM renderizado. No es el crawl del sitio.
