# Progreso del loop de mejora total

Prompt: `docs/PROMPT-LOOP-MEJORA-TOTAL.md`. Rama: `mejora-total` (no se hace push a `main`).

## Línea base A1 (2 dic 2026)
Lighthouse 12 local, móvil, sobre producción (olovetools.com). La API de PageSpeed dio cuota agotada.

| Página | Perf | SEO | A11y | BP | LCP | CLS | TBT | Peso |
|---|---|---|---|---|---|---|---|---|
| /en/ (home) | 46 | 100 | 91 | 100 | 6,4 s | 0,141 | 490 ms | 811 KiB |
| lorem-flow | 52 | 100 | 91 | 100 | 4,2 s | 0,196 | 650 ms | 662 KiB |
| qr-reader | 50 | 100 | 91 | 100 | 9,5 s | 0,021 | 470 ms | 758 KiB |
| aspect-ratio | 51 | 100 | 88 | 100 | 8,8 s | 0,021 | 690 ms | 677 KiB |
| lottie-viewer | 51 | 100 | 87 | 100 | 10,1 s | 0,021 | 450 ms | 813 KiB |
| base64-bolt | 43 | 100 | 91 | 100 | 7,8 s | 0,259 | 340 ms | 696 KiB |

- Build de producción: 126 s. JS más pesado del build: heic2any 1,35 MB, output 675 KB, motor de fondo 557 KB, pdf 431 KB, onnxruntime 396 KB (se cargan solo en sus herramientas). Isla de Lorem Flow: 47 KB.
- Conclusión: SEO técnico bien en todas; rendimiento móvil malo en toda la web (LCP 4-10 s) → A5 es la tarea global más rentable. CLS alto en home, lorem-flow y base64-bolt.
- Fallos de accesibilidad comunes (para A2/A3): botón de cerrar del banner de cookies sin nombre, contraste de la etiqueta "Advertisement" y del pie de cada herramienta.

## Registro
- **A1** ✅ 2 dic. Línea base de arriba.
- **lorem-flow** ✅ 2 dic. H1 con la búsqueda en 9 idiomas, herramienta arriba con texto en vivo (sin botón Generar), tamaños rápidos, Copiar grande, Ctrl+Enter, vista previa HTML/Markdown, opciones recordadas, anuncio debajo de la herramienta, sección "¿Qué es Lorem Ipsum?" con el párrafo estándar copiable, 3 FAQ nuevas. Arreglado: el recuento exacto de caracteres salía 1-2 por debajo (probado en 4.320 casos, 8 alfabetos). Lighthouse móvil local (workerd): perf 85, CLS 0, TBT 30 ms, a11y 90 (producción antes: 52 / 0,196 / 650 ms / 91; no es comparable del todo, medir en producción tras publicar). Probado en 375 px y escritorio, en/es/ja, árabe RTL, consola limpia. Pendiente: medir en producción cuando se publique.

- **A2** ✅ 2 dic. Sistema de diseño en `src/components/ui/` + tokens `ui-*`/`acc` en `global.css` + guía `docs/DESIGN-SYSTEM.md`: ToolHeading, Button/CopyButton, Card/FieldLabel, Segmented (pestañas/radio con flechas y RTL), Chip, DropZone (caja o página entera, Ctrl+V, accept/maxSize), ResultCard (progreso/error), Toaster+toast(), HowToSteps, FeatureGrid, FaqBlock; `lib/clipboard.ts` y `lib/download.ts` (revoca URL). Acento por herramienta con `accentVars(ACCENTS.x)`, 9 acentos con contraste AA. Lorem Flow migrado como primer uso (−60 líneas). Probado en build (workerd): pestañas con teclado, copiar, 375 px, ja, consola limpia; Clipy sin cambios. Pendiente: tema claro (decisión de toda la web; los tokens ya lo permiten).
- **A3** ✅ 2 dic. Buscador de herramientas (`ToolNavigator`): Ctrl+K, `/` y Alt+K, filtros por categoría (10, traducidas), favoritas, orden por las que más usa cada visitante (ahora sí se registran las visitas, también alimenta "las que más usas" de la home), zonas de 44 px y tokens ui. Botón "Buscar herramientas" en la cabecera de 58 herramientas (`components/chrome/ToolSearchButton.tsx`, abre el buscador por evento). Contraste AA en el pie de todas (gris 500-800 y opacity-40 → gray-400; menos relleno), etiqueta "Advertisement" a slate-400, botón cerrar del banner de cookies con nombre y 44 px. Sin tocar clipy/twitchbolt/kickbolt/klipy (comprobado: cargan 200 con su isla). Pendiente: formatflow no tiene selector de idioma en su cabecera (sin botón de búsqueda; se hará en su vuelta).
- **A4** ✅ 2 dic. Home: el subtítulo, el buscador y las tarjetas nacían con opacity 0 (framer) y no se veían hasta hidratar (hueco vacío en móvil, malo para LCP). Ahora salen pintados desde el HTML; H1 más pequeño en móvil. En 375 px se ven arriba qué es, buscador, categorías y la primera herramienta. SEO de la home ya estaba en 9 idiomas (title, description, hreflang, WebSite/Organization). Pendiente (A7): bloque de texto + FAQ en la home y schema ItemList de herramientas.
- **A5** ✅ 2 dic. Causa principal del LCP/CLS: fuentes de Google cargadas tarde (texto repintado a los ~5 s en 4G y saltos). Ahora autoalojadas con la API de fuentes de Astro (variable, subset latin, preload de 1-2 ficheros, reserva con métricas iguales) + `FontAliases.astro` para que los nombres de siempre ("Plus Jakarta Sans", "Outfit") sigan valiendo (Clipy, TwitchBolt, canvas de Watermark Snap). AdSense y gtag.js se cargan al primer gesto o 3,5/2,5 s tras `load` (antes en el `<head>`). Lighthouse móvil local (workerd), antes → después: home 48 → 70 (LCP 7,0 → 5,0 s, CLS 0,294 → 0,104), base64-bolt 49 → 66 (LCP 5,8 → 3,8 s), lorem-flow 85 → 84 (FCP 2,2 s), qr-reader 82 (LCP 4,2 s, CLS 0). Clipy/TwitchBolt comprobadas con sus fuentes. Pendiente: CSS común de 443 KB (52 KB comprimido) bloquea el pintado (~0,9 s): partirlo por página es trabajo grande, para la Fase D; CLS 0,395 de base64-bolt es de la propia herramienta (se arregla en su vuelta); CLS 0,1 de la home (rejilla de tarjetas).
- **A6** ✅ 2 dic. 37 herramientas sin rehacer ponían el anuncio manual justo al abrir `<main>`, encima del H1 y de la herramienta (contra la regla, y fuente del CLS 0,395 de base64-bolt: el hueco se cerraba al quedar vacío). Ahora llevan `className="order-last"` y el anuncio pasa al final del contenido. Un hueco vacío ya no se cierra mientras está a la vista (sin saltos). ads.txt correcto; Consent Mode por defecto denegado antes de cargar AdSense (que ahora va diferido). Lighthouse móvil local: base64-bolt 66 → 82 (CLS 0,395 → 0), hash-bolt 84 (CLS 0). Pendiente: 12 herramientas con `<main>` sin flex aún tienen el anuncio arriba (json-flow, sql-flow, svg-optimizer, graph-flow, morse-flow, jwt-bolt, framesnap, diffsnap, css-designer, xml-json, framebolt, pastesnap…): se arreglan en su vuelta. Clipy/Klipy sin cambios (mismo sitio). Para la UE Google pide un CMP certificado (TCF): decisión del dueño en el panel de AdSense ("Privacidad y mensajes"), no de código.
- **A7** ✅ 2 dic. 10 páginas de categoría × 9 idiomas en `/{lang}/tools/{categoria}/` (`src/pages/[lang]/tools/[category]`, textos en `src/lib/categories.ts`): H1, intro, tarjetas con enlace a cada herramienta, enlaces a las otras categorías, schema CollectionPage + ItemList, canonical, hreflang, noindex en zh/hi (heredado de LegalLayout, que gana la opción `plain`). Entran solas en el sitemap. Enlaces a ellas desde la home (bloque "Categorías" rastreable) y nivel de categoría en el BreadcrumbList de cada herramienta. `llms.txt`: resumen honesto (no todo es local: clips y WHOIS usan APIs, hay anuncios), categorías, URLs con barra final y cómo pasar a otros idiomas. robots/sitemap/hreflang/OG ya estaban bien. Probado es y ja en 375 px. Pendiente: texto + FAQ propios en la home (mejor cuando se rehaga la home a fondo, Fase D).
- **base64-bolt** ✅ 2 dic. El H1 estaba en inglés en los 9 idiomas: ahora es la búsqueda real de cada uno ("Decodificar y codificar Base64 online", "Base64 デコード・エンコード（オンライン）"…) y el `<title>` empieza por ella. Fuera el héroe con ilustración: cabecera compacta y la herramienta en la primera pantalla de 375 px (antes el editor salía a 1083 px en escritorio). Cabecera de una fila en móvil. Anuncio justo después de la herramienta. Probado: codifica "Hola, oLoveTools ✓" → `SG9sYSwgb0xvdmVUb29scyDinJM=` (correcto), es y ja. Lighthouse móvil local: perf 49 (A1, prod) → 84, CLS 0,259 → 0, LCP 3,6 s, a11y 92, SEO 100. Pendiente: no se pasó a los componentes de `src/components/ui` (1.700 líneas; la lógica ya era buena) ni se añadieron FAQ (ya tiene 7).
- **recordsnap** ✅ 2 dic. H1 era "RecordSnap" (marca, no búsqueda): ahora `seoH1` con la búsqueda de cada idioma ("Grabar pantalla online gratis", "無料のオンライン画面録画"…) y `<title>` que empieza por ella. Héroe a dos columnas con ilustración → cabecera compacta; en 375 px se ven H1, el escenario y el botón principal "Elegir qué grabar" sin bajar. Cabecera de una fila. Anuncio justo después de la herramienta. Probado en ja (consola limpia). No probado: grabar de verdad (pide permiso de pantalla; el motor no se tocó). Scripts reutilizables en la carpeta temporal: `compact_hero.py`, `one_row_header.sh`, `set_seo.py` (copiados a `scripts/loop/`).
- **hex-to-rgb** ✅ 2 dic. H1 era "Estudio de conversión de color" (no se busca): ahora "Convertir HEX a RGB" / "HEX→RGB 変換ツール"… en 9 idiomas; `<title>` empieza por la búsqueda (`seo_title_exact` para que no se anteponga el nombre). Fuera la ilustración del héroe: en 375 px se ven H1, paleta, muestra del color y el campo para escribirlo. Cabecera de una fila. Anuncio después de la herramienta y sus derivados. Probado en es (convierte, consola limpia) y title en ja.
- **framesnap** ✅ 2 dic. Anuncio manual estaba ENCIMA del H1 (era de las 12 sin arreglar en A6): ahora va justo después de la herramienta. H1 con la búsqueda real en 9 idiomas ("Extraer fotogramas de un vídeo online", "動画から静止画を切り出す"…) y `<title>` que empieza por ella. Fuera la ilustración del héroe; cabecera de 2 filas en móvil (tapaba el H1) → 1 fila. En 375 px: H1, texto, chapas y la zona para soltar el vídeo. Probado es y ja, consola limpia. No probado: extraer de un vídeo real (motor sin tocar).
- **audiosnap** ✅ 2 dic. Anuncio manual estaba encima del H1 → ahora después de la herramienta. H1 era "AudioSnap": ahora la búsqueda en 9 idiomas ("Grabadora de voz online y cortar audio", "オンラインで録音して音声をカット"…) y `<title>` que empieza por ella. Fuera la ilustración; cabecera de una fila. En 375 px: H1, pestañas Grabar/Abrir archivo y el botón de micrófono. Probado ja, consola limpia. No probado: grabar/cortar de verdad (motor sin tocar).
- **pastesnap** ✅ 2 dic. Anuncio estaba entre el héroe y la herramienta → ahora después de la herramienta. H1 era "PasteSnap / Online clipboard utility": ahora la búsqueda en 9 idiomas ("Pegar imagen del portapapeles y guardarla", "クリップボードの画像を貼り付けて保存"…) y `<title>` que empieza por ella. Fuera la ilustración; cabecera de una fila. En 375 px se ve entera la zona de pegar/soltar con los botones Pegar y Seleccionar. Probado es y ja, consola limpia. No probado: pegar una imagen real (motor sin tocar).
- **exif-clear** ✅ 2 dic. H1 era una frase ("Cada foto que envías lleva mucho más…"): ahora la búsqueda en 9 idiomas ("Borrar metadatos EXIF y GPS de tus fotos", "写真のEXIF・位置情報を削除"…) y `<title>` que empieza por ella. Fuera la ilustración; cabecera de una fila (en móvil queda solo el icono de la herramienta). Anuncio después de la herramienta. En 375 px: H1, chapas y la zona para soltar/pegar fotos. Probado ja, consola limpia. No probado: limpiar una foto real (motor sin tocar).
- **backgroundremover** ✅ 2 dic. H1 "Eliminador de fondos con IA 100% local." → búsqueda en 9 idiomas ("Quitar el fondo de una imagen gratis", "画像の背景を無料で透過・削除"…) y `<title>` que empieza por ella. Fuera la ilustración; cabecera de una fila; anuncio después de la herramienta. En 375 px: H1, chapas, calidad del recorte, aviso de recursos y el inicio de la zona de soltar (asoma en la primera pantalla). Probado es, consola limpia. Pendiente: poner la zona de soltar antes de las opciones de calidad (en Fase D); no probado un recorte real. **Fase B completa.**
- **compresssnap** ✅ 2 dic. H1 "El compresor de imágenes que te dice cuánto ha costado…" → búsqueda en 9 idiomas ("Comprimir imágenes online a un tamaño exacto", "画像を指定サイズに圧縮"…) y `<title>` que empieza por ella (con KB y formatos). Fuera la ilustración; cabecera de una fila; anuncio después de la herramienta. En 375 px: H1, chapas y la zona para soltar entera, con los preajustes justo debajo. Probado ja, consola limpia. No probado: comprimir una imagen real (motor sin tocar).
- **cropsnap** ✅ 2 dic. H1 "Recorta sin tirar tus píxeles por el camino" → búsqueda en 9 idiomas ("Recortar y redimensionar imágenes online", "画像を切り抜き・リサイズ"…) y `<title>` que empieza por ella. Fuera la ilustración; cabecera de una fila; anuncio después de la herramienta. En 375 px: H1, chapas, zona de soltar entera y las pestañas Recorte/Ajustes/Salida. Probado es, consola limpia. No probado: recortar una imagen real (motor sin tocar).
- **colorsnap** ✅ 2 dic. H1 "Una paleta que coincide con la imagen…" → búsqueda en 9 idiomas ("Extraer la paleta de colores de una imagen", "画像からカラーパレットを抽出"…) y `<title>` que empieza por ella. Fuera la ilustración; cabecera de una fila; anuncio después de la herramienta. En 375 px: H1, texto y la zona de soltar entera, con el panel de paleta debajo. Probado ja, consola limpia. No probado: extraer de una imagen real (motor sin tocar).
- **cleansnap** ✅ 2 dic. `seoHeroTitle` era "CleanSnap" en los 9 idiomas: ahora `seoH1` con la búsqueda ("Quitar marcas de agua y objetos de fotos", "写真から透かしや不要物を消す"…) y `<title>` que empieza por ella. Portada sin ilustración ni chapa; cabecera de una fila. En 375 px: H1, texto, garantías y la zona de soltar entera. Anuncio ya estaba al final. Probado es, consola limpia. No probado: borrar algo de una foto real (motor sin tocar).
- **watermark-snap** ✅ 2 dic. H1 "Marca de agua por lotes, segura y en local" → búsqueda en 9 idiomas ("Poner marca de agua a fotos online", "写真に透かしを入れる（一括対応）"…) y `<title>` que empieza por ella. Fuera la ilustración; cabecera de 2 filas → 1; anuncio después de la herramienta. En 375 px: H1, texto, chapas y la zona de soltar entera. Probado es y ja, consola limpia. No probado: marcar fotos reales (motor sin tocar).
- **gif-bolt** ✅ 2 dic. H1 "Convierte un vídeo o un montón de imágenes en un GIF…" → búsqueda en 9 idiomas ("Convertir vídeo a GIF online", "動画をGIFに変換"…) y `<title>` que empieza por ella. Fuera la ilustración; cabecera de una fila; anuncio después de la herramienta. En 375 px: H1, texto, chapas y la zona de soltar entera. Probado ja, consola limpia. No probado: convertir un vídeo real (motor sin tocar).
- **meme-bolt** ✅ 2 dic. H1 "Un editor de memes que funciona entero en tu navegador" → búsqueda en 9 idiomas ("Generador de memes: crea un meme online", "ミーム作成ツール（画像に文字入れ）"…) y `<title>` que empieza por ella. Fuera la ilustración; cabecera de una fila; anuncio después de la herramienta. En 375 px: H1, chapas y el editor con la plantilla ya cargada. Probado es, consola limpia.
- **favicon-bolt** ✅ 2 dic. H1 "Crea favicons e iconos de web app al instante" → búsqueda en 9 idiomas ("Generador de favicon: favicon.ico e iconos", "ファビコン作成ツール（favicon.ico）"…) y `<title>` que empieza por ella. Fuera la ilustración y chapas; cabecera de una fila; anuncio tras el fragmento `<head>`, antes de "Cómo funciona". En 375 px: H1, texto y el editor (emoji/texto/imagen) ya usable. Probado ja, consola limpia.
- **svg-optimizer** ✅ 2 dic. Anuncio estaba encima del H1 (de las 12 sin flex) → ahora después de la herramienta, antes de "Cómo funciona". H1 "SVG Optimizer: el svgo de verdad…" → búsqueda en 9 idiomas ("Optimizar y comprimir SVG online", "SVGをオンラインで最適化・圧縮"…) y `<title>` que empieza por ella. Fuera la ilustración; cabecera de una fila. En 375 px: H1, zona de soltar, pegar código y demos. Probado es: la demo carga (1,8 KB), consola limpia.
- **pdf-flow** ✅ 2 dic. H1 "Edición de PDF 100% local…" → búsqueda en 9 idiomas ("Editar PDF online: unir, dividir y comprimir"…) y `<title>` que empieza por ella. Fuera la ilustración; cabecera de una fila; anuncio después de la herramienta. Build OK y H1 comprobado en el HTML; no mirado en navegador (se acabó el uso de la sesión).
- **zip-flow** ✅ 3 dic. H1 "Un compresor y extractor de ZIP que no sube tus archivos" → búsqueda en 9 idiomas ("Comprimir y descomprimir ZIP online", "ZIPをオンラインで圧縮・解凍"…) y `<title>` que empieza por ella. Fuera la ilustración y las chapas; cabecera de una fila; anuncio tras la herramienta, antes de "Cómo funciona". En 375 px: H1, pestañas Comprimir/Extraer y la zona de soltar. Probado es, consola limpia.
- **qr-bolt** ✅ 3 dic. H1 "Códigos QR personalizados con el escaneo demostrado" → búsqueda en 9 idiomas ("Generador de códigos QR gratis con logo", "QRコード作成（無料・ロゴ入り）"…) y `<title>` que empieza por ella. Fuera la ilustración; cabecera de una fila; anuncio después de la herramienta. En 375 px: H1, pestañas Contenido/Diseño/Logo y los tipos de QR. Probado ja, consola limpia.
- **json-flow** ✅ 3 dic. Anuncio estaba encima del H1 (de las 12 sin flex) → ahora después del editor y la salida. H1 en inglés en ja y otros ("Format, explore and convert JSON safely.") → búsqueda en 9 idiomas ("Formatear y validar JSON online", "JSONをオンラインで整形・検証"…) y `<title>` que empieza por ella. Fuera la ilustración; cabecera de 2 filas → 1. En 375 px: H1 y el editor con "cargar ejemplo". Probado ja, consola limpia.
- **xml-json** ✅ 3 dic. Anuncio estaba encima del H1 (de las 12 sin flex) → ahora tras la herramienta. H1 "XML to JSON" en inglés en los 9 idiomas → búsqueda real ("Convertir XML a JSON (y JSON a XML)", "XML⇄JSON 変換ツール"…) y `<title>` que empieza por ella. Fuera la ilustración; cabecera de 2 filas → 1. En 375 px: H1, dirección XML→JSON y el editor con un ejemplo cargado. Probado es, consola limpia.
- **regex-flow** ✅ 3 dic. H1 ya era buena búsqueda; ahora `seoH1` más directo en 9 idiomas ("Probar expresiones regulares (regex) online", "正規表現をオンラインでテスト"…) y `<title>` que empieza por la búsqueda. Fuera la ilustración y la lista de puntos; cabecera de una fila; anuncio justo tras la herramienta (antes al final de todo). En 375 px: H1, editor de regex con banderas y 3 coincidencias del ejemplo. Probado ja, consola limpia.
- **sql-flow** ✅ 3 dic. Anuncio estaba encima del H1 (de las 12 sin flex) → ahora tras la herramienta, antes de "Funciones". H1 "Formatea, revisa y entiende cualquier consulta SQL." → búsqueda en 9 idiomas ("Formatear y validar SQL online", "SQLをオンラインで整形・検証"…) y `<title>` que empieza por ella. Fuera la ilustración y la chapa; cabecera de una fila. En 375 px: H1, "Cargar un ejemplo", opciones de dialecto y el editor. Probado es, consola limpia.
- **jwt-bolt** ✅ 3 dic. Anuncio estaba encima del H1 (de las 12 sin flex) → ahora tras la herramienta. H1 → búsqueda en 9 idiomas ("Decodificar y verificar JWT online", "JWTをオンラインでデコード・検証"…) y `<title>` que empieza por ella. Fuera la ilustración y chapas; cabecera de 2 filas → 1. En 375 px: H1, pestañas Analizar/Crear y el campo del token. Probado ja, consola limpia.
- **hash-bolt** ✅ 3 dic. H1 "Comprueba una descarga antes de fiarte de ella" → búsqueda en 9 idiomas ("Generador de hash: MD5, SHA-256 y checksum"…) y `<title>` que empieza por ella. Fuera la ilustración; cabecera de una fila; anuncio después de la herramienta. En 375 px: H1, chapas, pestañas Archivos/Texto/Comparar y la zona de soltar. Probado es, consola limpia.
- **url-bolt** ✅ 3 dic. H1 "Codificador, decodificador e inspector de URLs" → búsqueda en 9 idiomas ("Codificar y decodificar URL online", "URLをオンラインでエンコード・デコード"…) y `<title>` que empieza por ella. Fuera la ilustración; cabecera de una fila; anuncio después de la herramienta. En 375 px: H1, modos (codificar/analizar/construir/lotes), "cargar ejemplo" y opciones. Probado ja, consola limpia.
- **cron-flow** ✅ 3 dic. H1 era "CronFlow" en los 9 idiomas → búsqueda real ("Generador y traductor de expresiones cron", "cron式の作成と日本語訳"…) y `<title>` que empieza por ella. Fuera la ilustración; cabecera de una fila; anuncio tras la herramienta y sus plataformas, antes de "Cómo funciona". En 375 px: H1, chapas y el editor de la expresión con `*/5 * * * *`. Probado es, consola limpia.
- **epoch-flow** ✅ 3 dic. H1 era "EpochFlow" en los 9 idiomas → búsqueda real ("Convertir timestamp Unix (epoch) a fecha", "Unixタイムスタンプを日時に変換"…) y `<title>` que empieza por ella. Fuera la ilustración y el botón "ver cómo funciona"; cabecera de una fila; anuncio tras el conversor, antes de "Cómo funciona". En 375 px: H1, epoch en vivo con zona horaria y el conversor. Probado ja, consola limpia.
- **time-bolt** ✅ 3 dic. H1 era "TimeBolt" en los 9 idiomas → búsqueda real ("Reloj mundial y conversor de zonas horarias", "世界時計と時差計算・会議プランナー"…) y `<title>` que empieza por ella. Fuera la ilustración; cabecera de una fila; anuncio tras relojes y planificador, antes de "Cómo funciona". En 375 px: H1, relojes (Madrid, Nueva York…) en vivo. Probado es, consola limpia.
- **binary-flow** ✅ 3 dic. H1 era "BinaryFlow" en los 9 idiomas → búsqueda real ("Conversor de binario, decimal y hexadecimal", "2進数・10進数・16進数の変換"…) y `<title>` que empieza por ella. Fuera la ilustración; cabecera de una fila; anuncio tras el conversor. En 375 px: H1, modos número/texto/bytes y bases. Probado ja, consola limpia. Script nuevo `scripts/loop/compact_family_b.py` para esta familia (epoch/time/binary/morse/unitflow…).
- **morse-flow** ✅ 3 dic. Anuncio estaba encima del H1 (de las 12 sin flex) → ahora tras la herramienta. H1 → búsqueda en 9 idiomas ("Traductor de código morse online", "モールス信号の変換・解読"…) y `<title>` que empieza por ella. Fuera la ilustración; cabecera de 2 filas → 1. En 375 px: H1, texto "SOS HELP" ya traducido a morse y la línea de tiempo. Probado es, consola limpia. Script nuevo `scripts/loop/compact_family_c.py` (familia jwt/xml/morse).
- **unitflow** ✅ 3 dic. H1 "El conversor que no redondea a tus espaldas" → búsqueda en 9 idiomas ("Conversor de unidades online", "単位変換ツール（オンライン）"…) y `<title>` que empieza por ella. Fuera la ilustración y chapas; cabecera de una fila; anuncio tras tabla y lotes, antes de "Cómo funciona". En 375 px: H1 y las 18 categorías; el conversor queda justo debajo (mejorable en Fase D: compactar categorías en móvil). Probado ja, consola limpia.
- **entropy-bolt** ✅ 3 dic. H1 era "EntropyBolt" en los 9 idiomas → búsqueda real ("Generador de contraseñas seguras", "強力なパスワード生成ツール"…) y `<title>` que empieza por ella. Fuera la ilustración y la chapa; cabecera de una fila; anuncio tras el medidor, antes de "Cómo funciona". En 375 px: H1, modos y una contraseña ya generada con Copiar/Regenerar. Probado es, consola limpia.
- **key-doctor** ✅ 3 dic. H1 "Inspector de teclas" → búsqueda en 9 idiomas ("Probar teclado online: comprueba cada tecla", "キーボードテスター（全キー確認）"…) y `<title>` que empieza por ella. Fuera la ilustración; cabecera de una fila; anuncio tras la herramienta. En 375 px: H1, zona de captura, modificadores y distribución ANSI/ISO/JIS. Probado ja, consola limpia.
- **diffsnap** ✅ 3 dic. Anuncio estaba encima del H1 (de las 12 sin flex) → ahora tras el resultado, antes de "Cómo funciona". H1 "Ve exactamente qué cambió…" → búsqueda en 9 idiomas ("Comparar dos textos o códigos online", "テキスト・コードの差分を比較"…) y `<title>` que empieza por ella. Fuera la ilustración; cabecera de una fila. En 375 px: H1, ejemplos y el editor original. Probado es, consola limpia.
- **markdown-live** ✅ 3 dic. H1 ya era búsqueda; ahora `seoH1` más directo en 9 idiomas ("Editor de Markdown online con vista previa", "Markdownエディター（ライブプレビュー付き）"…) y `<title>` que empieza por ella. Fuera la ilustración y lista de puntos; cabecera de una fila; anuncio justo tras el editor (antes al final). En 375 px: H1, barra del editor y el documento de ejemplo. Probado ja, consola limpia.
- **formatflow** ✅ 3 dic. H1 del héroe → `seoH1` con la búsqueda en 9 idiomas ("Convertir imágenes: JPG, PNG, WebP, AVIF", "画像形式の変換（JPG・PNG・WebP・AVIF）"…) y `<title>` que empieza por ella. Fuera la ilustración y chapas. Cabecera rehecha a una fila: ahora con botón de búsqueda (era la única sin él, pendiente de A3) y selector de idioma compacto. Anuncio tras la zona de soltar, antes de "Cómo funciona". En 375 px: H1 y la zona de soltar entera. Probado ja, consola limpia.
- **wordflow** ✅ 3 dic. H1 "Análisis de texto avanzado y contador de palabras" → búsqueda en 9 idiomas ("Contador de palabras y caracteres online", "文字数・単語数カウンター"…) y `<title>` que empieza por ella. Fuera la ilustración y puntos; cabecera de una fila; anuncio justo tras la herramienta (antes al final). En 375 px: H1 y el editor listo para escribir. Probado es, consola limpia. Script `scripts/loop/compact_family_d.py` (familia regex/markdown/wordflow).
- **list-mixer** ✅ 3 dic. H1 → búsqueda en 9 idiomas ("Ordenar listas y quitar duplicados online", "リストの並べ替えと重複削除"…) y `<title>` que empieza por ella. Fuera la ilustración; cabecera de una fila; anuncio justo tras la herramienta (antes al final). En 375 px: H1, la lista A con separadores y el área para pegar. Probado ja, consola limpia.
- **codecard** ✅ 3 dic. H1 "Crea hermosas imágenes de tus capturas de código" → búsqueda en 9 idiomas ("Convertir código en imagen bonita", "コードをきれいな画像に変換"…) y `<title>` que empieza por ella. Fuera la ilustración; cabecera de una fila; anuncio tras el editor, antes de "Cómo funciona". En 375 px: H1, pestañas y el código de ejemplo. Probado ja, consola limpia. Visto de paso: el código de ejemplo tiene un comentario en español en todos los idiomas ("Pega aquí…"), para la Fase D.
- **css-designer** ✅ 3 dic. Anuncio estaba encima del H1 (de las 12 sin flex) → ahora tras la herramienta. H1 "Genera efectos CSS de forma visual y rápida." → búsqueda en 9 idiomas ("Generador CSS: sombras, degradados y glassmorphism"…) y `<title>` que empieza por ella. Fuera la ilustración; cabecera de 2 filas → 1. En 375 px: H1, pestañas de efectos y los controles. Probado es, consola limpia. Script `scripts/loop/compact_family_e.py` (familia json/diffsnap/css).
- **graph-flow** ✅ 3 dic. Anuncio estaba encima del H1 (de las 12 sin flex) → ahora tras el gráfico, antes de "Funciones". H1 "Creador de gráficos 100 % local…" → búsqueda en 9 idiomas ("Crear gráficos online gratis", "グラフをオンラインで無料作成"…) y `<title>` que empieza por ella. Fuera la ilustración (se quedan los botones CSV / tabla vacía); cabecera de una fila. En 375 px: H1, botones, ejemplos y zona de soltar. Probado ja, consola limpia. **Ya no quedan herramientas con el anuncio encima del H1.**
- **whiteboard-flow** ✅ 3 dic. H1 era "WhiteboardFlow" en los 9 idiomas → búsqueda real ("Pizarra online y tablero Kanban gratis", "オンラインホワイトボードとカンバン"…) y `<title>` que empieza por ella. Fuera la ilustración; cabecera de una fila; anuncio tras el lienzo, antes de "Cómo funciona". En 375 px: H1, barra (Añadir nota, colores, zoom) y el tablero Kanban. Probado es, consola limpia.
- **device-test** ✅ 3 dic. H1 era "Device Test" en los 9 idiomas → búsqueda real ("Probar cámara, micrófono y altavoces online", "カメラ・マイク・スピーカーのテスト"…) y `<title>` que empieza por ella. Fuera la ilustración, chapa y garantías; cabecera de una fila; anuncio tras las pruebas, antes de "Cómo funciona". En 375 px: H1, pestañas de pruebas y el botón Iniciar de la cámara. Probado ja, consola limpia. No probado: abrir la cámara de verdad (pide permiso).
- **whois-bolt** ✅ 3 dic. H1 era "WhoisBolt" en los 9 idiomas → búsqueda real ("Consulta DNS y comprobar propagación", "DNSルックアップと浸透確認"…) y `<title>` que empieza por ella. Fuera la ilustración; cabecera de una fila; anuncio tras la consulta, antes de "Cómo funciona". En 375 px: H1, campo de dominio/IP y botón Buscar. Probado es, consola limpia. No probado: una consulta real (red).
- **tts-bolt** ✅ 3 dic. H1 "Convierte cualquier texto en un MP3 narrado…" → búsqueda en 9 idiomas ("Convertir texto a voz gratis (MP3)", "テキスト読み上げ・音声合成（MP3）"…) y `<title>` que empieza por ella. Fuera la ilustración; cabecera de una fila; anuncio tras la herramienta. En 375 px: H1, chapas, motor (neuronal/local) y voz. Probado ja, consola limpia. Pendiente Fase D: el cuadro de texto queda debajo de los ajustes de motor y voz (subirlo). El texto ya dice con honestidad que el modo neuronal envía el texto al servidor.
- **subtitles-bolt** ✅ 3 dic. H1 "La herramienta de subtítulos que además te dice qué falla…" → búsqueda en 9 idiomas ("Convertir y sincronizar subtítulos (SRT, VTT)", "字幕の変換とタイミング修正（SRT・VTT）"…) y `<title>` que empieza por ella. Fuera la ilustración; cabecera de una fila; anuncio tras la herramienta. En 375 px: H1, chapas y el cuadro para pegar/soltar subtítulos. Probado es, consola limpia.
- **socialbolt** ✅ 3 dic. H1 "Un descargador que te dice lo que puede y lo que no" → búsqueda en 9 idiomas ("Descargar TikTok sin marca de agua y vídeos de X", "TikTok（透かしなし）とXの動画を保存"…) y `<title>` que empieza por ella. Fuera la ilustración; cabecera de una fila; anuncio tras la cola de resultados y "qué funciona", antes de "Cómo funciona" (no entre la entrada y los resultados). En 375 px: H1, cuadro de enlaces, Analizar y Pegar. Probado ja, consola limpia. No probado: descargar un enlace real (red).
- **framebolt** ✅ 3 dic. Anuncio estaba entre el H1 y la herramienta → ahora tras la herramienta, antes del bloque SEO. H1 era "FrameBolt" en los 9 idiomas → búsqueda real ("Extraer todos los fotogramas de un vídeo (ZIP)", "動画の全フレームを画像で書き出し（ZIP）"…) y `<title>` que empieza por ella. Cabecera de 2 filas → 1 (nombre recortado con … para no pisar el botón de búsqueda). En 375 px: H1 y la zona de soltar entera. Probado es y ja, consola limpia. No probado: extraer de un vídeo real.
- **clip-flow** ✅ 3 dic. H1 y title con la búsqueda real en 9 idiomas, cabecera de una fila, menos padding arriba; anuncio ya iba tras la herramienta. Probado 375 px ja, consola limpia. **Fase C completa.**
- **Fase D1 (repaso de las 6 de referencia)** ✅ 3 dic. qr-reader, aspect-ratio, lottie-viewer, html-sanitizer, drawsnap y uuid-generator ya cumplían el listón (H1 y title con la búsqueda en 9 idiomas, herramienta en la primera pantalla a 375 px, anuncio después de la herramienta, cabecera de una fila con buscador). Revisadas en el build de producción; sin cambios de código.

- **Fase D2 (pasada final)** ✅ 3 dic. Enlaces internos: 0 rotos en las 703 páginas del build. Traducciones (`scripts/check-translations.mjs`): 0 archivos o claves que falten salvo `visitsGlobalForms.one` en ja/zh (correcto: esos idiomas no tienen singular); lo que sale "sin traducir" son cognados o nombres ("Total", "WEBP", "720p"). Arreglos apuntados: codecard (comentario del código de ejemplo en el idioma de la página), tts-bolt (cuadro de texto primero en móvil), backgroundremover (zona de soltar antes de las opciones de calidad en móvil), unitflow (categorías en una fila deslizable en móvil). Probado en ja a 375 px, consola limpia. Lighthouse final en la tabla del resumen.
- **Fase D3 (resumen)** ✅ 3 dic. Ver "Resumen final" abajo.

## Resumen final (3 dic 2026)

**Qué se hizo** (rama `mejora-total`, 60+ commits, sin mergear a `main`):
- Base común: sistema de diseño (`src/components/ui`, `docs/DESIGN-SYSTEM.md`), buscador de herramientas Ctrl+K / `/` con botón en todas las cabeceras, home visible antes de hidratar, fuentes autoalojadas, AdSense y gtag diferidos, anuncio manual siempre después de la herramienta, páginas de categoría `/{lang}/tools/{cat}/`, `llms.txt` honesto.
- 51 herramientas al listón: H1 y `<title>` con la búsqueda real en los 9 idiomas, herramienta en la primera pantalla de 375 px, cabecera de una fila, anuncio debajo.
- Clipy, TwitchBolt, KickBolt y Klipy sin tocar (solo lo común: fuentes con alias, anuncios diferidos).

**Lighthouse móvil, A1 (producción) → final (build de producción en local, workerd)**. No es comparable del todo: medir en producción tras publicar.

| Página | Perf | A11y | LCP | CLS | TBT | Peso |
|---|---|---|---|---|---|---|
| home | 46 → 71 | 91 → 100 | 6,4 → 5,0 s | 0,141 → 0,104 | 490 → 30 ms | 811 → 385 KiB |
| lorem-flow | 52 → 83 | 91 → 100 | 4,2 → 3,2 s | 0,196 → 0 | 650 → 340 ms | 662 → 527 KiB |
| qr-reader | 50 → 74 | 91 → 96 | 9,5 → 4,4 s | 0,021 → 0 | 470 → 260 ms | 758 → 612 KiB |
| aspect-ratio | 51 → 85 | 88 → 93 | 8,8 → 3,4 s | 0,021 → 0 | 690 → 230 ms | 677 → 538 KiB |
| lottie-viewer | 51 → 69 | 87 → 92 | 10,1 → 4,1 s | 0,021 → 0 | 450 → 510 ms | 813 → 665 KiB |
| base64-bolt | 43 → 82 | 91 → 92 | 7,8 → 3,7 s | 0,259 → 0 | 340 → 210 ms | 696 → 554 KiB |

SEO 100 y buenas prácticas 100 en todas.

**Qué revisar antes de mergear a `main`** (un push a `main` publica):
1. Mirar en el móvil 5-6 herramientas al azar y la home (`npm run build` + preview), sobre todo pdf-flow (no se miró en navegador) y las de vídeo (recordsnap, framesnap, gif-bolt).
2. Clipy y TwitchBolt: abrirlas y bajar un clip (cambiaron las fuentes y la carga de anuncios, no su código).
3. AdSense en la UE: Google pide un CMP certificado (TCF); se activa en el panel de AdSense ("Privacidad y mensajes"), no en el código.
4. Tras publicar: Lighthouse/PageSpeed en producción y Search Console a las 2-4 semanas (títulos nuevos en 9 idiomas).

**Queda fuera (decisión o trabajo grande):**
- CSS común de 443 KB (52 KB comprimido) que bloquea el pintado ~0,9 s: partirlo por página.
- CLS 0,1 de la home (rejilla de tarjetas) y texto + FAQ propios en la home.
- Tema claro (los tokens ya lo permiten).
- `public/sw.js` sin commit: decidir si sobra.

## Cola (orden de trabajo)

### Fase A: base común (primero, afecta a todo)
- [x] A1. Auditoría rápida: Lighthouse móvil de home + 5 herramientas, tamaño de JS por página,
      tiempo de build. Apunta la línea base en el progreso.
- [x] A2. Sistema de diseño: tokens (colores, tipografía, espacios, radios, sombras), componentes
      comunes para la cabecera de herramienta, zona de soltar archivos, botones, pestañas, tarjetas
      de resultado, toasts, bloque de FAQ y bloque de "cómo se usa". Que todas las herramientas
      puedan usarlos.
- [x] A3. Cabecera, menú, buscador de herramientas y pie: más claros, rápidos y útiles (buscar con
      `/` o Ctrl+K, categorías, favoritas/recientes). Comprueba Clipy/TwitchBolt/KickBolt/Klipy.
- [x] A4. Home: que se entienda en 3 segundos qué es, buscador arriba, categorías, las más usadas,
      SEO de la home en 9 idiomas.
- [x] A5. Rendimiento global: fuentes, CSS crítico, imágenes, carga de AdSense y analítica diferida,
      caché en Cloudflare, prefetch de enlaces internos.
- [x] A6. Anuncios global: revisar ubicaciones, hueco reservado, sin CLS, ads.txt, consentimiento.
- [x] A7. SEO global: sitemap, robots, hreflang, OG images, schema común, `llms.txt`, páginas de
      categoría ("herramientas de imagen", "herramientas para desarrolladores"…) con enlaces internos.

### Fase B: herramientas con más demanda (de `docs/PRIORIDAD-REDISENO.md`)
- [x] lorem-flow
- [x] base64-bolt
- [x] recordsnap
- [x] hex-to-rgb
- [x] framesnap
- [x] audiosnap
- [x] pastesnap
- [x] exif-clear
- [x] backgroundremover

### Fase C: el resto
- [x] compresssnap
- [x] cropsnap
- [x] colorsnap
- [x] cleansnap
- [x] watermark-snap
- [x] gif-bolt
- [x] meme-bolt
- [x] favicon-bolt
- [x] svg-optimizer
- [x] pdf-flow
- [x] zip-flow
- [x] qr-bolt
- [x] json-flow
- [x] xml-json
- [x] regex-flow
- [x] sql-flow
- [x] jwt-bolt
- [x] hash-bolt
- [x] url-bolt
- [x] cron-flow
- [x] epoch-flow
- [x] time-bolt
- [x] binary-flow
- [x] morse-flow
- [x] unitflow
- [x] entropy-bolt
- [x] key-doctor
- [x] diffsnap
- [x] markdown-live
- [x] formatflow
- [x] wordflow
- [x] list-mixer
- [x] codecard
- [x] css-designer
- [x] graph-flow
- [x] whiteboard-flow
- [x] device-test
- [x] whois-bolt
- [x] tts-bolt
- [x] subtitles-bolt
- [x] socialbolt
- [x] framebolt
- [x] clip-flow (solo si no forma parte del flujo de Clipy/TwitchBolt; si lo es, sáltala)

### Fase D: repaso de las ya rehechas y cierre
- [x] Pasar el nuevo sistema de diseño y el listón de la sección 3 a qr-reader, aspect-ratio,
      lottie-viewer, html-sanitizer, drawsnap y uuid-generator.
- [x] Pasada final: coherencia visual entre todas, enlaces internos rotos, traducciones que falten
      (`scripts/check-translations.mjs`), Lighthouse final comparado con la línea base de A1.
- [x] Resumen final en `docs/LOOP-PROGRESO.md`: qué se hizo, métricas, qué revisar yo antes de
      mergear a `main`.

> Si al llegar aparece una herramienta nueva en `src/tools/` que no está en la cola, añádela al
> final de la Fase C (salvo que sea de la zona prohibida).
