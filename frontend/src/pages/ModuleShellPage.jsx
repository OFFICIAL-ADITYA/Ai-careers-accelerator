import { Badge } from '../components/ui/badge.jsx';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../components/ui/card.jsx';

export function ModuleShellPage({ title, phase, description }) {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
          {title}
        </h1>
        <Badge variant="info">{phase}</Badge>
      </div>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Module Status</CardTitle>
          <CardDescription>{description}</CardDescription>
        </CardHeader>
        <CardContent className="text-sm text-[var(--text-secondary)]">
          Route guard and layout shell active. Feature implementation is scheduled in {phase}.
        </CardContent>
      </Card>
    </div>
  );
}

export default ModuleShellPage;
