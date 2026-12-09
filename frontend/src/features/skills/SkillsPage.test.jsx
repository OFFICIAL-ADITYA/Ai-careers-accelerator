import { QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createAppQueryClient } from '../../app/queryClient.js';
import { createAppStore } from '../../app/store.js';
import * as profileApi from '../profile/profileApi.js';
import * as skillsApi from './skillsApi.js';
import SkillsPage from './SkillsPage.jsx';

vi.mock('../profile/profileApi.js', () => ({
  fetchMyProfile: vi.fn(),
}));

vi.mock('./skillsApi.js', () => ({
  fetchCanonicalSkills: vi.fn(),
  fetchSkillRoles: vi.fn(),
  fetchMySkills: vi.fn(),
  upsertMySkill: vi.fn(),
  deleteMySkill: vi.fn(),
  runSkillGapAnalysis: vi.fn(),
  fetchSkillGapAnalysis: vi.fn(),
}));

function renderSkillsPage() {
  const store = createAppStore();
  const queryClient = createAppQueryClient();
  return render(
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <SkillsPage />
        </MemoryRouter>
      </QueryClientProvider>
    </Provider>
  );
}

describe('Skill Gap Analyzer UI (TASK-028)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    profileApi.fetchMyProfile.mockResolvedValue({
      user: { id: 'u1' },
      profile: { primaryTargetRoleId: 'role_be' },
    });
    skillsApi.fetchSkillRoles.mockResolvedValue([
      {
        _id: 'role_be',
        slug: 'backend-developer',
        title: 'Backend Developer',
        description: 'APIs and databases',
      },
    ]);
    skillsApi.fetchCanonicalSkills.mockResolvedValue([
      { id: 'skill_docker', canonicalName: 'Docker', slug: 'docker', category: 'cloud_devops' },
      { id: 'skill_node', canonicalName: 'Node.js', slug: 'nodejs', category: 'framework' },
    ]);
  });

  it('displays 0% empty-state CTA when user has no recorded skills (AC-013)', async () => {
    skillsApi.fetchMySkills.mockResolvedValue([]);
    skillsApi.fetchSkillGapAnalysis.mockResolvedValue({
      careerRole: { id: 'role_be', title: 'Backend Developer', description: 'APIs' },
      compatibilityPercent: 0,
      matchedSkills: [],
      missingMandatorySkills: [
        {
          skillId: 'skill_node',
          canonicalName: 'Node.js',
          importance: 'mandatory',
          priorityRank: 1,
          userLevel: 0,
          targetLevel: 4,
          recommendedResources: [{ searchQuery: 'Node.js official documentation' }],
        },
      ],
      missingOptionalSkills: [],
      recommendedProjects: [],
    });

    renderSkillsPage();

    expect(await screen.findByText('0% Match')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Upload Resume to Extract Skills/i })
    ).toBeInTheDocument();
  });

  it('renders prioritized mandatory vs optional gaps, provenance matrix, and capstone projects', async () => {
    skillsApi.fetchMySkills.mockResolvedValue([
      {
        skillId: 'skill_node',
        canonicalName: 'Node.js',
        slug: 'nodejs',
        provenance: 'assessment_verified',
        proficiencyLevel: 5,
        verifiedScore: 92,
      },
      {
        skillId: 'skill_sql',
        canonicalName: 'SQL',
        slug: 'sql',
        provenance: 'self_reported',
        proficiencyLevel: 3,
      },
    ]);

    skillsApi.fetchSkillGapAnalysis.mockResolvedValue({
      careerRole: { id: 'role_be', title: 'Backend Developer', description: 'APIs and databases' },
      compatibilityPercent: 64.5,
      matchedSkills: [
        {
          skillId: 'skill_node',
          canonicalName: 'Node.js',
          provenance: 'assessment_verified',
          userLevel: 5,
          targetLevel: 4,
        },
      ],
      missingMandatorySkills: [
        {
          skillId: 'skill_docker',
          canonicalName: 'Docker',
          importance: 'mandatory',
          priorityRank: 1,
          userLevel: 0,
          targetLevel: 3,
          recommendedResources: [{ searchQuery: 'Docker official documentation tutorial' }],
        },
      ],
      missingOptionalSkills: [
        {
          skillId: 'skill_redis',
          canonicalName: 'Redis',
          importance: 'optional',
          priorityRank: 2,
          userLevel: 0,
          targetLevel: 3,
        },
      ],
      recommendedProjects: [
        {
          title: 'Containerized REST Service',
          description: 'Package Node.js + Redis with Docker Compose.',
          targetSkills: ['Docker', 'Redis'],
        },
      ],
    });

    skillsApi.upsertMySkill.mockResolvedValue({
      skillId: 'skill_docker',
      canonicalName: 'Docker',
      provenance: 'self_reported',
      proficiencyLevel: 3,
    });
    skillsApi.runSkillGapAnalysis.mockResolvedValue({
      careerRole: { id: 'role_be', title: 'Backend Developer', description: 'APIs' },
      compatibilityPercent: 78,
      matchedSkills: [],
      missingMandatorySkills: [],
      missingOptionalSkills: [],
      recommendedProjects: [],
    });

    renderSkillsPage();

    expect(await screen.findByText(/Backend Developer Compatibility/i)).toBeInTheDocument();
    expect(screen.getByText('#1 Mandatory')).toBeInTheDocument();
    expect(screen.getByText('#2 Optional')).toBeInTheDocument();
    expect(screen.getByText('Assessment Verified')).toBeInTheDocument();
    expect(screen.getByText('Containerized REST Service')).toBeInTheDocument();

    // Assessment-verified skill cannot be deleted via UI button
    const removeVerifiedBtn = screen.getByRole('button', { name: /Remove Node\.js/i });
    expect(removeVerifiedBtn).toBeDisabled();

    // Self-report Docker skill
    fireEvent.change(screen.getByLabelText(/Select skill to add/i), {
      target: { value: 'skill_docker' },
    });
    fireEvent.click(
      screen
        .getByLabelText(/Select skill to add/i)
        .closest('form')
        .querySelector('button[type="submit"]')
    );

    await waitFor(() => {
      expect(skillsApi.upsertMySkill).toHaveBeenCalledTimes(1);
    });
    expect(skillsApi.upsertMySkill.mock.calls[0][0]).toEqual({
      skillId: 'skill_docker',
      proficiencyLevel: 3,
    });
  });
});
