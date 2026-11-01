import { Button } from '@/components/ui/button';
import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router';
import { chairmanPlanId, primaryEventId } from '../mock-data';

export function EventReviewHeader({ section }: { section: string }) {
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 text-xs text-text-muted">
        <Link className="hover:text-pine-700" to="/approval-queue">
          Budget Review
        </Link>
        <span>›</span>
        <Link className="hover:text-pine-700" to={`/approval-queue/${chairmanPlanId}`}>
          Approval Queue
        </Link>
        <span>›</span>
        <span className="font-mono font-semibold text-text-secondary">{chairmanPlanId}</span>
        <span>›</span>
        <span className="font-mono font-semibold text-text-secondary">{primaryEventId}</span>
        <span>›</span>
        <span className="font-semibold text-text-primary">{section}</span>
      </div>
      <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-text-primary">
            Annual Badminton Tournament 2027
          </h1>
          <p className="mt-1 text-sm text-text-muted">
            Chairman review workspace · Neon Nights Badminton Club
          </p>
        </div>
        <Button variant="outline" render={<Link to={`/approval-queue/${chairmanPlanId}`} />}>
          <ArrowLeft /> Back to plan review
        </Button>
      </div>
    </div>
  );
}
