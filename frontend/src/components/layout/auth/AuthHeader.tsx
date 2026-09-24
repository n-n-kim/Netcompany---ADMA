/* ── Auth Header — chỉ hiển thị logo Netcompany căn giữa ── */
export function AuthHeader() {
  return (
    <header className="h-14 min-h-14 bg-white border-b border-border-default flex items-center justify-center shrink-0">
      <div className="flex items-center gap-2.5">
        <div className="size-8 rounded-md bg-pine-800 flex items-center justify-center text-white text-sm font-bold shrink-0">
          N
        </div>
        <span className="text-text-primary text-base font-bold tracking-[-0.01em]">
          Netcompany
        </span>
      </div>
    </header>
  );
}

