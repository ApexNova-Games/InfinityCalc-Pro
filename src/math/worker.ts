/// <reference lib="webworker" />
import {
  evaluateBigExpression,
  findBirthdayInPi,
  huntLargePrime,
} from './engine';
import type { WorkerResponseMessage } from '../types';

type WorkerRequest =
  | {
      type: 'calc';
      jobId: string;
      expression: string;
      angleMode: 'RAD' | 'DEG';
      precision: number;
      ansValue?: string;
      memValue?: string;
    }
  | {
      type: 'find-prime';
      jobId: string;
      targetDigits: number;
      startFrom?: string;
    }
  | {
      type: 'pi-search';
      jobId: string;
      dateIso: string;
      customDigits: string;
      depth: number;
    }
  | {
      type: 'cancel';
      jobId: string;
    };

const cancelledJobs = new Set<string>();

const post = (msg: WorkerResponseMessage) => {
  self.postMessage(msg);
};

self.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const data = event.data;
  if (data.type === 'cancel') {
    cancelledJobs.add(data.jobId);
    return;
  }

  const jobId = data.jobId;
  const shouldCancel = () => cancelledJobs.has(jobId);

  try {
    if (data.type === 'calc') {
      post({ type: 'progress', jobId, phase: 'Parsing expression...', percent: 5 });
      const { result, fullText } = evaluateBigExpression(data.expression, {
        angleMode: data.angleMode,
        precision: data.precision,
        previewLimit: 5_000,
        ansValue: data.ansValue,
        memValue: data.memValue,
        timeoutMs: 30_000,
        shouldCancel,
        onProgress: (phase, percent) => {
          post({ type: 'progress', jobId, phase, percent });
        },
      });
      cancelledJobs.delete(jobId);
      post({ type: 'calc-done', jobId, result, fullText });
      return;
    }

    if (data.type === 'find-prime') {
      const start = performance.now();
      post({
        type: 'progress',
        jobId,
        phase: `Searching for a ${data.targetDigits}-digit prime...`,
        testedCount: 0,
      });
      const found = huntLargePrime(
        data.targetDigits,
        data.startFrom,
        (tested, candidatePreview) => {
          post({
            type: 'progress',
            jobId,
            phase: `Testing ${candidatePreview} (${tested.toLocaleString()} checked)...`,
            testedCount: tested,
          });
        },
        shouldCancel,
      );
      cancelledJobs.delete(jobId);
      post({
        type: 'prime-done',
        jobId,
        prime: found.prime,
        digits: found.digits,
        tested: found.tested,
        elapsedMs: Math.max(0.1, performance.now() - start),
      });
      return;
    }

    if (data.type === 'pi-search') {
      const start = performance.now();
      post({
        type: 'progress',
        jobId,
        phase: `Generating ${data.depth.toLocaleString()} digits of Pi...`,
        percent: 10,
      });
      const found = findBirthdayInPi(data.dateIso, data.customDigits, data.depth, {
        shouldCancel,
        onProgress: (phase, percent) => {
          post({ type: 'progress', jobId, phase, percent });
        },
      });
      cancelledJobs.delete(jobId);
      post({
        type: 'pi-search-done',
        jobId,
        totalPiDigits: found.totalPiDigits,
        elapsedMs: Math.max(0.1, performance.now() - start),
        matches: found.matches,
      });
    }
  } catch (err) {
    cancelledJobs.delete(jobId);
    const message = err instanceof Error ? err.message : 'Unexpected computation error.';
    post({ type: 'error', jobId, message });
  }
};
