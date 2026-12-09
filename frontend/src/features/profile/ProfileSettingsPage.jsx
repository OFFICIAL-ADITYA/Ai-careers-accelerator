import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, Moon, Sun, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { ErrorState } from '../../components/common/ErrorState.jsx';
import { SkeletonCard } from '../../components/common/SkeletonCard.jsx';
import { Button } from '../../components/ui/button.jsx';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../../components/ui/card.jsx';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../../components/ui/dialog.jsx';
import { Input, Textarea } from '../../components/ui/input.jsx';
import { Label } from '../../components/ui/label.jsx';
import { useTheme } from '../../hooks/useTheme.js';
import { extractApiErrorMessage } from '../auth/authApi.js';
import { clearAuth, setUser } from '../auth/authSlice.js';
import { fetchCareerRoles } from '../onboarding/onboardingApi.js';
import { deleteMyAccount, exportMyData, fetchMyProfile, updateMyProfile } from './profileApi.js';

function CareerProfileForm({ initialData, roles }) {
  const dispatch = useDispatch();
  const queryClient = useQueryClient();

  const [fullName, setFullName] = useState(initialData.user?.fullName || '');
  const [careerProfileType, setCareerProfileType] = useState(
    initialData.profile?.careerProfileType || 'student'
  );
  const [primaryTargetRoleId, setPrimaryTargetRoleId] = useState(
    initialData.profile?.primaryTargetRoleId || ''
  );
  const [experienceLevel] = useState(initialData.profile?.experienceLevel || 'fresher');
  const [weeklyLearningHours, setWeeklyLearningHours] = useState(
    initialData.profile?.weeklyLearningHours ?? 10
  );
  const [bio, setBio] = useState(initialData.profile?.bio || '');
  const [aiPersonalizationConsent, setAiPersonalizationConsent] = useState(
    initialData.profile?.aiPersonalizationConsent ?? true
  );
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const handleSave = async (e) => {
    e.preventDefault();
    setStatusMsg('');
    setErrorMsg('');
    setSaving(true);

    try {
      const updated = await updateMyProfile({
        fullName,
        careerProfileType,
        ...(primaryTargetRoleId ? { primaryTargetRoleId } : {}),
        experienceLevel,
        weeklyLearningHours: Number(weeklyLearningHours),
        bio,
        aiPersonalizationConsent,
      });

      if (updated?.user) {
        dispatch(
          setUser({
            ...updated.user,
            careerProfileType: updated.profile?.careerProfileType,
            onboardingCompleted: updated.profile?.onboardingCompleted ?? true,
          })
        );
      }
      queryClient.setQueryData(['user-me'], updated);
      setStatusMsg('Profile settings saved.');
    } catch (error) {
      setErrorMsg(extractApiErrorMessage(error, 'Failed to save profile settings.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-4">
      {statusMsg ? (
        <p
          role="status"
          className="rounded-[8px] border border-[var(--success-text)]/30 bg-[var(--success-bg)]/50 px-3 py-2 text-sm text-[var(--success-text)]"
        >
          {statusMsg}
        </p>
      ) : null}
      {errorMsg ? (
        <p
          role="alert"
          className="rounded-[8px] border border-[var(--danger-text)]/30 bg-[var(--danger-bg)]/50 px-3 py-2 text-sm text-[var(--danger-text)]"
        >
          {errorMsg}
        </p>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="settings-fullName">Full name</Label>
          <Input
            id="settings-fullName"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            required
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="settings-profileType">Career stage</Label>
          <select
            id="settings-profileType"
            value={careerProfileType}
            onChange={(e) => setCareerProfileType(e.target.value)}
            className="flex h-9 w-full rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-sm"
          >
            <option value="student">Student</option>
            <option value="job_seeker">Job Seeker</option>
            <option value="professional">Professional</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="settings-targetRole">Primary target role</Label>
          <select
            id="settings-targetRole"
            value={primaryTargetRoleId}
            onChange={(e) => setPrimaryTargetRoleId(e.target.value)}
            className="flex h-9 w-full rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-sm"
          >
            <option value="">Select a role</option>
            {roles.map((r) => (
              <option key={r._id} value={r._id}>
                {r.title}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="settings-hours">Weekly study hours</Label>
          <Input
            id="settings-hours"
            type="number"
            min={1}
            max={80}
            value={weeklyLearningHours}
            onChange={(e) => setWeeklyLearningHours(e.target.value)}
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="settings-bio">Career summary / bio</Label>
        <Textarea
          id="settings-bio"
          maxLength={500}
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          placeholder="Briefly describe your background and career focus..."
        />
      </div>

      <label className="flex items-start gap-2.5 text-sm cursor-pointer">
        <input
          type="checkbox"
          checked={aiPersonalizationConsent}
          onChange={(e) => setAiPersonalizationConsent(e.target.checked)}
          className="mt-1"
        />
        <span>
          Enable AI personalization using non-PII skill gaps, ATS diagnostics, and quiz performance.
        </span>
      </label>

      <Button type="submit" isLoading={saving}>
        Save changes
      </Button>
    </form>
  );
}

export function ProfileSettingsPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { isDark, toggleTheme } = useTheme();

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['user-me'],
    queryFn: fetchMyProfile,
  });

  const { data: roles = [] } = useQuery({
    queryKey: ['career-roles'],
    queryFn: fetchCareerRoles,
  });

  const [exportError, setExportError] = useState('');
  const [exporting, setExporting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deleteError, setDeleteError] = useState('');
  const [deleting, setDeleting] = useState(false);

  const handleExport = async () => {
    setExporting(true);
    setExportError('');
    try {
      const payload = await exportMyData();
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'careerpilot-data-export.json';
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (error) {
      setExportError(extractApiErrorMessage(error, 'Failed to export personal data.'));
    } finally {
      setExporting(false);
    }
  };

  const handleDeleteAccount = async (e) => {
    e.preventDefault();
    setDeleteError('');
    if (deleteConfirmText !== 'DELETE') {
      setDeleteError('Please type DELETE exactly to confirm.');
      return;
    }

    setDeleting(true);
    try {
      await deleteMyAccount({ password: deletePassword, confirmation: 'DELETE' });
      queryClient.clear();
      dispatch(clearAuth());
      navigate('/', { replace: true });
    } catch (error) {
      setDeleteError(extractApiErrorMessage(error, 'Unable to delete account.'));
    } finally {
      setDeleting(false);
    }
  };

  if (isLoading) {
    return <SkeletonCard lines={5} />;
  }

  if (isError || !data) {
    return (
      <ErrorState
        title="Unable to load profile settings"
        message="Could not fetch your account profile right now."
        onRetry={refetch}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Profile & Settings</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Manage your career profile, appearance, AI privacy consent, and account data.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Career Profile</CardTitle>
          <CardDescription>
            Update your target role and study budget to keep roadmaps and job matches accurate.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <CareerProfileForm key={data.user?.id || 'me'} initialData={data} roles={roles} />
        </CardContent>
      </Card>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Appearance & Data Export</CardTitle>
            <CardDescription>
              Switch themes or download a JSON copy of your profile and career history.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {exportError ? (
              <p role="alert" className="text-xs text-[var(--danger-text)]">
                {exportError}
              </p>
            ) : null}
            <div className="flex flex-wrap gap-3">
              <Button variant="secondary" onClick={toggleTheme}>
                {isDark ? (
                  <>
                    <Sun className="h-4 w-4" aria-hidden="true" />
                    Switch to Light Theme
                  </>
                ) : (
                  <>
                    <Moon className="h-4 w-4" aria-hidden="true" />
                    Switch to Dark Theme
                  </>
                )}
              </Button>

              <Button variant="outline" onClick={handleExport} isLoading={exporting}>
                <Download className="h-4 w-4" aria-hidden="true" />
                Export My Data (JSON)
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card className="border-[var(--danger-text)]/40">
          <CardHeader>
            <CardTitle className="text-base text-[var(--danger-text)]">Danger Zone</CardTitle>
            <CardDescription>
              Permanently delete your account, stored resumes, and personal records.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="destructive" onClick={() => setDeleteOpen(true)}>
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              Delete Account
            </Button>
          </CardContent>
        </Card>
      </div>

      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm permanent account deletion</DialogTitle>
            <DialogDescription>
              This action permanently deletes your profile, uploaded resumes, skill gaps, interview
              history, and applications. It cannot be undone.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleDeleteAccount} className="mt-4 space-y-3">
            {deleteError ? (
              <p role="alert" className="text-xs text-[var(--danger-text)]">
                {deleteError}
              </p>
            ) : null}

            <div className="space-y-1.5">
              <Label htmlFor="delete-password">Current password</Label>
              <Input
                id="delete-password"
                type="password"
                value={deletePassword}
                onChange={(e) => setDeletePassword(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="delete-confirm">Type DELETE to confirm</Label>
              <Input
                id="delete-confirm"
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                placeholder="DELETE"
                required
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDeleteOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="destructive" isLoading={deleting}>
                Permanently Delete
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default ProfileSettingsPage;
