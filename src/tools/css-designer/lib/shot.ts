import type { Design } from '../types';
import { layersOf, live } from './css';

/** The element as a picture, with air around it for the shadow. */
export async function toPng(d: Design, html: string, k = 3): Promise<Blob> {
  const reach = Math.ceil(Math.max(8, ...layersOf(d).filter(l => !l.inset).map(l => Math.max(Math.abs(l.x), Math.abs(l.y)) + l.blur + l.spread))), w = d.w + reach * 2, h = d.h + reach * 2, box = `<div xmlns="http://www.w3.org/1999/xhtml" style="display:grid;place-items:center;width:${w}px;height:${h}px"><style>*{box-sizing:border-box}${live(d, 'x', true).replace(/&/g, '&amp;').replace(/</g, '&lt;')}</style>${html}</div>`;
  const img = new Image(); img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w * k}" height="${h * k}" viewBox="0 0 ${w} ${h}"><foreignObject width="${w}" height="${h}">${box}</foreignObject></svg>`)}`; await img.decode(); const c = document.createElement('canvas'); c.width = w * k; c.height = h * k; c.getContext('2d')!.drawImage(img, 0, 0); return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('png')), 'image/png'));
}
