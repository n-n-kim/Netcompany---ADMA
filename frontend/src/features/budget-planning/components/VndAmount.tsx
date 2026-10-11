import { cn } from '@/lib/utils';

interface Props {
  amount: number;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

export function VndAmount({ amount, className, size = 'md' }: Props) {
  const formatted = new Intl.NumberFormat('vi-VN').format(amount);
  return (
    <span
      className={cn(
        'font-mono font-semibold tabular-nums',
        size === 'sm' && 'text-[12px]',
        size === 'md' && 'text-[13px]',
        size === 'lg' && 'text-[16px]',
        className,
      )}
    >
      {formatted}&nbsp;₫
    </span>
  );
}
