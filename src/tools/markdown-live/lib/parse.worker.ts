import { parse } from './parser';
import { render } from './render';
import type { WorkerRequest, WorkerResponse } from '../types';

const scope = self as unknown as DedicatedWorkerGlobalScope;

scope.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const { id, text } = event.data;
  const doc = parse(text);
  const message: WorkerResponse = {
    id,
    html: render(doc.blocks),
    toc: doc.toc,
    stats: doc.stats,
    frontMatter: doc.frontMatter,
  };
  scope.postMessage(message);
};
