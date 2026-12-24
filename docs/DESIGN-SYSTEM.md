# Cómo está hecha cada web

Cada herramienta es una web propia (logo, colores, tipografía, cabecera, menú y ritmo distintos) sobre una base común. Clipy y Klipy conservan su página de siempre (`src/legacy/LegacyPage.astro`).

## Piezas

| Dónde | Qué es |
|---|---|
| `src/sites/sites.ts` | La ficha de cada web: nombre, logo, paleta, tipografía, tipo de cabecera, titular, fondo, ancho, menú y forma de los bloques de debajo |
| `src/sites/palette.ts`, `fonts.ts` | Colores (con su versión clara y oscura) y tipografías disponibles |
| `src/sites/strings.ts` | Textos comunes de la interfaz en 9 idiomas (`t.ui.*`) |
| `src/sites/story.ts` | Saca del diccionario el titular, los pasos, lo que hace y las preguntas |
| `src/components/site/ToolSite.astro` | La página: cabecera, titular, herramienta, anuncio, bloques, SEO y datos estructurados |
| `src/components/ui/` | Botones, controles, paneles, editor, zona de soltar archivos, avisos… |
| `src/hub/`, `src/components/hub/`, `src/styles/hub.css` | La portada: buscador que acepta texto, enlaces y archivos, dock y lista de apps |
| `src/tools/<slug>/` | La herramienta: interfaz en `components/`, motor sin interfaz en `lib/` |

## Tema
`html[data-theme=light|dark]`, oscuro por defecto y guardado en `olovetools_theme`. Usar siempre los tokens (`bg-ui-surface`, `text-ui-muted`, `bg-acc`, `text-acc-ink`…), nunca colores sueltos ni `dark:` de Tailwind.

## Crear o cambiar una herramienta
1. Ficha en `sites.ts` y slug en `READY`.
2. Componente en `src/tools/<slug>/` que recibe `{ lang, t }`.
3. Textos: `node scripts/i18n-add.mjs <slug> archivo` (una fila por clave: `clave|en|es|fr|de|pt|ru|hi|ja|zh`), `node scripts/i18n-prune.mjs <slug>` para quitar los que ya no se usan y `node scripts/check-i18n.mjs` para comprobar que no falta ninguno.
4. Prueba del motor en `scripts/test-suite-engines.mjs`.
5. `npm run check`, `npm run test:tools`, `npm run build`.

## Reglas
- Lo primero que se ve es la herramienta lista para usar, con un ejemplo a mano si hace falta.
- Una frase por texto, en palabras normales. Sin mayúsculas de adorno ni etiquetas encima de los títulos.
- El anuncio va siempre debajo de la herramienta, con su hueco reservado y lejos de los botones.
- Zonas táctiles de 44 px. Todo se puede hacer con teclado.
- Las islas se escriben también en el servidor: nada de `document`, azar, hora ni idioma del navegador al pintar.
- No llamar `t` a otra variable: el revisor de textos lo confunde con el diccionario.
- `llms.txt`, el sitemap, los iconos y los manifiestos se generan solos al compilar.
