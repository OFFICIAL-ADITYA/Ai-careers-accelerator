import { describe, expect, it } from 'vitest';
import { SERVICE_METADATA } from '../src/index.js';

describe('Backend Skeleton Smoke Test', () => {
  it('exposes service metadata', () => {
    expect(SERVICE_METADATA.name).toBe('careerpilot-backend');
  });
});
