import { Link, useSearchParams } from 'react-router';
import { MessageSquareText } from 'lucide-react';

export default function FeedbackAdjustmentPage() {
  const [searchParams] = useSearchParams();
  const fiscalYearId = searchParams.get('fiscalYearId');
  const back = fiscalYearId ? `/planning/budget?fiscalYearId=${fiscalYearId}` : '/planning/budget';

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5">
      <div>
        <p className="text-xs text-text-muted">Budget Planning › Feedback &amp; adjustment</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-text-primary">Feedback &amp; adjustment</h1>
      </div>

      <div className="flex flex-col items-center gap-3 rounded-lg border border-[#EDF2F7] bg-white px-6 py-12 text-center">
        <MessageSquareText size={28} className="text-[#718096]" />
        <p className="text-[14px] font-semibold text-text-primary">No feedback yet</p>
        <p className="max-w-md text-[12px] text-text-muted">
          Comments and change requests from the Chairman and the Financial Controller on your submitted plan will
          appear here.
        </p>
        <Link to={back} className="mt-2 text-[12px] font-semibold text-[#103633] hover:underline">
          Back to Setup Plan
        </Link>
      </div>
    </div>
  );
}
