import {
  BarChart3,
  Bot,
  Briefcase,
  Compass,
  FileSearch,
  Gauge,
  Kanban,
  LayoutDashboard,
  ListChecks,
  MessageSquareCode,
  Settings,
  ShieldCheck,
  Target,
} from 'lucide-react';

export const SIDEBAR_SECTIONS = [
  {
    id: 'overview',
    label: 'Overview',
    items: [
      { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/readiness', label: 'Career Readiness', icon: Gauge },
    ],
  },
  {
    id: 'analyze',
    label: 'Analyze & Match',
    items: [
      { to: '/resumes', label: 'Resumes & ATS', icon: FileSearch },
      { to: '/skills', label: 'Skill Gaps', icon: Target },
      { to: '/jobs', label: 'Job Matches', icon: Briefcase },
    ],
  },
  {
    id: 'prepare',
    label: 'Prepare',
    items: [
      { to: '/interviews', label: 'Mock Interviews', icon: MessageSquareCode },
      { to: '/assessments', label: 'Assessments', icon: ListChecks },
      { to: '/roadmap', label: 'Learning Roadmap', icon: Compass },
      { to: '/assistant', label: 'AI Assistant', icon: Bot },
    ],
  },
  {
    id: 'track',
    label: 'Track & Account',
    items: [
      { to: '/applications', label: 'Application Tracker', icon: Kanban },
      { to: '/settings', label: 'Profile & Settings', icon: Settings },
    ],
  },
];

export const ADMIN_SECTION = {
  id: 'admin',
  label: 'Administration',
  items: [
    { to: '/admin', label: 'Admin Console', icon: ShieldCheck },
    { to: '/admin/analytics', label: 'AI & Platform Metrics', icon: BarChart3 },
  ],
};
