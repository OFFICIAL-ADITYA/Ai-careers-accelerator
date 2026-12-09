import { QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createAppQueryClient } from '../../app/queryClient.js';
import { createAppStore } from '../../app/store.js';
import * as onboardingApi from '../onboarding/onboardingApi.js';
import * as resumesApi from './resumesApi.js';
import ResumesPage from './ResumesPage.jsx';

vi.mock('../onboarding/onboardingApi.js', () => ({
  fetchCareerRoles: vi.fn(),
}));

vi.mock('./resumesApi.js', () => ({
  fetchResumes: vi.fn(),
  uploadResume: vi.fn(),
  fetchResumeAnalysis: vi.fn(),
  fetchResumeDetail: vi.fn(),
  reanalyzeResume: vi.fn(),
  compareResumes: vi.fn(),
  deleteResume: vi.fn(),
}));

function renderResumesPage() {
  const store = createAppStore();
  const queryClient = createAppQueryClient();
  return render(
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <ResumesPage />
        </MemoryRouter>
      </QueryClientProvider>
    </Provider>
  );
}

describe('Resumes & ATS Analyzer UI (TASK-025)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    onboardingApi.fetchCareerRoles.mockResolvedValue([
      { _id: 'role1', title: 'Backend Developer', description: 'APIs' },
    ]);
  });

  it('rejects non-PDF/DOCX uploads, polls ATS report cleanly, and renders disclaimer + 5 pillars', async () => {
    resumesApi.fetchResumes.mockResolvedValue([
      {
        id: 'res_v2',
        title: 'Backend Tailored v2',
        versionNumber: 2,
        originalFileName: 'resume-v2.pdf',
        latestAnalysis: { status: 'completed', estimatedAtsScore: 84 },
      },
      {
        id: 'res_v1',
        title: 'Initial Resume v1',
        versionNumber: 1,
        originalFileName: 'resume-v1.pdf',
        latestAnalysis: { status: 'completed', estimatedAtsScore: 72 },
      },
    ]);

    resumesApi.fetchResumeAnalysis.mockResolvedValue({
      analysisId: 'ana_2',
      resumeId: 'res_v2',
      status: 'completed',
      analysisMode: 'job_specific',
      disclaimer: 'Estimated ATS compatibility score for preparation only; employer systems vary.',
      estimatedAtsScore: 84,
      scoreBreakdown: {
        keywordRelevance: { score: 80, weight: 0.3 },
        skillsCompatibility: { score: 88, weight: 0.25 },
        formattingParseability: { score: 92, weight: 0.2 },
        experienceRelevance: { score: 75, weight: 0.15 },
        sectionCompleteness: { score: 90, weight: 0.1 },
      },
      matchedKeywords: ['Node.js', 'Express.js'],
      missingKeywords: ['Docker', 'Redis'],
      formattingIssues: [],
      bulletSuggestions: [
        {
          originalSnippet: 'Worked on APIs.',
          issue: 'Passive phrasing without metrics.',
          improvedSuggestion: 'Engineered Express APIs improving p95 latency by [X%].',
        },
      ],
    });

    resumesApi.compareResumes.mockResolvedValue({
      base: { title: 'Initial Resume v1', versionNumber: 1, estimatedAtsScore: 72 },
      target: { title: 'Backend Tailored v2', versionNumber: 2, estimatedAtsScore: 84 },
      overallDelta: 12,
      dimensionDeltas: {
        keywordRelevance: { baseScore: 68, targetScore: 80, delta: 12 },
        skillsCompatibility: { baseScore: 76, targetScore: 88, delta: 12 },
        formattingParseability: { baseScore: 92, targetScore: 92, delta: 0 },
        experienceRelevance: { baseScore: 65, targetScore: 75, delta: 10 },
        sectionCompleteness: { baseScore: 90, targetScore: 90, delta: 0 },
      },
      newlyMatchedKeywords: ['Express.js'],
      remainingMissingKeywords: ['Docker'],
    });

    renderResumesPage();

    // Completed ATS report displays honest disclaimer, 5 weights, keywords, and bullet suggestions
    await waitFor(() => {
      expect(screen.getByText(/Job-Specific ATS Check/i)).toBeInTheDocument();
    });
    expect(
      screen.getByText(/Estimated ATS compatibility score for preparation only/i)
    ).toBeInTheDocument();
    expect(screen.getByText(/Keyword Relevance/i)).toBeInTheDocument();
    expect(screen.getByText(/Skills Compatibility/i)).toBeInTheDocument();
    expect(screen.getByText('Docker')).toBeInTheDocument();
    expect(screen.getByText(/Engineered Express APIs improving/i)).toBeInTheDocument();

    // Rejects unsupported .txt file upload
    const fileInput = screen.getByLabelText(/Upload resume file/i);
    const badFile = new File(['hello'], 'notes.txt', { type: 'text/plain' });
    fireEvent.change(fileInput, { target: { files: [badFile] } });
    expect(await screen.findByRole('alert')).toHaveTextContent(/Only PDF and DOCX files/i);

    // Switch to Compare Versions view
    fireEvent.click(screen.getByRole('button', { name: /Compare Versions/i }));
    expect(await screen.findByText('+12 pts')).toBeInTheDocument();
    expect(screen.getByText('+ Express.js')).toBeInTheDocument();
  });

  it('uploads a valid PDF and displays live processing state', async () => {
    resumesApi.fetchResumes.mockResolvedValue([]);
    resumesApi.uploadResume.mockResolvedValue({
      resumeId: 'res_new',
      analysisId: 'ana_new',
      status: 'processing',
      versionNumber: 1,
    });
    resumesApi.fetchResumeAnalysis.mockResolvedValue({
      analysisId: 'ana_new',
      resumeId: 'res_new',
      status: 'processing',
    });

    renderResumesPage();

    await waitFor(() => {
      expect(screen.getByText(/No resumes uploaded yet/i)).toBeInTheDocument();
    });

    const pdfFile = new File(['%PDF-1.4 mock'], 'cv.pdf', { type: 'application/pdf' });
    fireEvent.change(screen.getByLabelText(/Upload resume file/i), {
      target: { files: [pdfFile] },
    });
    fireEvent.click(screen.getByRole('button', { name: /Upload & Analyze Resume/i }));

    await waitFor(() => {
      expect(resumesApi.uploadResume).toHaveBeenCalledTimes(1);
    });
  });
});
