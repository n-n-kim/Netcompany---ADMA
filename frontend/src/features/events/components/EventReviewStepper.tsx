import { Check } from 'lucide-react';

interface EventReviewStepperProps {
  currentStep: 1 | 2 | 3;
  approvedItems?: number;
  totalItems?: number;
}

const steps = [
  { number: 1, label: 'Event Info' },
  { number: 2, label: 'Detail Budget' },
  { number: 3, label: 'Final Sign-off' },
] as const;

export function EventReviewStepper({
  currentStep,
  approvedItems = 7,
  totalItems = 8,
}: EventReviewStepperProps) {
  return (
    <div className="rounded-lg border border-border-default bg-white px-5 py-5 shadow-card">
      <div className="relative grid grid-cols-3">
        <div className="absolute top-4 right-[16.66%] left-[16.66%] h-px bg-slate-200" />
        <div
          className="absolute top-4 left-[16.66%] h-px bg-emerald-500 transition-all duration-300"
          style={{ width: currentStep === 1 ? '0%' : currentStep === 2 ? '33.33%' : '66.66%' }}
        />
        {steps.map((step) => {
          const complete = step.number < currentStep || currentStep === 3;
          const active = step.number === currentStep;
          const budgetProgress =
            step.number === 2 ? `${approvedItems}/${totalItems} items approved` : undefined;
          return (
            <div key={step.number} className="relative z-10 flex flex-col items-center text-center">
              <div
                className={`flex size-8 items-center justify-center rounded-full border-2 text-xs font-bold transition-all ${
                  complete
                    ? 'border-emerald-600 bg-emerald-600 text-white'
                    : active
                      ? 'border-emerald-600 bg-pine-800 text-white'
                      : 'border-slate-200 bg-slate-100 text-slate-500'
                }`}
              >
                {complete ? <Check className="size-4" /> : step.number}
              </div>
              <p
                className={`mt-2 text-xs font-semibold ${active ? 'text-text-primary' : 'text-text-secondary'}`}
              >
                {step.number}. {step.label}
              </p>
              <p
                className={`mt-0.5 text-[10px] font-semibold uppercase ${complete ? 'text-emerald-700' : active ? 'text-amber-700' : 'text-text-muted'}`}
              >
                {step.number === 1
                  ? currentStep > 1
                    ? 'Approved'
                    : 'In review'
                  : step.number === 2
                    ? budgetProgress
                    : currentStep === 3
                      ? 'Ready for decision'
                      : 'Pending'}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
