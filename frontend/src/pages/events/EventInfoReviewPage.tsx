import { Button } from '@/components/ui/button';
import {
  EventComments,
  EventReviewHeader,
  EventReviewStepper,
  RequestChangeDialog,
  chairmanPlanId,
  eventInfoSections,
  primaryEventId,
} from '@/features/events';
import { Check, ChevronDown, MessageSquareWarning, Users } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router';

const contributors = [
  [
    'Nguyen Minh Anh',
    'Lead Organizer (Club Owner)',
    'Direct overall tournament execution and sponsor liaison.',
  ],
  [
    'Tran Thi Mai',
    'Operations & Referee Coordinator',
    'Court scheduling, referee verification and score logging.',
  ],
  [
    'Le Hoang Nam',
    'Logistics & Equipment Lead',
    'Shuttlecock inventory, medical kits and catering setup.',
  ],
  [
    'Pham Quoc Bao',
    'Media & Livestream Lead',
    'Hall sound system, scoring LED and ceremony photos.',
  ],
];

export default function EventInfoReviewPage() {
  const [selectedSection, setSelectedSection] = useState('contributors');
  const [approvedSections, setApprovedSections] = useState(() => new Set(['basic']));
  const [changeOpen, setChangeOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const selected = eventInfoSections.find((section) => section.id === selectedSection)!;
  const approvedCount = approvedSections.size;

  const sectionStatus = useMemo(
    () => (approvedSections.has(selected.id) ? 'APPROVED' : selected.status),
    [approvedSections, selected],
  );

  const approveSection = () => {
    setApprovedSections((current) => new Set([...current, selected.id]));
    setNotice(`${selected.title} approved in the UI prototype.`);
  };

  return (
    <div className="mx-auto flex max-w-[1450px] flex-col gap-5">
      <EventReviewHeader section="Event Info" />
      <EventReviewStepper currentStep={1} />

      {notice && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {notice}
        </div>
      )}

      <div className="grid gap-5 xl:grid-cols-[310px_1fr]">
        <aside className="self-start overflow-hidden rounded-lg border border-border-default bg-white shadow-card">
          <div className="flex items-center justify-between border-b px-4 py-3">
            <div>
              <p className="text-xs font-semibold tracking-wide text-text-secondary uppercase">
                Review sections
              </p>
              <p className="mt-1 text-[11px] text-text-muted">
                {approvedCount}/{eventInfoSections.length} approved
              </p>
            </div>
            <span className="rounded-md border border-amber-200 bg-amber-50 px-2 py-1 text-[10px] font-semibold text-amber-800">
              In review
            </span>
          </div>
          <div className="p-3">
            <button className="flex w-full items-center gap-2 rounded-md border bg-slate-50 px-3 py-2 text-left text-xs font-semibold">
              <span className="size-2 rounded-full bg-pine-800" /> All sessions / event common{' '}
              <ChevronDown className="ml-auto size-3" />
            </button>
            <div className="mt-2 space-y-1">
              {eventInfoSections.map((section, index) => {
                const approved = approvedSections.has(section.id);
                const active = section.id === selectedSection;
                return (
                  <button
                    key={section.id}
                    onClick={() => setSelectedSection(section.id)}
                    className={`flex w-full gap-3 rounded-md border px-3 py-2.5 text-left transition ${active ? 'border-slate-300 bg-slate-50' : 'border-transparent hover:bg-slate-50'}`}
                  >
                    <span
                      className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${approved ? 'bg-emerald-600 text-white' : active ? 'bg-pine-800 text-white' : 'bg-slate-100 text-slate-500'}`}
                    >
                      {approved ? <Check className="size-3" /> : index + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs font-semibold text-text-primary">
                        {section.title}
                      </span>
                      <span className="mt-0.5 block text-[10px] leading-4 text-text-muted">
                        {section.subtitle}
                      </span>
                    </span>
                    <span
                      className={`mt-1 text-[9px] font-bold uppercase ${approved ? 'text-emerald-700' : section.status === 'IN_REVIEW' ? 'text-amber-700' : 'text-text-muted'}`}
                    >
                      {approved ? 'Approved' : section.status.replace('_', ' ')}
                    </span>
                  </button>
                );
              })}
            </div>
            <button className="mt-3 flex w-full items-center gap-2 rounded-md border bg-slate-50 px-3 py-2 text-left text-xs font-semibold">
              <span className="size-2 rounded-full bg-amber-500" /> Session overrides{' '}
              <span className="ml-auto rounded-full bg-amber-100 px-2 py-0.5 text-[10px] text-amber-800">
                3
              </span>
            </button>
          </div>
        </aside>

        <section className="overflow-hidden rounded-lg border border-border-default bg-white shadow-card">
          <div className="flex flex-wrap items-center gap-3 border-b px-5 py-4">
            <div className="flex size-8 items-center justify-center rounded-md bg-pine-800 text-sm font-bold text-white">
              {eventInfoSections.findIndex((section) => section.id === selected.id) + 1}
            </div>
            <div>
              <h2 className="font-semibold text-text-primary">{selected.title}</h2>
              <p className="mt-0.5 text-xs text-text-muted">{selected.subtitle}</p>
            </div>
            <span
              className={`ml-auto rounded-md border px-2 py-1 text-[10px] font-bold uppercase ${sectionStatus === 'APPROVED' ? 'border-emerald-300 bg-emerald-50 text-emerald-700' : 'border-amber-300 bg-amber-50 text-amber-800'}`}
            >
              {sectionStatus.replace('_', ' ')}
            </span>
          </div>
          <div className="p-5">
            <SectionContent sectionId={selected.id} />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t bg-slate-50/70 px-5 py-3">
            <Button
              variant="outline"
              className="border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100"
              onClick={() => setChangeOpen(true)}
            >
              <MessageSquareWarning /> Request change
            </Button>
            <Button onClick={approveSection} disabled={approvedSections.has(selected.id)}>
              <Check /> {approvedSections.has(selected.id) ? 'Section approved' : 'Approve section'}
            </Button>
          </div>
        </section>
      </div>

      <EventComments />

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-white px-4 py-3 shadow-card">
        <p className="text-xs text-text-muted">
          <span className="mr-2 inline-block size-2 rounded-full bg-amber-500" />
          Review event information before moving to the budget breakdown.
        </p>
        <Button
          render={<Link to={`/approval-queue/${chairmanPlanId}/events/${primaryEventId}/budget`} />}
        >
          Event information is OK — Review budget →
        </Button>
      </div>

      <RequestChangeDialog
        open={changeOpen}
        onOpenChange={setChangeOpen}
        target={`Event Info · ${selected.title}`}
        onSubmit={() => setNotice(`Change request added to ${selected.title}.`)}
      />
    </div>
  );
}

function SectionContent({ sectionId }: { sectionId: string }) {
  if (sectionId === 'contributors') {
    return (
      <div className="grid gap-3 md:grid-cols-2">
        {contributors.map(([name, role, detail]) => (
          <div key={name} className="rounded-lg border bg-slate-50 p-4">
            <div className="flex items-center gap-2">
              <Users className="size-4 text-pine-700" />
              <p className="font-semibold">{name}</p>
            </div>
            <p className="mt-1 text-xs font-semibold text-text-secondary">{role}</p>
            <p className="mt-2 text-xs leading-5 text-text-muted">{detail}</p>
          </div>
        ))}
      </div>
    );
  }
  if (sectionId === 'basic')
    return (
      <InfoGrid
        rows={[
          ['Event type', 'Annual flagship event'],
          ['Club', 'Neon Nights Badminton Club'],
          ['Location', 'District Sports Hall'],
          ['Contact', 'Nguyen Minh Anh'],
          ['Expected participants', '96 players'],
          ['Purpose', 'Annual club tournament and partner-club engagement'],
        ]}
      />
    );
  if (sectionId === 'rules')
    return (
      <InfoGrid
        rows={[
          ['Start date', '12 Jun 2027'],
          ['End date', '13 Jun 2027'],
          ['Sessions', '10 match sessions'],
          ['Eligibility', 'Active members and invited partner clubs'],
          ['Format', 'Group stage followed by knockout rounds'],
          ['Registration deadline', '28 May 2027'],
        ]}
      />
    );
  if (sectionId === 'agenda')
    return (
      <InfoGrid
        rows={[
          ['Day 1 morning', 'Registration and group-stage matches'],
          ['Day 1 afternoon', 'Group-stage matches and community session'],
          ['Day 2 morning', 'Quarter-finals and semi-finals'],
          ['Day 2 afternoon', 'Finals and award ceremony'],
          ['Setup window', '06:00–08:00'],
          ['Teardown window', '18:00–20:00'],
        ]}
      />
    );
  return (
    <InfoGrid
      rows={[
        ['Venue', 'District Sports Hall'],
        ['Equipment', 'Badminton Supply Co.'],
        ['Catering', 'Green Bowl Catering'],
        ['Referees', 'City Badminton Association'],
        ['Medical support', 'FirstCare Event Medical'],
        ['Quotation status', 'All quotations attached'],
      ]}
    />
  );
}

function InfoGrid({ rows }: { rows: string[][] }) {
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {rows.map(([label, value]) => (
        <div key={label} className="rounded-lg border bg-slate-50 p-4">
          <p className="text-[10px] font-semibold tracking-wide text-text-muted uppercase">
            {label}
          </p>
          <p className="mt-1 text-sm font-medium text-text-primary">{value}</p>
        </div>
      ))}
    </div>
  );
}
