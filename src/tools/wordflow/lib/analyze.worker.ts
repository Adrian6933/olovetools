/// <reference lib="webworker" />
import { analyze } from './analyze';
import type { WorkerRequest, WorkerResponse } from '../types';

const scope = self as unknown as DedicatedWorkerGlobalScope;
scope.onmessage = ({ data }: MessageEvent<WorkerRequest>) => scope.postMessage({ id: data.id, analysis: analyze(data.text, data.lang) } satisfies WorkerResponse);
