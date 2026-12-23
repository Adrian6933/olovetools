import { serve } from '../../../lib/workerPool';
import { runOptimize } from './engine';
import type { OptimizeResult, OptimizerSettings } from './types';

export interface SvgJob { source: string; settings: OptimizerSettings }
serve<SvgJob, OptimizeResult>(async ({ source, settings }) => ({ result: await runOptimize({ id: 0, source, settings }) }));
