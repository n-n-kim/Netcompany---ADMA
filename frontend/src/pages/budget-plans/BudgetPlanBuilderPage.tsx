import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  CheckCircle2,
  ClipboardList,
  FileText,
  Package,
  Save,
  Send,
} from 'lucide-react';
import { toast } from 'sonner';
import { http } from '@/lib/axios';
import { useAuthStore } from '@/stores/useAuthStore';
import { useGetFiscalYearList } from '@/features/fiscal-year/hooks/useFiscalYear';
import {
  useBudgetPlan,
  useCreateBudgetPlan,
  useSubmitBudgetPlan,
  useUpdateBudgetPlan,
} from '@/features/budget-plan';
import type {
  BudgetPlanCreateInput,
  BudgetPlanGroupInput,
  BudgetPlanGroupType,
  BudgetPlanType,
} from '@/features/budget-plan';
import {
  BudgetPlanSectionEditor,
  type BudgetPlanBuilderGroup,
  type BudgetPlanBuilderItem,
} from '@/features/budget-plan/components/BudgetPlanSectionEditor';
import { extractApiError, formatDate, formatVnd } from '@/features/budget-plan/utils';

interface ClubOption {
  id: string;
  name: string;
  status: string;
}

type BuilderSection = 'BASIC' | 'EVENTS' | 'PURCHASES' | 'REVIEW';

interface ValidationResult {
  message: string;
  section: BuilderSection;
}

const SECTIONS: Array<{
  id: BuilderSection;
  label: string;
  shortLabel: string;
  icon: typeof FileText;
}> = [
  { id: 'BASIC', label: 'Basic information', shortLabel: 'Basic info', icon: FileText },
  { id: 'EVENTS', label: 'Events', shortLabel: 'Events', icon: CalendarDays },
  {
    id: 'PURCHASES',
    label: 'Annual purchases',
    shortLabel: 'Purchases',
    icon: Package,
  },
  { id: 'REVIEW', label: 'Review & submit', shortLabel: 'Review', icon: ClipboardList },
];

const fieldClass =
  'h-10 w-full rounded-md border border-border-default bg-white px-3 text-sm outline-none transition focus:border-pine-700 focus:ring-2 focus:ring-pine-700/10 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-text-muted';

export default function BudgetPlanBuilderPage() {
  const { id } = useParams();
  const isEditing = Boolean(id);
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const initialized = useRef(false);
  const pageTopRef = useRef<HTMLDivElement>(null);
  const { data: existing, isLoading: isLoadingPlan } = useBudgetPlan(id);
  const { data: fiscalData } = useGetFiscalYearList({ limit: 20 });
  const fiscalYears = fiscalData?.fiscalYearList ?? [];
  const { data: clubs = [] } = useQuery({
    queryKey: ['clubs', 'budget-plan-builder'],
    queryFn: async () => {
      const { data } = await http.get<{ data: { clubList: ClubOption[] } }>('/clubs', {
        params: { limit: 100, status: 'ACTIVE' },
      });
      return data.data.clubList;
    },
  });

  const createMutation = useCreateBudgetPlan();
  const updateMutation = useUpdateBudgetPlan(id ?? '');
  const submitMutation = useSubmitBudgetPlan();

  const [activeSection, setActiveSection] = useState<BuilderSection>('BASIC');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [planType, setPlanType] = useState<BudgetPlanType>('ANNUAL');
  const [fiscalYearId, setFiscalYearId] = useState('');
  const [clubId, setClubId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [groups, setGroups] = useState<BudgetPlanBuilderGroup[]>([]);
  const [expandedGroupIds, setExpandedGroupIds] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isEditing || fiscalYearId || fiscalYears.length === 0) return;
    const now = new Date();
    const openYear = fiscalYears.find(
      (year) =>
        year.status === 'PUBLISHED' &&
        new Date(year.submissionOpenDate) <= now &&
        new Date(year.submissionDeadlineDate) >= now,
    );
    if (openYear) setFiscalYearId(openYear.id);
  }, [fiscalYears, fiscalYearId, isEditing]);

  useEffect(() => {
    if (!existing || initialized.current) return;
    initialized.current = true;
    setTitle(existing.title);
    setDescription(existing.description ?? '');
    setPlanType(existing.planType);
    setFiscalYearId(existing.fiscalYearId);
    setClubId(existing.clubId);
    setStartDate(existing.startDate?.slice(0, 10) ?? '');
    setEndDate(existing.endDate?.slice(0, 10) ?? '');

    const hydratedGroups = existing.groups.map((group) => ({
      clientId: group.id,
      name: group.name,
      type: group.type,
      scheduleType: group.scheduleType ?? undefined,
      startDate: group.startDate?.slice(0, 10) ?? undefined,
      endDate: group.endDate?.slice(0, 10) ?? undefined,
      participants: group.participants ?? undefined,
      description: group.description ?? undefined,
      items: group.items.map((item) => ({
        clientId: item.id,
        name: item.name,
        category: item.category,
        unit: item.unit,
        unitPrice: Number(item.unitPrice),
        quantity: Number(item.quantity),
        occurrences: item.occurrences,
        participants: item.participants ?? undefined,
        activeMonths: item.activeMonths,
        notes: item.notes ?? undefined,
      })),
    }));
    setGroups(hydratedGroups);
    setExpandedGroupIds(new Set(hydratedGroups.map((group) => group.clientId)));
  }, [existing]);

  useEffect(() => {
    if (isEditing || title || !fiscalYearId) return;
    const fiscal = fiscalYears.find((year) => year.id === fiscalYearId);
    const club = clubs.find((option) => option.id === (user?.clubId ?? clubId));
    if (fiscal) setTitle(`${club?.name ?? 'Club'} Annual Budget ${fiscal.year}`);
  }, [clubId, clubs, fiscalYearId, fiscalYears, isEditing, title, user?.clubId]);

  const selectedFiscal = fiscalYears.find((year) => year.id === fiscalYearId);
  const selectedClub = clubs.find(
    (club) =>
      club.id ===
      (isEditing ? existing?.clubId : user?.roleName === 'CHAIRMAN' ? clubId : user?.clubId),
  );
  const eventGroups = groups.filter((group) => group.type === 'EVENT');
  const purchaseGroups = groups.filter((group) => group.type === 'CLUB_USAGE');
  const total = useMemo(
    () =>
      groups.reduce(
        (planSum, group) =>
          planSum +
          group.items.reduce(
            (sum, item) => sum + item.unitPrice * item.quantity * item.occurrences,
            0,
          ),
        0,
      ),
    [groups],
  );
  const itemCount = groups.reduce((sum, group) => sum + group.items.length, 0);
  const isBusy = createMutation.isPending || updateMutation.isPending || submitMutation.isPending;
  const isEditable = !existing || ['DRAFT', 'CHANGES_REQUESTED'].includes(existing.status);
  const activeIndex = SECTIONS.findIndex((section) => section.id === activeSection);

  function changeSection(section: BuilderSection) {
    setActiveSection(section);
    setError(null);
    requestAnimationFrame(() => pageTopRef.current?.scrollIntoView({ behavior: 'smooth' }));
  }

  function addGroup(type: BudgetPlanGroupType) {
    const isEvent = type === 'EVENT';
    const clientId = crypto.randomUUID();
    const typeCount = groups.filter((group) => group.type === type).length + 1;

    setGroups((current) => [
      ...current,
      {
        clientId,
        name: isEvent ? `New event ${typeCount}` : `Annual purchase section ${typeCount}`,
        type,
        scheduleType: isEvent ? 'ONE_TIME' : undefined,
        startDate: isEvent ? startDate || selectedFiscal?.startedDate?.slice(0, 10) : undefined,
        endDate: isEvent ? endDate || selectedFiscal?.endedDate?.slice(0, 10) : undefined,
        participants: isEvent ? 40 : undefined,
        description: isEvent
          ? 'Describe the purpose and expected outcome of this event.'
          : 'Shared equipment, services or operating costs for the club.',
        items: [],
      },
    ]);
    setExpandedGroupIds((current) => new Set([...current, clientId]));
  }

  function updateGroup(clientId: string, patch: Partial<BudgetPlanBuilderGroup>) {
    setGroups((current) =>
      current.map((group) => (group.clientId === clientId ? { ...group, ...patch } : group)),
    );
  }

  function removeGroup(clientId: string) {
    setGroups((current) => current.filter((group) => group.clientId !== clientId));
    setExpandedGroupIds((current) => {
      const next = new Set(current);
      next.delete(clientId);
      return next;
    });
  }

  function addItem(groupId: string) {
    setGroups((current) =>
      current.map((group) => {
        if (group.clientId !== groupId) return group;
        const event = group.type === 'EVENT';
        const newItem: BudgetPlanBuilderItem = {
          clientId: crypto.randomUUID(),
          name: event ? 'New event cost' : 'New annual purchase',
          category: event ? 'Venue & logistics' : 'Equipment',
          unit: event ? 'Package' : 'Item',
          unitPrice: event ? 1_000_000 : 500_000,
          quantity: 1,
          occurrences: 1,
          participants: event ? group.participants : undefined,
          activeMonths: event && group.scheduleType === 'MONTHLY' ? [1] : [],
          notes: '',
        };
        return { ...group, items: [...group.items, newItem] };
      }),
    );
  }

  function updateItem(groupId: string, itemId: string, patch: Partial<BudgetPlanBuilderItem>) {
    setGroups((current) =>
      current.map((group) =>
        group.clientId === groupId
          ? {
              ...group,
              items: group.items.map((item) =>
                item.clientId === itemId ? { ...item, ...patch } : item,
              ),
            }
          : group,
      ),
    );
  }

  function removeItem(groupId: string, itemId: string) {
    setGroups((current) =>
      current.map((group) =>
        group.clientId === groupId
          ? {
              ...group,
              items: group.items.filter((item) => item.clientId !== itemId),
            }
          : group,
      ),
    );
  }

  function toggleGroup(groupId: string) {
    setExpandedGroupIds((current) => {
      const next = new Set(current);
      if (next.has(groupId)) next.delete(groupId);
      else next.add(groupId);
      return next;
    });
  }

  function setGroupsExpanded(type: BudgetPlanGroupType, expanded: boolean) {
    const ids = groups.filter((group) => group.type === type).map((group) => group.clientId);
    setExpandedGroupIds((current) => {
      const next = new Set(current);
      for (const groupId of ids) {
        if (expanded) next.add(groupId);
        else next.delete(groupId);
      }
      return next;
    });
  }

  function buildGroups(): BudgetPlanGroupInput[] {
    return groups.map(({ clientId: _groupId, items, ...group }) => ({
      ...group,
      items: items.map(({ clientId: _itemId, ...item }) => item),
    }));
  }

  function validate(): ValidationResult | null {
    if (!title.trim()) {
      return { message: 'Plan title is required.', section: 'BASIC' };
    }
    if (!fiscalYearId) {
      return { message: 'Select a fiscal year.', section: 'BASIC' };
    }
    if (user?.roleName === 'CHAIRMAN' && !clubId) {
      return { message: 'Chairman must select a club.', section: 'BASIC' };
    }
    if (planType === 'AD_HOC' && (!startDate || !endDate)) {
      return {
        message: 'Ad-hoc plans require a start and end date.',
        section: 'BASIC',
      };
    }
    if (startDate && endDate && endDate < startDate) {
      return { message: 'End date must be on or after start date.', section: 'BASIC' };
    }

    for (const group of groups) {
      const section: BuilderSection = group.type === 'EVENT' ? 'EVENTS' : 'PURCHASES';
      if (!group.name.trim()) {
        return { message: 'Every section needs a name.', section };
      }
      if (group.startDate && group.endDate && group.endDate < group.startDate) {
        return {
          message: `The date range for “${group.name}” is invalid.`,
          section,
        };
      }
      for (const item of group.items) {
        if (!item.name.trim() || !item.category.trim() || !item.unit.trim()) {
          return {
            message: `Complete the name, category and unit for every item in “${group.name}”.`,
            section,
          };
        }
        if (item.unitPrice <= 0 || item.quantity <= 0 || item.occurrences <= 0) {
          return {
            message: `All amounts, quantities and occurrences in “${group.name}” must be positive.`,
            section,
          };
        }
      }
    }
    return null;
  }

  async function save(submitAfterSave: boolean) {
    const validationError = validate();
    if (validationError) {
      changeSection(validationError.section);
      setError(validationError.message);
      return;
    }
    if (submitAfterSave && groups.length === 0) {
      setError('Add at least one event or annual purchase section before submission.');
      setActiveSection('REVIEW');
      return;
    }
    if (submitAfterSave && itemCount === 0) {
      setError('Add at least one valid budget item before submission.');
      setActiveSection('REVIEW');
      return;
    }

    setError(null);
    try {
      const base = {
        title: title.trim(),
        description: description.trim() || undefined,
        planType,
        startDate: planType === 'AD_HOC' ? startDate : undefined,
        endDate: planType === 'AD_HOC' ? endDate : undefined,
        groups: buildGroups(),
      } satisfies Omit<BudgetPlanCreateInput, 'fiscalYearId'>;

      const response = isEditing
        ? await updateMutation.mutateAsync({ ...base, version: existing!.version })
        : await createMutation.mutateAsync({
            ...base,
            fiscalYearId,
            clubId: user?.roleName === 'CHAIRMAN' ? clubId : undefined,
          });
      const saved = response.data.budgetPlan;

      if (submitAfterSave) {
        await submitMutation.mutateAsync(saved.id);
        toast.success('Budget plan submitted for Chairman review');
      } else {
        toast.success('Draft saved successfully');
      }
      navigate(`/planning/${saved.id}`);
    } catch (saveError) {
      setError(extractApiError(saveError));
    }
  }

  if (isEditing && isLoadingPlan) {
    return <div className="p-10 text-center text-text-muted">Loading budget plan…</div>;
  }

  const basicComplete = Boolean(
    title.trim() && fiscalYearId && (user?.roleName !== 'CHAIRMAN' || clubId),
  );

  return (
    <div ref={pageTopRef} className="mx-auto max-w-[1440px] space-y-4 pb-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <button
            type="button"
            onClick={() => navigate('/planning')}
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-pine-700 hover:text-pine-900"
          >
            <ArrowLeft size={14} /> Planning overview
          </button>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-headline-lg">
              {isEditing ? 'Edit budget plan' : 'Create budget plan'}
            </h1>
            <span className="rounded-md border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-bold tracking-[0.06em] text-amber-700 uppercase">
              {existing?.status?.replace(/_/g, ' ') ?? 'Draft'}
            </span>
          </div>
          <p className="mt-1 text-sm text-text-muted">
            {isEditing
              ? 'Update the plan section by section, then resubmit it for review.'
              : 'Build the club budget in sections before sending it to the Chairman.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void save(false)}
            disabled={isBusy || !isEditable}
            className="inline-flex h-10 items-center gap-2 rounded-md border border-border-default bg-white px-4 text-sm font-semibold hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Save size={16} /> {isBusy ? 'Saving…' : 'Save draft'}
          </button>
          <button
            type="button"
            onClick={() => changeSection('REVIEW')}
            disabled={!isEditable}
            className="inline-flex h-10 items-center gap-2 rounded-md bg-pine-800 px-4 text-sm font-semibold text-white hover:bg-pine-700 disabled:opacity-50"
          >
            <ClipboardList size={16} /> Review plan
          </button>
        </div>
      </div>

      {existing?.status === 'CHANGES_REQUESTED' && existing.reviewComment && (
        <div className="rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <strong>Chairman requested changes:</strong> {existing.reviewComment}
        </div>
      )}

      <SectionNavigation
        activeSection={activeSection}
        basicComplete={basicComplete}
        eventCount={eventGroups.length}
        purchaseCount={purchaseGroups.length}
        itemCount={itemCount}
        onChange={changeSection}
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryTile
          label="Club"
          value={selectedClub?.name ?? existing?.clubName ?? 'Not selected'}
          helper={user?.roleName === 'CHAIRMAN' ? 'Chairman scope' : 'Assigned club'}
        />
        <SummaryTile
          label="Fiscal year"
          value={selectedFiscal ? `FY ${selectedFiscal.year}` : 'Not selected'}
          helper={
            selectedFiscal
              ? `Deadline ${formatDate(selectedFiscal.submissionDeadlineDate)}`
              : 'Choose an open fiscal year'
          }
        />
        <SummaryTile
          label="Plan structure"
          value={`${groups.length} sections · ${itemCount} items`}
          helper={`${eventGroups.length} events · ${purchaseGroups.length} purchase groups`}
        />
        <SummaryTile
          label="Planned total"
          value={formatVnd(total)}
          helper="Calculated automatically"
          financial
        />
      </div>

      {error && (
        <div className="rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          {error}
        </div>
      )}

      {activeSection === 'BASIC' && (
        <BasicInformationSection
          title={title}
          description={description}
          planType={planType}
          fiscalYearId={fiscalYearId}
          clubId={clubId}
          startDate={startDate}
          endDate={endDate}
          clubs={clubs}
          fiscalYears={fiscalYears}
          assignedClubName={existing?.clubName ?? selectedClub?.name ?? 'Assigned club'}
          isChairman={user?.roleName === 'CHAIRMAN'}
          isEditing={isEditing}
          isEditable={isEditable}
          onTitleChange={setTitle}
          onDescriptionChange={setDescription}
          onPlanTypeChange={setPlanType}
          onFiscalYearChange={setFiscalYearId}
          onClubChange={setClubId}
          onStartDateChange={setStartDate}
          onEndDateChange={setEndDate}
        />
      )}

      {activeSection === 'EVENTS' && (
        <BudgetPlanSectionEditor
          type="EVENT"
          groups={eventGroups}
          expandedGroupIds={expandedGroupIds}
          isEditable={isEditable}
          onAddGroup={() => addGroup('EVENT')}
          onToggleGroup={toggleGroup}
          onExpandAll={() => setGroupsExpanded('EVENT', true)}
          onCollapseAll={() => setGroupsExpanded('EVENT', false)}
          onUpdateGroup={updateGroup}
          onRemoveGroup={removeGroup}
          onAddItem={addItem}
          onUpdateItem={updateItem}
          onRemoveItem={removeItem}
        />
      )}

      {activeSection === 'PURCHASES' && (
        <BudgetPlanSectionEditor
          type="CLUB_USAGE"
          groups={purchaseGroups}
          expandedGroupIds={expandedGroupIds}
          isEditable={isEditable}
          onAddGroup={() => addGroup('CLUB_USAGE')}
          onToggleGroup={toggleGroup}
          onExpandAll={() => setGroupsExpanded('CLUB_USAGE', true)}
          onCollapseAll={() => setGroupsExpanded('CLUB_USAGE', false)}
          onUpdateGroup={updateGroup}
          onRemoveGroup={removeGroup}
          onAddItem={addItem}
          onUpdateItem={updateItem}
          onRemoveItem={removeItem}
        />
      )}

      {activeSection === 'REVIEW' && (
        <ReviewSection
          title={title}
          clubName={selectedClub?.name ?? existing?.clubName ?? 'Not selected'}
          fiscalYear={selectedFiscal?.year}
          planType={planType}
          description={description}
          groups={groups}
          total={total}
          itemCount={itemCount}
        />
      )}

      <div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-between gap-3 rounded-md border border-border-default bg-white/95 px-4 py-3 shadow-[0_-4px_18px_rgba(16,54,51,0.08)] backdrop-blur">
        <button
          type="button"
          onClick={() => changeSection(SECTIONS[Math.max(0, activeIndex - 1)].id)}
          disabled={activeIndex === 0}
          className="inline-flex h-9 items-center gap-2 rounded-md border border-border-default bg-white px-3 text-xs font-semibold hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ArrowLeft size={14} /> Previous section
        </button>

        <div className="hidden text-center sm:block">
          <p className="text-[10px] font-bold tracking-[0.07em] text-text-muted uppercase">
            Section {activeIndex + 1} of {SECTIONS.length}
          </p>
          <p className="text-xs font-semibold">{SECTIONS[activeIndex].label}</p>
        </div>

        {activeSection === 'REVIEW' ? (
          <button
            type="button"
            onClick={() => void save(true)}
            disabled={isBusy || !isEditable}
            className="inline-flex h-9 items-center gap-2 rounded-md bg-pine-800 px-4 text-xs font-semibold text-white hover:bg-pine-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Send size={15} /> {isBusy ? 'Submitting…' : 'Submit plan for approval'}
          </button>
        ) : (
          <button
            type="button"
            onClick={() =>
              changeSection(SECTIONS[Math.min(SECTIONS.length - 1, activeIndex + 1)].id)
            }
            className="inline-flex h-9 items-center gap-2 rounded-md bg-pine-800 px-4 text-xs font-semibold text-white hover:bg-pine-700"
          >
            Next: {SECTIONS[activeIndex + 1]?.shortLabel} <ArrowRight size={14} />
          </button>
        )}
      </div>
    </div>
  );
}

function SectionNavigation({
  activeSection,
  basicComplete,
  eventCount,
  purchaseCount,
  itemCount,
  onChange,
}: {
  activeSection: BuilderSection;
  basicComplete: boolean;
  eventCount: number;
  purchaseCount: number;
  itemCount: number;
  onChange: (section: BuilderSection) => void;
}) {
  const badges: Record<BuilderSection, string | null> = {
    BASIC: basicComplete ? 'Complete' : 'Required',
    EVENTS: eventCount > 0 ? `${eventCount} sections` : null,
    PURCHASES: purchaseCount > 0 ? `${purchaseCount} sections` : null,
    REVIEW: itemCount > 0 ? `${itemCount} items` : null,
  };

  return (
    <div className="overflow-x-auto rounded-md border border-border-default bg-white p-2 shadow-card">
      <div className="grid min-w-[760px] grid-cols-4 gap-1">
        {SECTIONS.map((section, index) => {
          const Icon = section.icon;
          const active = activeSection === section.id;
          const complete =
            (section.id === 'BASIC' && basicComplete) ||
            (section.id === 'EVENTS' && eventCount > 0) ||
            (section.id === 'PURCHASES' && purchaseCount > 0);

          return (
            <button
              key={section.id}
              type="button"
              onClick={() => onChange(section.id)}
              className={`flex min-h-12 items-center gap-3 rounded-md px-3 text-left transition ${
                active ? 'bg-pine-800 text-white' : 'hover:bg-pine-50'
              }`}
            >
              <span
                className={`flex size-7 shrink-0 items-center justify-center rounded-full border text-[11px] font-bold ${
                  active
                    ? 'border-white/30 bg-white/10 text-white'
                    : complete
                      ? 'border-pine-800 bg-pine-800 text-white'
                      : 'border-border-default bg-white text-text-muted'
                }`}
              >
                {complete && !active ? <Check size={13} /> : index + 1}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5 text-xs font-semibold">
                  <Icon size={14} /> {section.label}
                </span>
                <span
                  className={`mt-0.5 block text-[10px] ${active ? 'text-pine-100' : 'text-text-muted'}`}
                >
                  {badges[section.id] ??
                    (section.id === 'EVENTS' || section.id === 'PURCHASES'
                      ? 'Optional section'
                      : 'Final validation')}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function BasicInformationSection({
  title,
  description,
  planType,
  fiscalYearId,
  clubId,
  startDate,
  endDate,
  clubs,
  fiscalYears,
  assignedClubName,
  isChairman,
  isEditing,
  isEditable,
  onTitleChange,
  onDescriptionChange,
  onPlanTypeChange,
  onFiscalYearChange,
  onClubChange,
  onStartDateChange,
  onEndDateChange,
}: {
  title: string;
  description: string;
  planType: BudgetPlanType;
  fiscalYearId: string;
  clubId: string;
  startDate: string;
  endDate: string;
  clubs: ClubOption[];
  fiscalYears: Array<{ id: string; year: number; status: string }>;
  assignedClubName: string;
  isChairman: boolean;
  isEditing: boolean;
  isEditable: boolean;
  onTitleChange: (value: string) => void;
  onDescriptionChange: (value: string) => void;
  onPlanTypeChange: (value: BudgetPlanType) => void;
  onFiscalYearChange: (value: string) => void;
  onClubChange: (value: string) => void;
  onStartDateChange: (value: string) => void;
  onEndDateChange: (value: string) => void;
}) {
  return (
    <section className="overflow-hidden rounded-md border border-border-default bg-white shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-default bg-slate-50 px-5 py-4">
        <div className="flex items-center gap-3">
          <div className="flex size-9 items-center justify-center rounded-md bg-pine-800 text-white">
            <FileText size={18} />
          </div>
          <div>
            <h2 className="text-headline-sm">Section 1: Basic information</h2>
            <p className="text-xs text-text-muted">
              Define plan ownership, period, type and purpose before building the budget.
            </p>
          </div>
        </div>
        <span className="rounded-md border border-border-default bg-white px-2 py-1 text-[10px] font-bold tracking-[0.06em] text-text-muted uppercase">
          SEC-01-BASIC
        </span>
      </div>

      <div className="grid gap-5 p-5 md:grid-cols-2">
        <Field label="Plan title" required wide>
          <input
            className={fieldClass}
            value={title}
            onChange={(event) => onTitleChange(event.target.value)}
            disabled={!isEditable}
            placeholder="e.g. Badminton Club Annual Budget 2026"
          />
        </Field>

        <Field label="Club" required>
          {isChairman && !isEditing ? (
            <select
              className={fieldClass}
              value={clubId}
              onChange={(event) => onClubChange(event.target.value)}
              disabled={!isEditable}
            >
              <option value="">Select a club</option>
              {clubs.map((club) => (
                <option key={club.id} value={club.id}>
                  {club.name}
                </option>
              ))}
            </select>
          ) : (
            <input className={fieldClass} value={assignedClubName} readOnly />
          )}
        </Field>

        <Field label="Fiscal year" required>
          <select
            className={fieldClass}
            value={fiscalYearId}
            onChange={(event) => onFiscalYearChange(event.target.value)}
            disabled={isEditing || !isEditable}
          >
            <option value="">Select fiscal year</option>
            {fiscalYears
              .filter((year) => year.status === 'PUBLISHED')
              .map((year) => (
                <option key={year.id} value={year.id}>
                  FY {year.year}
                </option>
              ))}
          </select>
        </Field>

        <Field label="Plan type" required wide>
          <div className="grid gap-3 sm:grid-cols-2">
            {(['ANNUAL', 'AD_HOC'] as BudgetPlanType[]).map((type) => {
              const active = planType === type;
              return (
                <button
                  key={type}
                  type="button"
                  onClick={() => onPlanTypeChange(type)}
                  disabled={!isEditable}
                  className={`flex min-h-16 items-start gap-3 rounded-md border p-3 text-left transition disabled:opacity-50 ${
                    active
                      ? 'border-pine-800 bg-pine-50 ring-1 ring-pine-800/10'
                      : 'border-border-default bg-white hover:bg-slate-50'
                  }`}
                >
                  <span
                    className={`mt-0.5 flex size-5 items-center justify-center rounded-full border ${
                      active ? 'border-pine-800 bg-pine-800 text-white' : 'border-slate-300'
                    }`}
                  >
                    {active && <Check size={12} />}
                  </span>
                  <span>
                    <span className="block text-sm font-semibold">
                      {type === 'ANNUAL' ? 'Annual budget plan' : 'Ad-hoc budget plan'}
                    </span>
                    <span className="mt-0.5 block text-xs text-text-muted">
                      {type === 'ANNUAL'
                        ? 'Covers the complete published fiscal year.'
                        : 'Covers a specific date range inside the fiscal year.'}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </Field>

        {planType === 'AD_HOC' && (
          <>
            <Field label="Start date" required>
              <input
                type="date"
                className={fieldClass}
                value={startDate}
                onChange={(event) => onStartDateChange(event.target.value)}
                disabled={!isEditable}
              />
            </Field>
            <Field label="End date" required>
              <input
                type="date"
                className={fieldClass}
                value={endDate}
                onChange={(event) => onEndDateChange(event.target.value)}
                disabled={!isEditable}
              />
            </Field>
          </>
        )}

        <Field label="Description / purpose" wide>
          <textarea
            className="min-h-28 w-full rounded-md border border-border-default bg-white px-3 py-2.5 text-sm transition outline-none focus:border-pine-700 focus:ring-2 focus:ring-pine-700/10 disabled:bg-slate-50"
            value={description}
            onChange={(event) => onDescriptionChange(event.target.value)}
            disabled={!isEditable}
            placeholder="Explain the purpose, priorities and expected outcomes of this plan…"
          />
        </Field>
      </div>
    </section>
  );
}

function ReviewSection({
  title,
  clubName,
  fiscalYear,
  planType,
  description,
  groups,
  total,
  itemCount,
}: {
  title: string;
  clubName: string;
  fiscalYear?: number;
  planType: BudgetPlanType;
  description: string;
  groups: BudgetPlanBuilderGroup[];
  total: number;
  itemCount: number;
}) {
  const checks = [
    { label: 'Plan information is complete', ready: Boolean(title && fiscalYear) },
    { label: 'At least one budget section was added', ready: groups.length > 0 },
    { label: 'At least one valid line item was added', ready: itemCount > 0 },
    {
      label: 'All item amounts are positive',
      ready:
        itemCount > 0 &&
        groups.every((group) =>
          group.items.every(
            (item) => item.unitPrice > 0 && item.quantity > 0 && item.occurrences > 0,
          ),
        ),
    },
  ];
  const ready = checks.every((check) => check.ready);

  return (
    <section className="space-y-4">
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="overflow-hidden rounded-md border border-border-default bg-white shadow-card">
          <div className="border-b border-border-default bg-slate-50 px-5 py-4">
            <div className="flex items-center gap-3">
              <div className="flex size-9 items-center justify-center rounded-md bg-pine-800 text-white">
                <ClipboardList size={18} />
              </div>
              <div>
                <h2 className="text-headline-sm">Section 4: Review plan</h2>
                <p className="text-xs text-text-muted">
                  Confirm the plan structure and totals before submission.
                </p>
              </div>
            </div>
          </div>

          <div className="grid gap-4 border-b border-border-subtle p-5 md:grid-cols-2">
            <ReviewValue label="Plan title" value={title || 'Not provided'} />
            <ReviewValue label="Club" value={clubName} />
            <ReviewValue
              label="Fiscal year"
              value={fiscalYear ? `FY ${fiscalYear}` : 'Not selected'}
            />
            <ReviewValue label="Plan type" value={planType === 'ANNUAL' ? 'Annual' : 'Ad-hoc'} />
            <ReviewValue label="Purpose" value={description || 'No description provided'} wide />
          </div>

          <div>
            <div className="grid grid-cols-[minmax(0,1fr)_100px_160px] gap-3 border-b border-border-default bg-slate-50 px-5 py-2.5 text-[10px] font-bold tracking-[0.06em] text-text-muted uppercase">
              <span>Budget section</span>
              <span className="text-right">Items</span>
              <span className="text-right">Subtotal</span>
            </div>
            {groups.length === 0 ? (
              <div className="px-5 py-10 text-center text-sm text-text-muted">
                No budget sections have been added.
              </div>
            ) : (
              groups.map((group, index) => {
                const subtotal = group.items.reduce(
                  (sum, item) => sum + item.unitPrice * item.quantity * item.occurrences,
                  0,
                );
                return (
                  <div
                    key={group.clientId}
                    className="grid grid-cols-[minmax(0,1fr)_100px_160px] items-center gap-3 border-b border-border-subtle px-5 py-3 last:border-b-0"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-pine-50 text-xs font-bold text-pine-800">
                        {index + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">{group.name}</p>
                        <p className="text-[10px] font-bold tracking-[0.05em] text-text-muted uppercase">
                          {group.type === 'EVENT' ? 'Event' : 'Annual purchase'}
                        </p>
                      </div>
                    </div>
                    <span className="text-right text-sm">{group.items.length}</span>
                    <span className="text-financial-md text-right">{formatVnd(subtotal)}</span>
                  </div>
                );
              })
            )}
            <div className="flex items-center justify-end gap-6 bg-pine-50 px-5 py-4">
              <span className="text-xs font-bold tracking-[0.06em] text-pine-800 uppercase">
                Total planned budget
              </span>
              <span className="text-financial-lg text-pine-900">{formatVnd(total)}</span>
            </div>
          </div>
        </div>

        <aside className="h-fit rounded-md border border-border-default bg-white p-5 shadow-card xl:sticky xl:top-4">
          <div className="flex items-center gap-2">
            <CheckCircle2 size={18} className={ready ? 'text-emerald-600' : 'text-amber-600'} />
            <h2 className="text-headline-sm">Submission checklist</h2>
          </div>
          <div className="mt-4 space-y-2">
            {checks.map((check) => (
              <div
                key={check.label}
                className={`flex items-start gap-2 rounded-md border px-3 py-2.5 text-xs ${
                  check.ready
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : 'border-amber-200 bg-amber-50 text-amber-800'
                }`}
              >
                <span
                  className={`mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full ${
                    check.ready ? 'bg-emerald-600 text-white' : 'border border-amber-500'
                  }`}
                >
                  {check.ready && <Check size={11} />}
                </span>
                {check.label}
              </div>
            ))}
          </div>
          <div
            className={`mt-4 rounded-md border p-3 text-xs leading-5 ${
              ready
                ? 'border-pine-300 bg-pine-50 text-pine-900'
                : 'border-amber-200 bg-amber-50 text-amber-900'
            }`}
          >
            {ready
              ? 'The plan is ready. Submitting will lock editing until the Chairman requests changes.'
              : 'Return to the relevant section and complete the missing information before submitting.'}
          </div>
        </aside>
      </div>
    </section>
  );
}

function Field({
  label,
  required,
  wide,
  children,
}: {
  label: string;
  required?: boolean;
  wide?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className={`space-y-1.5 ${wide ? 'md:col-span-2' : ''}`}>
      <span className="text-[11px] font-semibold tracking-[0.04em] text-text-muted uppercase">
        {label} {required && <span className="text-red-600">*</span>}
      </span>
      {children}
    </label>
  );
}

function SummaryTile({
  label,
  value,
  helper,
  financial,
}: {
  label: string;
  value: string;
  helper: string;
  financial?: boolean;
}) {
  return (
    <div className="rounded-md border border-border-default bg-white px-4 py-3 shadow-card">
      <p className="text-[10px] font-bold tracking-[0.07em] text-text-muted uppercase">{label}</p>
      <p className={`mt-1 truncate ${financial ? 'text-financial-md' : 'text-sm font-semibold'}`}>
        {value}
      </p>
      <p className="mt-0.5 truncate text-[11px] text-text-muted">{helper}</p>
    </div>
  );
}

function ReviewValue({ label, value, wide }: { label: string; value: string; wide?: boolean }) {
  return (
    <div className={wide ? 'md:col-span-2' : ''}>
      <p className="text-[10px] font-bold tracking-[0.06em] text-text-muted uppercase">{label}</p>
      <p className="mt-1 text-sm font-medium">{value}</p>
    </div>
  );
}
