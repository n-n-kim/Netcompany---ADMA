import { useCallback } from 'react';
import { useSearchParams } from 'react-router';

export const TARGETED_FISCAL_YEAR_PARAM = 'targetFiscalYear';

/**
 * Targeted year stored in URL (?targetFiscalYear=2025) to preserve selection on reload.
 * null = not selected -> defaults to latest year.
 */
export function useTargetedFiscalYear() {
  const [searchParams, setSearchParams] = useSearchParams();

  const raw = Number(searchParams.get(TARGETED_FISCAL_YEAR_PARAM));
  const targetedFiscalYear = Number.isInteger(raw) && raw > 0 ? raw : null;

  const setTargetedFiscalYear = useCallback(
    (year: number) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.set(TARGETED_FISCAL_YEAR_PARAM, String(year));
          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  return { targetedFiscalYear, setTargetedFiscalYear };
}
