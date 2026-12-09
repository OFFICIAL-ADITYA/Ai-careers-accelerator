/**
 * Authorized external job-listing adapter with honest Demo Dataset transparency.
 * Never scrapes restricted platforms; returns authorized feed hooks or demo dataset labels.
 */
export function createJobFeedClient(config, logger) {
  const provider = (config?.JOB_API_PROVIDER || 'demo').toLowerCase();
  const hasApiKey = Boolean(config?.JOB_API_KEY && String(config.JOB_API_KEY).trim());

  const isLiveConfigured = provider !== 'demo' && hasApiKey;

  return {
    getFeedMetadata() {
      if (isLiveConfigured) {
        return {
          provider,
          isDemoMode: false,
          notice: `Connected to authorized job feed provider (${provider}).`,
        };
      }
      return {
        provider: 'demo',
        isDemoMode: true,
        notice:
          'Demo Dataset Active — showing curated sample opportunities for career preparation. Configure an authorized job feed provider to sync live openings.',
      };
    },

    async fetchAuthorizedListings() {
      if (!isLiveConfigured) {
        return {
          provider: 'demo',
          isDemoData: true,
          jobs: [],
        };
      }

      logger?.info({ provider }, 'Authorized job feed adapter hook invoked');
      return {
        provider,
        isDemoData: false,
        jobs: [],
      };
    },
  };
}
