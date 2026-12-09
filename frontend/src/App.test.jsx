import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import App from './App.jsx';

describe('App Root Integration', () => {
  it('renders LandingPage tagline without crashing', async () => {
    window.history.pushState({}, '', '/');
    render(<App />);
    expect(
      await screen.findByRole('heading', { name: 'Analyse. Learn. Prepare. Get Hired.' })
    ).toBeInTheDocument();
  });

  it('defaults theme cleanly when matchMedia is absent', () => {
    const original = window.matchMedia;
    vi.stubGlobal('matchMedia', undefined);
    render(<App />);
    vi.stubGlobal('matchMedia', original);
  });
});
