# Sistema de diseño común (A2)

Para herramientas nuevas o rehechas. Código en `src/components/ui/` (importar desde `../../components/ui`)
y tokens en `src/styles/global.css` (bloque "Sistema de diseño común"). Primer uso real: `src/tools/lorem-flow/LoremFlow.tsx`.

No se aplica a Clipy, TwitchBolt, KickBolt ni Klipy (usan su propio `--color-accent-rgb`, que no se toca).

## Tokens (utilidades de Tailwind)

| Token | Uso |
|---|---|
| `bg-ui-bg` | fondo de la página de la herramienta |
| `bg-ui-surface` / `bg-ui-raised` / `bg-ui-sunken` | tarjetas / elementos encima / campos y zonas hundidas |
| `border-ui-border` / `border-ui-border-strong` | bordes suaves / campos y botones |
| `text-ui-text` / `text-ui-muted` / `text-ui-subtle` | texto principal / secundario / pistas (todos AA sobre surface) |
| `text-ui-success` / `text-ui-danger` / `text-ui-warning` | estados |
| `bg-acc`, `text-acc-text`, `text-acc-ink`, `bg-acc-hover`, `bg-acc/20`… | acento de la herramienta |
| `rounded-ui-sm` (10 px) / `rounded-ui` (14 px) / `rounded-ui-lg` (20 px) / `rounded-ui-xl` (24 px) | controles pequeños / controles / bloques / paneles |
| `shadow-ui-card` / `shadow-ui-pop` | tarjetas / flotantes (toasts, menús) |
| `ui-focus` | anillo de foco visible solo con teclado |

### Acento por herramienta
En la raíz de la herramienta: `style={accentVars(ACCENTS.violet)}` (o `accentVars({ accent, hover, text, ink })`).
`ACCENTS` trae 9 colores con contraste ya comprobado: violet, blue, cyan, teal, emerald, amber, orange, rose, pink.
`text` = acento como texto sobre oscuro (≥ 4,5:1); `ink` = texto encima del acento (blanco no vale en amarillos/verdes).

## Componentes

| Componente | Qué es |
|---|---|
| `ToolHeading` | H1 (búsqueda real) + línea de qué hace + chapas opcionales. Compacto: la herramienta queda arriba en 375 px. |
| `Button`, `buttonClass()` | variantes `primary` / `secondary` / `ghost` / `danger`, tamaños `md` (44 px) / `sm` / `icon` / `icon-sm`. `buttonClass` para `<a>`. |
| `CopyButton` | copia con un clic, confirma "Copied!" en el sitio y lo anuncia (aria-live). |
| `Card`, `FieldLabel` | superficie estándar; etiqueta pequeña de grupo de controles. |
| `Segmented` | pestañas (`role="tabs"`) o ajuste uno-de-n (`radio`), flechas del teclado, RTL, `fill` + `columns`. |
| `Chip` | preajustes y filtros (aria-pressed). |
| `DropZone` | soltar archivos en la caja o en toda la página (`windowDrop`), clic/teclado, Ctrl+V (`acceptPaste`), `accept`, `maxSize`, `multiple`, `onReject(file, 'type'|'size'|'count')`. Con `children` muestra el archivo cargado y sigue aceptando soltar. |
| `ResultCard` | caja del resultado con título, meta, acciones y estados `working` (barra con progreso real o indeterminada) / `error` (mensaje que dice qué hacer) / `done`. |
| `Toaster` + `toast()` | avisos breves; `toast.success/error/info(msg)`. Un `<Toaster />` por isla. |
| `HowToSteps` | "Cómo se usa" en lista ordenada con número, título, texto y arte propio opcional. |
| `FeatureGrid` | rejilla de lo que hace, con icono propio. |
| `FaqBlock` | FAQ con `<details>` nativo (funciona sin JS; el schema FAQPage lo pone la página). |
| `SectionTitle` | H2 de bloques de contenido. |

Utilidades: `copyText()` (`src/lib/clipboard.ts`), `downloadBlob()` y `formatBytes()` (`src/lib/download.ts`, revoca la URL sola).

## Reglas
- Zonas táctiles ≥ 44 px en móvil (`Button md`, `Chip` 40 px solo en filas de preajustes).
- Nada de anuncios encima de la herramienta ni pegados a botones.
- Movimiento suave y corto; `prefers-reduced-motion` ya lo corta la regla global.
- Tema: solo oscuro por ahora. Los tokens tienen nombre de función, así que un tema claro sería redefinir el bloque de tokens (pendiente de decidir para toda la web).
