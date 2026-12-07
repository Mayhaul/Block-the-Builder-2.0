import { useCallback, useEffect, useState } from 'react';
import { generationService, isTerminal } from '../services/generationService';
import { getErrorMessage } from '../services/api';
import { JOB_POLL_INTERVAL_MS } from '../config/env';

// Tracks one generation job. Every status shown comes from a backend response; nothing is simulated.
export default function useGenerationJob(resetKey, initialJob) {
  const [job, setJob] = useState(null);
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState('');
  const [pollError, setPollError] = useState('');

  useEffect(() => {
    setJob(initialJob || null);
    setStartError('');
    setPollError('');
  }, [resetKey, initialJob]);

  // Poll while the job is non-terminal. Re-runs on every new job object so polling continues.
  useEffect(() => {
    if (!job?.id || isTerminal(job)) return undefined;
    let cancelled = false;
    let timer;
    const tick = async () => {
      try {
        const next = await generationService.getStatus(job.id);
        if (cancelled) return;
        setPollError('');
        setJob(next);
      } catch (err) {
        if (cancelled) return;
        setPollError(getErrorMessage(err, 'Lost contact with the server. Retrying…'));
        timer = setTimeout(tick, JOB_POLL_INTERVAL_MS);
      }
    };
    timer = setTimeout(tick, JOB_POLL_INTERVAL_MS);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [job]);

  const start = useCallback(async ({ conversationId, specification }) => {
    setStarting(true);
    setStartError('');
    setPollError('');
    try {
      setJob(await generationService.start({ conversationId, specification }));
    } catch (err) {
      setStartError(getErrorMessage(err, 'Could not start generation.'));
    } finally {
      setStarting(false);
    }
  }, []);

  return {
    job, starting, startError, pollError, start,
    running: starting || (!!job && !isTerminal(job)),
  };
}
