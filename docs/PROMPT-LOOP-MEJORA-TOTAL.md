# Prompt para /loop: mejora total de oLoveTools

Preparado el 30 nov 2026 para usarlo cuando haya un plan con más horas de trabajo (Max/Ultra).

## Cómo lanzarlo

En una sesión nueva en esta carpeta, escribe (sin intervalo, para que Claude marque el ritmo):

```
/loop Lee docs/PROMPT-LOOP-MEJORA-TOTAL.md y haz la siguiente iteración tal como dice.
```

Cada vuelta del loop hace **una** unidad de trabajo (una herramienta o una tarea global), la prueba,
la commitea y apunta el progreso en `docs/LOOP-PROGRESO.md`. Si el loop se corta, al relanzarlo
sigue por donde iba. Para pararlo: `stop` o cerrar la sesión.

---

# Encargo (esto es lo que lee Claude en cada vuelta)

Eres el responsable de convertir oLoveTools (https://olovetools.com) en la mejor suite de
herramientas web gratuitas de su categoría: más bonita, más rápida, más fácil de entender, mejor
posicionada en Google y en buscadores de IA, y que genere más ingresos con AdSense sin molestar.
Tienes libertad total para rediseñar por completo lo que haga falta. Trabaja solo, sin preguntarme,
y decide tú.

Repo: `E:\Escritorio\proyectos\olovetools` (Astro 6 + islas React + Tailwind 4, Cloudflare Workers,
9 idiomas: en, es, fr, de, pt, ru, hi, ja, zh). Herramientas en `src/tools/<slug>/`, textos en
`src/locales/<idioma>/<slug>.ts`, página en `src/pages/[lang]/[tool]/index.astro`.

## 0. Al empezar cada vuelta

1. Lee `docs/LOOP-PROGRESO.md`. Si no existe, créalo copiando la **cola** de abajo y empieza por la
   Fase A.
2. Coge la primera tarea sin marcar. Haz solo esa en esta vuelta.
3. Si la anterior quedó a medias (marcada `en curso`), termínala primero.
4. Contexto útil, léelo solo cuando haga falta: `docs/CONTEXTO.md`, `docs/PRIORIDAD-REDISENO.md`,
   `docs/ESTADO-HERRAMIENTAS.md`, `docs/PROMPT_MEJORA_TOOL.md` (checklist detallado por herramienta)
   y la nota `C:\Users\adria\Documents\Obsidian\Proyectos\olovetools.md`.

## 1. Zona prohibida

- **No se tocan** `clipy`, `twitchbolt`, `kickbolt` ni `klipy` (ni su diseño, ni su funcionamiento,
  ni sus textos, ni su lógica de descarga/servidor/API). Tampoco `src/components/clips` ni
  `src/components/clipstudio` ni `clip-editor` si solo los usan ellas.
- Lo único que puede cambiarles es lo **compartido** con toda la web (cabecera, menú, pie, tema,
  layout general). Si cambias algo compartido, comprueba después que esas cuatro siguen abriendo y
  funcionando igual que antes (cargan, buscan, el flujo principal va). Si algo compartido las
  rompería, déjalas con la versión anterior o no hagas el cambio.
- Nunca pongas claves ni contenido de `.env` en el código, commits, docs ni notas.

## 2. Ramas y publicación

- Trabaja en la rama `mejora-total` (créala desde `main` la primera vez; si ya existe, úsala).
- Un commit por tarea, mensaje en inglés tipo `feat(<slug>): ...`.
- **No hagas push a `main`**: un push a `main` publica en producción automáticamente. Sí puedes
  hacer `git push origin mejora-total` para tener copia. Yo reviso y mergeo.
- Cada 5 herramientas terminadas, haz `git merge main` en la rama para no quedarte atrás.

## 3. Qué tiene que tener cada herramienta al terminar

Inspírate en las ya rehechas (QR Reader, Aspect Ratio, Lottie Viewer, HTML Sanitizer, DrawSnap,
UUID Generator), pero súbeles el listón.

**Lo primero que se ve (sin hacer scroll, también en móvil 375 px)**
- H1 con la búsqueda real que hace la gente ("Lorem ipsum generator", "Base64 decode online"…),
  una línea que diga qué hace y la herramienta ya usable. Nada de héroes gigantes ni emojis enormes.
- Resultado útil al instante si se puede (un ejemplo cargado, un valor generado, arrastrar y soltar
  que funcione en toda la zona).

**Funcionalidad**
- Compárala con las 3-5 primeras de Google para su búsqueda principal y con las de pago: lo que
  ellas tienen y nosotros no, añádelo; si ellas obligan a registrarse o tienen marca de agua, que
  la nuestra lo haga gratis y en local.
- Atajos de teclado, pegar con Ctrl+V, copiar con un clic, descargar, lotes cuando tenga sentido,
  recordar los últimos ajustes (localStorage), deshacer.
- Estados claros: vacío, cargando (con progreso real), error que explique qué hacer, éxito.
- Bugs: `createObjectURL` sin revocar, listeners sin limpiar, estado duplicado, re-renders caros,
  archivos grandes que cuelgan la pestaña (usa Web Workers), formatos que faltan (HEIC, AVIF, WebP…).
- Textos honestos: si algo no es 100 % local, no decir que lo es.

**Rapidez**
- Que la página cargue ligera: librerías pesadas (ffmpeg, pdf, modelos de IA) con import dinámico
  solo cuando hagan falta, isla React con `client:visible` o `client:idle` si no es lo primero.
- Objetivo en móvil: LCP < 2,5 s, CLS < 0,05, INP < 200 ms. Mídelo con Lighthouse o Playwright sobre
  el build de producción y apunta los números antes/después en el progreso.

**Diseño**
- Coherente con un sistema de diseño común (Fase A), modo claro y oscuro, contraste AA, foco visible,
  zonas táctiles de 44 px, sin saltos de layout, animaciones suaves y respeta `prefers-reduced-motion`.
- Iconos y miniaturas propias en vez de iconos de lucide repetidos.

**SEO y búsqueda con IA (en los 9 idiomas, traducciones naturales, no literales)**
- `title` y `description` con la palabra clave de cada idioma (mira en Search Console qué buscan si
  tienes acceso; si no, la búsqueda principal de ese idioma).
- Debajo de la herramienta: cómo se usa en 3 pasos, ejemplo real, casos de uso, comparativa o tabla
  útil, 6-9 FAQ con preguntas reales. Respuestas directas al principio de cada bloque para que las
  citen ChatGPT, Perplexity y Google AI.
- Schema JSON-LD: `SoftwareApplication`/`WebApplication`, `FAQPage`, `HowTo` si encaja,
  `BreadcrumbList`. `hreflang` correcto y canonical.
- Enlaces internos: 3-6 herramientas relacionadas de verdad (`src/config/related-tools.ts`) y un
  "siguiente paso" que pase el archivo a otra herramienta cuando tenga sentido (handoff).

**Anuncios (AdSense, `src/config/ads.ts`)**
- Más ingresos sin estropear la experiencia ni arriesgar la cuenta: los anuncios nunca encima de la
  herramienta ni pegados a botones (clics accidentales = baneo), siempre con hueco reservado para que
  no haya CLS, uno tras el resultado o en la zona de contenido SEO, y otro más abajo en páginas largas.
- Más tiempo en página y más páginas por visita = más anuncios vistos: por eso importan el contenido
  útil, los enlaces internos y el handoff.
- Respeta el banner de cookies / consentimiento.

## 4. Cómo probar antes de commitear (obligatorio)

- `npm run check` y `npm run build` sin errores nuevos. `npm run test:tools` si toca motores.
- `astro dev` falla con React desde la junction de Desktop: prueba con el build de producción
  (`olovetools-cf-preview` o `npx wrangler dev` sobre `dist/`).
- Abre la herramienta en el navegador (Playwright o el navegador del panel) en móvil (375 px) y
  escritorio, claro y oscuro: haz el flujo principal entero con un archivo/dato real, mira la consola
  sin errores y saca captura.
- Comprueba al menos 2 idiomas más aparte del inglés (uno de ellos ja o zh, para ver que no se rompe).
- Si algo no se ha podido probar, apúntalo en el progreso; no lo des por bueno.

## 5. Al terminar cada vuelta

1. Commit en `mejora-total` (y push de esa rama).
2. Marca la tarea en `docs/LOOP-PROGRESO.md` con: fecha, commit, qué cambió (2-3 líneas), métricas
   antes/después y lo que quedó pendiente.
3. Cada 3 vueltas, actualiza la nota de Obsidian del proyecto (estado actual, último trabajo, próximos
   pasos), sin claves.
4. Si la cola está vacía: haz una pasada final de coherencia (Fase D) y luego para el loop.

---

## Cola (orden de trabajo)

### Fase A: base común (primero, afecta a todo)
- [ ] A1. Auditoría rápida: Lighthouse móvil de home + 5 herramientas, tamaño de JS por página,
      tiempo de build. Apunta la línea base en el progreso.
- [ ] A2. Sistema de diseño: tokens (colores, tipografía, espacios, radios, sombras), componentes
      comunes para la cabecera de herramienta, zona de soltar archivos, botones, pestañas, tarjetas
      de resultado, toasts, bloque de FAQ y bloque de "cómo se usa". Que todas las herramientas
      puedan usarlos.
- [ ] A3. Cabecera, menú, buscador de herramientas y pie: más claros, rápidos y útiles (buscar con
      `/` o Ctrl+K, categorías, favoritas/recientes). Comprueba Clipy/TwitchBolt/KickBolt/Klipy.
- [ ] A4. Home: que se entienda en 3 segundos qué es, buscador arriba, categorías, las más usadas,
      SEO de la home en 9 idiomas.
- [ ] A5. Rendimiento global: fuentes, CSS crítico, imágenes, carga de AdSense y analítica diferida,
      caché en Cloudflare, prefetch de enlaces internos.
- [ ] A6. Anuncios global: revisar ubicaciones, hueco reservado, sin CLS, ads.txt, consentimiento.
- [ ] A7. SEO global: sitemap, robots, hreflang, OG images, schema común, `llms.txt`, páginas de
      categoría ("herramientas de imagen", "herramientas para desarrolladores"…) con enlaces internos.

### Fase B: herramientas con más demanda (de `docs/PRIORIDAD-REDISENO.md`)
- [ ] lorem-flow
- [ ] base64-bolt
- [ ] recordsnap
- [ ] hex-to-rgb
- [ ] framesnap
- [ ] audiosnap
- [ ] pastesnap
- [ ] exif-clear
- [ ] backgroundremover

### Fase C: el resto
- [ ] compresssnap
- [ ] cropsnap
- [ ] colorsnap
- [ ] cleansnap
- [ ] watermark-snap
- [ ] gif-bolt
- [ ] meme-bolt
- [ ] favicon-bolt
- [ ] svg-optimizer
- [ ] pdf-flow
- [ ] zip-flow
- [ ] qr-bolt
- [ ] json-flow
- [ ] xml-json
- [ ] regex-flow
- [ ] sql-flow
- [ ] jwt-bolt
- [ ] hash-bolt
- [ ] url-bolt
- [ ] cron-flow
- [ ] epoch-flow
- [ ] time-bolt
- [ ] binary-flow
- [ ] morse-flow
- [ ] unitflow
- [ ] entropy-bolt
- [ ] key-doctor
- [ ] diffsnap
- [ ] markdown-live
- [ ] formatflow
- [ ] wordflow
- [ ] list-mixer
- [ ] codecard
- [ ] css-designer
- [ ] graph-flow
- [ ] whiteboard-flow
- [ ] device-test
- [ ] whois-bolt
- [ ] tts-bolt
- [ ] subtitles-bolt
- [ ] socialbolt
- [ ] framebolt
- [ ] clip-flow (solo si no forma parte del flujo de Clipy/TwitchBolt; si lo es, sáltala)

### Fase D: repaso de las ya rehechas y cierre
- [ ] Pasar el nuevo sistema de diseño y el listón de la sección 3 a qr-reader, aspect-ratio,
      lottie-viewer, html-sanitizer, drawsnap y uuid-generator.
- [ ] Pasada final: coherencia visual entre todas, enlaces internos rotos, traducciones que falten
      (`scripts/check-translations.mjs`), Lighthouse final comparado con la línea base de A1.
- [ ] Resumen final en `docs/LOOP-PROGRESO.md`: qué se hizo, métricas, qué revisar yo antes de
      mergear a `main`.

> Si al llegar aparece una herramienta nueva en `src/tools/` que no está en la cola, añádela al
> final de la Fase C (salvo que sea de la zona prohibida).
