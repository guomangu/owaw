import { useCallback, useEffect, useRef, useState } from 'react';
import { API_BASE_URL } from '@/lib/config';
import { storageGet, storageSet } from '@/services/storage-adapter';

/** Couche 4 : file de mutations hors-ligne idempotentes (Idempotency-Key), rejou\u00e9e avec backoff. */
export interface QueuedMutation {
  id: string;
  method: string;
  path: string;
  body: unknown;
  idempotencyKey: string;
  attempts: number;
  createdAt: number;
}

const QUEUE_KEY = 'cms:offline-queue';

async function readQueue(): Promise<QueuedMutation[]> {
  const raw = await storageGet(QUEUE_KEY);
  if (!raw) return [];
  try {
    return JSON.parse(raw) as QueuedMutation[];
  } catch {
    return [];
  }
}

async function writeQueue(queue: QueuedMutation[]): Promise<void> {
  await storageSet(QUEUE_KEY, JSON.stringify(queue)).catch(() => {});
}

/** File de mutations idempotentes rejou\u00e9es \u00e0 la reconnexion (backoff exponentiel plafonn\u00e9). */
export function useOfflineQueue() {
  const [pending, setPending] = useState(0);
  const [conflicts, setConflicts] = useState<string[]>([]);
  const flushing = useRef(false);

  const flush = useCallback(async () => {
    if (flushing.current) return;
    flushing.current = true;
    try {
      let queue = await readQueue();
      while (queue.length > 0) {
        const [job, ...rest] = queue;
        try {
          const response = await fetch(`${API_BASE_URL}${job.path}`, {
            method: job.method,
            headers: { 'content-type': 'application/json', 'Idempotency-Key': job.idempotencyKey },
            body: JSON.stringify(job.body),
          });
          if (response.status === 409) setConflicts((c) => [...c, job.idempotencyKey]);
          queue = response.ok || response.status === 409 || response.status === 400 ? rest : queue;
          if (!(response.ok || response.status === 409 || response.status === 400)) {
            job.attempts += 1;
            queue = [job, ...rest];
            await new Promise((resolve) => setTimeout(resolve, Math.min(2 ** job.attempts * 1000, 30_000)));
          }
        } catch {
          break; // hors-ligne : on arr\u00eatre et on r\u00e9essaiera plus tard
        }
        await writeQueue(queue);
        setPending(queue.length);
      }
    } finally {
      flushing.current = false;
    }
  }, []);

  const enqueue = useCallback(async (mutation: Omit<QueuedMutation, 'attempts' | 'createdAt'>) => {
    const queue = await readQueue();
    if (queue.some((q) => q.idempotencyKey === mutation.idempotencyKey)) return;
    queue.push({ ...mutation, attempts: 0, createdAt: Date.now() });
    await writeQueue(queue);
    setPending(queue.length);
    void flush();
  }, [flush]);

  useEffect(() => {
    void readQueue().then((q) => setPending(q.length));
  }, []);

  return { pending, conflicts, enqueue, flush };
}
