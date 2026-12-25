import { runHeadless, type Job } from './bot';

/** Runs bot matches off the page. Stopping it means ending the worker. */
self.onmessage = (e: MessageEvent<Job[]>) => {
  for (const job of e.data) {
    try { const { summary, replay } = runHeadless(job); self.postMessage({ summary, replay: summary.won ? null : replay }); } catch (err) { self.postMessage({ error: (err as Error).message }); return; }
  }
  self.postMessage({ done: true });
};
