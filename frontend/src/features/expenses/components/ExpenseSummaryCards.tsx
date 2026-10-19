import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { formatVnd } from '@/utils/format';
import type { ExpenseSummary } from '../types';

const money = (value: string | number) => `${formatVnd(Number(value))} VND`;

export function ExpenseSummaryCards({ summary }: { summary?: ExpenseSummary }) {
  const cards = [
    { label: 'Approved Amount', value: money(summary?.approvedAmount ?? 0), help: 'Latest Approved Budget Plans' },
    { label: 'Actual Spending', value: money(summary?.actualSpending ?? 0), help: 'Approved invoices only' },
    {
      label: 'Pending Review',
      value: `${summary?.pendingCount ?? 0} invoices`,
      help: `${money(summary?.pendingAmount ?? 0)} · excluded from Actual Spending`,
    },
    {
      label: 'Unplanned Spending',
      value: money(summary?.unplannedSpending ?? 0),
      help: 'Already included in Actual Spending',
    },
  ];
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
      {cards.map((card) => (
        <Card key={card.label} className="gap-3 rounded-lg py-4">
          <CardHeader className="px-4">
            <CardTitle className="text-xs font-semibold uppercase tracking-[0.06em] text-text-muted">
              {card.label}
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4">
            <p className="text-financial-lg text-text-primary">{card.value}</p>
            <p className="mt-1 text-xs text-text-muted">{card.help}</p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
