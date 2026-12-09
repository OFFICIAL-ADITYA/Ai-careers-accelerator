import { Card, CardContent, CardHeader } from '../ui/card.jsx';
import { Skeleton } from '../ui/skeleton.jsx';

export function SkeletonCard({ lines = 3, showHeader = true, className }) {
  return (
    <Card className={className} role="status" aria-label="Loading content">
      {showHeader ? (
        <CardHeader>
          <Skeleton className="h-5 w-2/5" />
          <Skeleton className="h-3.5 w-3/5" />
        </CardHeader>
      ) : null}
      <CardContent className={showHeader ? 'space-y-2.5' : 'space-y-2.5 pt-5'}>
        {Array.from({ length: lines }).map((_, idx) => (
          <Skeleton key={idx} className={idx === lines - 1 ? 'h-3.5 w-4/5' : 'h-3.5 w-full'} />
        ))}
      </CardContent>
    </Card>
  );
}
