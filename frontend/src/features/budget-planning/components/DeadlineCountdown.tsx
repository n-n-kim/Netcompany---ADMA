import { useEffect, useState } from 'react';

const pad = (n: number) => String(n).padStart(2, '0');

/** Live countdown to the end (23:59:59 local) of the submission deadline day. */
export function DeadlineCountdown({ deadline }: { deadline: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const [y, m, d] = deadline.slice(0, 10).split('-').map(Number);
  const end = new Date(y, m - 1, d, 23, 59, 59).getTime();
  const left = Math.max(0, Math.floor((end - now) / 1000));
  const dateLabel = `${pad(d)}/${pad(m)}/${y}`;

  if (left === 0) {
    return (
      <div className="text-right">
        <p className="text-[11px] font-semibold tracking-wider text-text-muted uppercase">Deadline {dateLabel}</p>
        <p className="text-[18px] font-bold text-[#164844]">Submission closed</p>
      </div>
    );
  }

  const parts = [
    { v: Math.floor(left / 86400), l: 'days' },
    { v: Math.floor((left % 86400) / 3600), l: 'hrs' },
    { v: Math.floor((left % 3600) / 60), l: 'min' },
    { v: left % 60, l: 'sec' },
  ];

  return (
    <div className="flex flex-col items-end gap-1">
      <p className="text-[11px] font-semibold tracking-wider text-text-muted uppercase">Submission closes in · {dateLabel}</p>
      <div className="flex items-start gap-1.5">
        {parts.map((p, i) => (
          <div key={p.l} className="flex items-start gap-1.5">
            {i > 0 && <span className="pt-1 text-[20px] leading-none font-bold text-[#164844]/40">:</span>}
            <div className="flex min-w-[48px] flex-col items-center rounded-md border border-[#CFE3E0] bg-[#F3F8F7] px-2 py-1">
              <span className="text-[22px] leading-none font-bold text-[#164844] tabular-nums">{i === 0 ? p.v : pad(p.v)}</span>
              <span className="mt-0.5 text-[9px] font-semibold tracking-widest text-[#2F7A72] uppercase">{p.l}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
