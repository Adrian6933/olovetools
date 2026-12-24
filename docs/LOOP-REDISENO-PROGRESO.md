# Rediseño profundo: estado

Encargo: rehacer de cero todas las herramientas menos Clipy, cada una con aspecto de web propia, más útiles, más simples, en claro y oscuro, y con mejor SEO.

## Hecho
- **61 herramientas rehechas** como webs propias (todas menos Clipy y Klipy): interfaz nueva y funciones añadidas. Los motores que ya funcionaban bien se conservaron o se ampliaron.
- **Clipy y Klipy**: mismo aspecto y misma búsqueda. Los juegos y clips salen antes en pantalla, el anuncio baja debajo de los resultados y Clipy encuentra también streamers por su nombre (commit de la rama `clipy-channels`).
- **Portada**: buscador que acepta texto, enlaces y archivos y abre la herramienta que toca; dock personal; temas, páginas legales y 404 rehechos.
- **SEO**: titulares, títulos y descripciones que caben en Google, datos estructurados, enlaces entre herramientas relacionadas, `llms.txt` generado desde los mismos textos.
- **Limpieza**: fuera el código, los componentes y los paquetes que ya no se usaban.

## Comprobado
- `npm run test:tools`, `tsc`, textos completos en 9 idiomas y `npm run build`.
- Las 63 páginas compiladas, en escritorio y móvil, claro y oscuro: sin errores, sin desbordes y sin archivos perdidos.
- Uso real con la versión compilada de QR, imágenes, PDF, ZIP/RAR/7z, gráficos, tarjetas de código, subtítulos, GIF, vídeo, audio y pizarra.
- Con datos reales: los DNS de WhoisBolt y la lista de clips de un canal en TwitchBolt.

## Sin comprobar
- Descargar de verdad desde Twitch, Kick, TikTok y X, y la búsqueda de Clipy y Klipy: solo con respuestas simuladas.
- Las fechas de registro de WhoisBolt con un registro real (los DNS sí).
- Safari, iPhone y Android reales; lápiz y mando físicos.
- M4A y AVIF: el navegador de pruebas no sabe crearlos.
- Vídeos de más de 600 MB y ZIP de más de 400 MB.
