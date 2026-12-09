import { Link } from 'react-router-dom';
import { Button } from '../components/ui/button.jsx';

export function NotFoundPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[var(--bg-canvas)] px-4 text-center text-[var(--text-primary)]">
      <p className="font-mono text-sm font-semibold text-[var(--primary)]">404</p>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight">Page not found</h1>
      <p className="mt-2 max-w-md text-sm text-[var(--text-secondary)]">
        The page you requested does not exist or has been moved.
      </p>
      <div className="mt-6 flex items-center gap-3">
        <Button asChild variant="outline">
          <Link to="/">Home</Link>
        </Button>
        <Button asChild>
          <Link to="/dashboard">Dashboard</Link>
        </Button>
      </div>
    </main>
  );
}

export default NotFoundPage;
