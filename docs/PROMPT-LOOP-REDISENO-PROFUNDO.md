# Prompt para /loop: rediseño profundo, herramienta por herramienta

Preparado el 7 dic 2026. Para lanzarlo cuando el usuario lo diga (pensado para un modelo más barato
y sesiones largas). Es la segunda gran pasada, después de `docs/PROMPT-LOOP-MEJORA-TOTAL.md`, que
solo recolocó y retituló las herramientas.

## Cómo lanzarlo

En una sesión nueva en esta carpeta:

```
/loop Lee docs/PROMPT-LOOP-REDISENO-PROFUNDO.md y docs/LOOP-REDISENO-PROGRESO.md y haz la siguiente iteración tal como dice.
```

Cada vuelta avanza **un paso** de **una** herramienta (ver sección 3). Una herramienta tarda varias
vueltas; no se pasa a la siguiente hasta cerrarla. Todo queda apuntado en
`docs/LOOP-REDISENO-PROGRESO.md`, así que si se corta, al relanzarlo sigue donde iba.

---

# Encargo (esto es lo que lee Claude en cada vuelta)

## 1. La idea

Hoy cada herramienta de oLoveTools parece una subpágina sencilla de una suite. Lo que se quiere es
lo contrario: **cada herramienta tiene que sentirse como una web propia, especializada solo en eso**,
como las webs que existen solo para una tarea (un conversor de audio, un generador de QR, un
formateador de JSON…). Quien llega buscando esa tarea tiene que encontrar la mejor herramienta que
existe para ella, con muchas opciones, bien organizada y bonita, sin sensación de "esto es un
apartado más de otra web".

El hub (la home con todas las herramientas) sigue existiendo y se puede llegar a él, pero de forma
discreta. Dentro de una herramienta, el protagonista es la herramienta.

Tienes libertad total para tirar el diseño actual de cada herramienta y hacerlo de cero.

## 2. Qué tiene que tener cada herramienta al terminar

**Identidad propia**
- Diseño propio de esa herramienta: su color, su ilustración o iconografía, su tono. Coherente con
  el sistema de diseño (`docs/DESIGN-SYSTEM.md`, `src/components/ui`) en lo básico (accesibilidad,
  espacios, botones), pero que no parezca una plantilla repetida.
- Cabecera y menú **propios de la herramienta**, no los mismos en todas: secciones de esa
  herramienta (por ejemplo en AudioSnap: Recortar · Convertir · Normalizar · Grabar · Guías), modos,
  ejemplos, ayuda. El menú se adapta al público de esa herramienta. La marca oLoveTools y el enlace
  al hub van pequeños, no delante.
- Quitar los elementos de suite genéricos que la hacen parecer una subpágina (bloques flotantes o
  botones comunes que no aportan a esta herramienta). Las herramientas relacionadas, si se dejan,
  van integradas con sentido (por ejemplo "después de recortar, convierte a MP3"), no como lista
  suelta.

**Muchas funciones (nivel de la mejor de pago)**
- Antes de diseñar, estudia las 5 primeras de Google para su búsqueda principal y 2-3 de pago:
  lista todo lo que hacen. La nuestra tiene que hacer eso y más, gratis y en el navegador cuando se
  pueda.
- Objetivo orientativo: 10-20 funciones nuevas útiles de verdad por herramienta (modos, ajustes,
  lotes, ajustes guardados, plantillas, atajos de teclado, deshacer, historial, comparar
  antes/después, exportar en varios formatos, compartir, pegar con Ctrl+V, arrastrar en toda la
  página…).
- Varias "páginas" o pestañas dentro de la herramienta si hace falta (el editor, ejemplos, guía,
  preguntas), sin cargar todo de golpe.

**Fácil de entender**
- Primera pantalla de móvil (375 px): qué hace y la herramienta lista para usarse.
- Recorrido guiado para el que llega por primera vez; opciones avanzadas plegadas para no agobiar.
- Estados claros: vacío, cargando con progreso real, error que explica qué hacer, éxito.

**SEO y búsqueda con IA, 9 idiomas** (lo de la pasada anterior se mantiene y se amplía)
- Contenido propio y útil debajo: guía paso a paso, casos de uso, comparativas, tablas, 8-12
  preguntas frecuentes reales, ejemplos. Textos naturales en cada idioma.
- Si encaja, subpáginas propias indexables de la herramienta (por ejemplo "convertir WAV a MP3",
  "recortar audio online") con su título y contenido, enlazadas desde el menú de la herramienta.
- Datos estructurados, hreflang y canonical correctos.

**Rapidez y anuncios** (no empeorar lo ganado)
- Móvil: LCP < 2,5 s, CLS < 0,05, INP < 200 ms. Librerías pesadas con carga diferida.
- Anuncios nunca encima de la herramienta ni pegados a botones, con hueco reservado. Más contenido
  útil y más tiempo en la página = más anuncios vistos.

## 3. Pasos por herramienta (una vuelta = un paso)

Apunta en el progreso en qué paso está cada herramienta.

1. **Estudio**: lee el código actual, sus textos y sus visitas; estudia la competencia (sección 2).
   Escribe en el progreso: público, búsquedas principales por idioma, lista de funciones a añadir,
   estructura del menú propio y de las secciones.
2. **Construcción**: diseño nuevo completo y funciones nuevas (puede ocupar varias vueltas; haz
   commits parciales que compilen).
3. **Textos y SEO** en 9 idiomas, subpáginas si las hay.
4. **Revisión a fondo**: build de producción, móvil y escritorio, modo oscuro, 3 idiomas (uno ja o
   zh), flujo completo con datos reales, consola limpia, Lighthouse antes/después, accesibilidad.
   Apunta errores y arréglalos.
5. **Segunda pasada de mejora**: con la herramienta ya hecha, busca qué más se puede mejorar (diseño,
   navegación, funciones que faltan) y hazlo. Solo entonces márcala como terminada.

Cuando estén todas: **segunda ronda** desde la primera, revisando cada una otra vez por si se
puede seguir mejorando.

## 4. Reglas

- Rama `rediseno-profundo` (créala desde `main` la primera vez). Commits en inglés, uno por paso.
  `git push origin rediseno-profundo` sí; **nunca push ni merge a `main`** (publica en producción)
  hasta que el usuario lo diga.
- **No se tocan** `clipy`, `twitchbolt`, `kickbolt` ni `klipy`. Si cambias algo común, comprueba
  que siguen cargando.
- Nunca claves ni `.env` en código, commits ni notas.
- Si el contexto crece mucho, escribe `.claude/handoff.md` y sigue en una sesión nueva.
- Cada 3 herramientas terminadas, actualiza la nota de Obsidian
  `C:\Users\adria\Documents\Obsidian\Proyectos\olovetools.md`.
- Pruebas: `npx tsc --noEmit`, `npm run build`, preview `olovetools-cf-preview` (puerto 8799; tras
  cada build pararlo y arrancarlo). Lighthouse local con `npx -y lighthouse@12`.

## 5. Tarea 0 (antes de la primera herramienta): el inicio se recoloca al volver

Problema que ve el usuario: al volver de una herramienta al inicio, todas las tarjetas se mueven y se
recolocan con un pequeño tirón.

Causa vista en `src/components/Home.tsx`: el orden "Recomendado" se calcula después de cargar, con
las visitas propias (localStorage) y luego otra vez cuando llega `/api/stats`; cada cambio de orden
se anima con `layout` de framer-motion (`AnimatePresence` + `motion.div layout`, hacia la línea
800). Al volver de una herramienta las visitas han cambiado, así que el orden cambia y todo se
mueve, a veces dos veces.

Arreglo propuesto: no animar los reordenamientos automáticos (solo los que provoca el usuario al
filtrar o cambiar de orden); aplicar el orden una sola vez, cuando ya estén las dos fuentes; y
congelar el orden durante la sesión (sessionStorage) para que volver de una herramienta no lo
cambie. Probar volviendo atrás varias veces en móvil y escritorio.

## 6. Orden de las herramientas

Por demanda: primero las que más visitas e impresiones tienen (mira `docs/PRIORIDAD-REDISENO.md`,
Search Console si hay acceso y `/api/stats`), luego el resto. Crea la cola en
`docs/LOOP-REDISENO-PROGRESO.md` la primera vez, con todas las de `src/tools/` menos las cuatro
prohibidas, incluidas las que ya se "rehicieron" antes (también pasan por este rediseño profundo).
