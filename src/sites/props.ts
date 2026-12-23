import type { UiStrings } from './strings';

/** Lo que recibe el componente de cada herramienta: idioma y textos (`t.ui` = comunes). */
export interface ToolProps {
  lang: string;
  t: Record<string, any> & { ui: UiStrings };
}
