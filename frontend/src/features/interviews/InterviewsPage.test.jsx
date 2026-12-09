import { QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createAppQueryClient } from '../../app/queryClient.js';
import { createAppStore } from '../../app/store.js';
import * as interviewsApi from './interviewsApi.js';
import InterviewsPage from './InterviewsPage.jsx';

vi.mock('./interviewsApi.js', () => ({
  createInterview: vi.fn(),
  fetchInterviews: vi.fn(),
  fetchInterviewDetail: vi.fn(),
  submitInterviewAnswer: vi.fn(),
  pauseInterview: vi.fn(),
  resumeInterview: vi.fn(),
  completeInterview: vi.fn(),
}));

function renderInterviewsPage() {
  const store = createAppStore();
  const queryClient = createAppQueryClient();
  return render(
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <InterviewsPage />
        </MemoryRouter>
      </QueryClientProvider>
    </Provider>
  );
}

describe('AI Mock Interviews UI (TASK-034)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('displays company practice disclaimer, preserves draft on transient failure, and shows 6-axis rubric', async () => {
    interviewsApi.fetchInterviews.mockResolvedValue([
      {
        id: 'iv_1',
        targetRoleTitle: 'Backend Developer',
        interviewType: 'company_practice',
        difficulty: 'medium',
        status: 'in_progress',
        companyPracticeLabel: 'Practice Simulation — Not Official Company Questions',
      },
    ]);

    const questionBase = {
      id: 'q_1',
      orderIndex: 1,
      isFollowUp: false,
      questionText: 'How would you optimize slow MongoDB aggregation queries?',
      userAnswerText: null,
      rubricScores: null,
      questionScore: null,
    };

    interviewsApi.fetchInterviewDetail
      .mockResolvedValueOnce({
        interview: {
          id: 'iv_1',
          targetRoleTitle: 'Backend Developer',
          interviewType: 'company_practice',
          difficulty: 'medium',
          status: 'in_progress',
          companyPracticeLabel: 'Practice Simulation — Not Official Company Questions',
        },
        questions: [questionBase],
      })
      .mockResolvedValue({
        interview: {
          id: 'iv_1',
          targetRoleTitle: 'Backend Developer',
          interviewType: 'company_practice',
          difficulty: 'medium',
          status: 'in_progress',
          companyPracticeLabel: 'Practice Simulation — Not Official Company Questions',
        },
        questions: [
          {
            ...questionBase,
            userAnswerText: 'Add selective compound indexes early in the pipeline.',
            questionScore: 88,
            rubricScores: {
              technicalCorrectness: 9,
              relevance: 9,
              completeness: 8,
              clarity: 9,
              problemSolving: 8.5,
              communication: 9,
            },
            feedback: 'Strong pipeline ordering explanation.',
            suggestedAnswer: 'Use $match before $lookup and inspect executionStats.',
          },
        ],
      });

    // Fail once transiently, then succeed
    interviewsApi.submitInterviewAnswer
      .mockRejectedValueOnce(new Error('Network glitch'))
      .mockResolvedValueOnce({ evaluation: { questionScore: 88 } });

    renderInterviewsPage();

    expect(
      await screen.findByText(/Practice Simulation — Not Official Company Questions/i)
    ).toBeInTheDocument();

    const editor = screen.getByLabelText(/Your Answer/i);
    fireEvent.change(editor, {
      target: { value: 'Add selective compound indexes early in the pipeline.' },
    });

    // Trigger failed submit and confirm draft text stays intact!
    fireEvent.click(screen.getByRole('button', { name: /Submit Answer/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/draft was preserved/i);
    expect(screen.getByLabelText(/Your Answer/i).value).toBe(
      'Add selective compound indexes early in the pipeline.'
    );

    // Retry submit -> succeeds and renders 6-axis rubric evaluation
    fireEvent.click(screen.getByRole('button', { name: /Submit Answer/i }));
    await waitFor(() => {
      expect(screen.getByText(/6-Axis Rubric Evaluation/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/Question Score: 88\/100/i)).toBeInTheDocument();
    expect(screen.getByText(/Technical Correctness/i)).toBeInTheDocument();
  });
});
