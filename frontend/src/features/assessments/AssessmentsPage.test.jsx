import { QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createAppQueryClient } from '../../app/queryClient.js';
import { createAppStore } from '../../app/store.js';
import * as assessmentsApi from './assessmentsApi.js';
import AssessmentsPage from './AssessmentsPage.jsx';

vi.mock('./assessmentsApi.js', () => ({
  fetchAssessments: vi.fn(),
  startAssessment: vi.fn(),
  submitAssessmentAttempt: vi.fn(),
  fetchAssessmentHistory: vi.fn(),
  fetchAssessmentAttemptDetail: vi.fn(),
}));

function renderAssessmentsPage() {
  const store = createAppStore();
  const queryClient = createAppQueryClient();
  return render(
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <AssessmentsPage />
        </MemoryRouter>
      </QueryClientProvider>
    </Provider>
  );
}

describe('Assessment Center & Timed Runner UI (TASK-037)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('starts a timed MCQ quiz, submits answers, and displays weak topics + verified skill upgrade', async () => {
    assessmentsApi.fetchAssessments.mockResolvedValue([
      {
        id: 'assm_1',
        title: 'Node.js & Express API Fundamentals',
        category: 'topic_quiz',
        difficulty: 'intermediate',
        durationMinutes: 15,
        questionCount: 2,
        skills: [{ id: 's1', canonicalName: 'Node.js' }],
      },
    ]);

    assessmentsApi.startAssessment.mockResolvedValue({
      attemptId: 'att_1',
      assessmentId: 'assm_1',
      title: 'Node.js & Express API Fundamentals',
      durationMinutes: 15,
      startedAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
      questions: [
        {
          questionId: 'q1',
          topic: 'REST Semantics',
          difficultyTier: 'beginner',
          prompt: 'Which code signals async background acceptance?',
          options: ['200', '201', '202', '404'],
        },
        {
          questionId: 'q2',
          topic: 'Auth Security',
          difficultyTier: 'intermediate',
          prompt: 'What mitigates refresh token theft?',
          options: ['Longer TTL', 'Reuse detection revocation', 'Plaintext cookies', 'None'],
        },
      ],
    });

    assessmentsApi.submitAssessmentAttempt.mockResolvedValue({
      attemptId: 'att_1',
      scorePercent: 50,
      correctCount: 1,
      totalQuestions: 2,
      upgradedSkillsCount: 1,
      weakTopics: [{ topic: 'Auth Security', accuracyPercent: 0 }],
      gradedAnswers: [
        {
          questionId: 'q1',
          topic: 'REST Semantics',
          isCorrect: true,
          explanation: '202 Accepted represents queued background work.',
        },
        {
          questionId: 'q2',
          topic: 'Auth Security',
          isCorrect: false,
          explanation: 'Refresh rotation reuse detection revokes the token family.',
        },
      ],
    });

    renderAssessmentsPage();

    expect(await screen.findByText('Node.js & Express API Fundamentals')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Start Timed Assessment/i }));

    // Answer Q1, navigate Next, answer Q2, submit
    expect(
      await screen.findByText(/Which code signals async background acceptance/i)
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /202/i }));
    fireEvent.click(screen.getByRole('button', { name: /^Next$/i }));

    expect(await screen.findByText(/What mitigates refresh token theft/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Longer TTL/i }));
    fireEvent.click(screen.getByRole('button', { name: /Submit Assessment/i }));

    expect(await screen.findByText(/1 \/ 2 Correct/i)).toBeInTheDocument();
    expect(screen.getByText(/1 Skill\(s\) Upgraded to Assessment Verified/i)).toBeInTheDocument();
    expect(screen.getByText(/Auth Security \(0%\)/i)).toBeInTheDocument();
    expect(screen.getByText(/202 Accepted represents queued/i)).toBeInTheDocument();
  });
});
