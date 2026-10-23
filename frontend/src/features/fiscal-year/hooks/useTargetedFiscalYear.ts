import { useCallback } from 'react';
import { useSearchParams } from 'react-router';

export const FISCAL_YEAR_ID_PARAM = 'fiscalYearId';

/**
 * The fiscal year the user picked, kept in the URL (?fiscalYearId=<uuid>) so it survives a reload
 * and can be shared. null = nothing picked yet -> each screen falls back to its own default.
 */
export function useTargetedFiscalYear() {
  const [searchParams, setSearchParams] = useSearchParams();

  const fiscalYearId = searchParams.get(FISCAL_YEAR_ID_PARAM) || null;

  const setFiscalYearId = useCallback(
    (id: string) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.set(FISCAL_YEAR_ID_PARAM, id);
          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  return { fiscalYearId, setFiscalYearId };
}
