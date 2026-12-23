import type { Env, Look, Scene, Table } from '../../types';
import { makePen } from './base';
import { sideways, upright, waterfall } from './bars';
import { funnel, heat, scatter, treemap } from './field';
import { race } from './race';
import { pie, radar } from './round';

/** Draws a table as flat shapes and texts, the same ones for the screen, the picture and the video. */
export function draw(table: Table, look: Look, env: Env): Scene {
  const mine = env.mini ? { ...look, legend: false, goal: null, min: null, max: null, focus: null, text: 1 } : { ...look }, { pen, scene } = makePen(table, mine, env); if (!table.rows.length || !table.cols.length) return scene;
  switch (look.kind) {
    case 'bar': sideways(pen); break; case 'pie': pie(pen, false); break; case 'donut': pie(pen, true); break; case 'radar': radar(pen); break; case 'scatter': scatter(pen); break; case 'funnel': funnel(pen); break;
    case 'waterfall': waterfall(pen); break; case 'treemap': treemap(pen); break; case 'heat': heat(pen); break; case 'race': race(pen); break; default: upright(pen, look.kind);
  }
  return scene;
}
