import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Search } from 'lucide-react';
import { useRole } from '@/features/auth';
import { getApiErrorMessage } from '@/utils/api-error';
import { planningApi, type VendorInput } from '../api/planningApi';
import { usePlanningMutation, useVendorPage } from '../api/usePlanning';
import { VendorsTab } from './VendorsTab';
import { Breadcrumbs } from '@/components/common/kit';

/**
 * Vendors page (sidebar). A club sees and manages only its own vendors (plus the shared ones the board added);
 * the board sees every vendor and manages the shared ones. Event items and annual purchases pick from it.
 */
export function VendorsView() {
  const { user, isClubOwner, isReviewer, isSystemAdmin } = useRole();
  const isBoard = isReviewer || isSystemAdmin;
  const [q, setQ] = useState('');
  const [term, setTerm] = useState('');
  const [page, setPage] = useState(1);
  // search on the server a moment after typing stops; a new search starts at page 1
  useEffect(() => {
    const t = setTimeout(() => {
      setTerm(q.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [q]);
  const vendors = useVendorPage(term, page);
  const create = usePlanningMutation((body: VendorInput) => planningApi.createVendor(body));
  const update = usePlanningMutation(({ id, body }: { id: string; body: VendorInput }) => planningApi.updateVendor(id, body));
  const remove = usePlanningMutation((id: string) => planningApi.deleteVendor(id));


  const run = async (action: () => Promise<unknown>, success: string, failure: string): Promise<boolean> => {
    try {
      await action();
      toast.success(success);
      return true;
    } catch (error) {
      // 409: same name already exists, or the vendor is still used by an item
      toast.error(getApiErrorMessage(error, failure));
      return false;
    }
  };

  return (
    <div className="flex flex-col gap-4 -m-6 min-h-[calc(100vh-56px)]">
      <div className="px-6 pt-5 pb-3 bg-white border-b border-[#EDF2F7]">
        <Breadcrumbs items={[{ label: 'Vendors' }, { label: isBoard ? 'Every club' : 'Your club' }]} />
        <div className="flex items-end justify-between mt-1 gap-3">
          <h1 className="text-[22px] font-bold tracking-tight text-text-primary">
            Vendors <span className="text-[16px] font-medium text-text-muted">({vendors.data?.pagination.total ?? 0})</span>
          </h1>
          <div className="relative">
            <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-text-muted" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search name, contact, phone…"
              className="w-64 pl-8 pr-3 py-1.5 text-[12px] rounded-md border border-[#E2E8F0] bg-[#F7FAFA] focus:bg-white focus:outline-none focus:border-[#103633]"
            />
          </div>
        </div>
      </div>
      <div className="px-6 pb-6">
        {vendors.isLoading ? (
          <p className="py-10 text-center text-[13px] text-text-muted">Loading…</p>
        ) : (
          <VendorsTab
            vendors={vendors.data?.rows ?? []}
            pagination={vendors.data?.pagination}
            onPageChange={setPage}
            canAdd={isClubOwner || isReviewer}
            // Club vendor: members of that club. Shared vendor (no club): the board. Not based on who created it.
            canChange={(v) => (v.clubId ? Boolean(user?.clubId) && v.clubId === user?.clubId : isBoard)}
            onCreate={(body) => run(() => create.mutateAsync(body), 'Vendor added.', 'Could not add the vendor.')}
            onUpdate={(id, body) => run(() => update.mutateAsync({ id, body }), 'Vendor updated.', 'Could not update the vendor.')}
            onDelete={async (id) => {
              await run(() => remove.mutateAsync(id), 'Vendor deleted.', 'Could not delete the vendor.');
            }}
          />
        )}
      </div>
    </div>
  );
}
