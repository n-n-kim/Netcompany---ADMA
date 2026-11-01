import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useEffect, useState } from 'react';

interface RequestChangeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  target: string;
  onSubmit?: (message: string) => void;
}

export function RequestChangeDialog({
  open,
  onOpenChange,
  target,
  onSubmit,
}: RequestChangeDialogProps) {
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!open) setMessage('');
  }, [open]);

  const submit = () => {
    const nextMessage = message.trim();
    if (!nextMessage) return;
    onSubmit?.(nextMessage);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => onOpenChange(nextOpen)}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Request changes</DialogTitle>
          <DialogDescription>
            Send a clear, actionable request to the Club Owner. This is a UI-only prototype and does
            not call an API.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2">
            <p className="text-[10px] font-semibold tracking-wide text-amber-700 uppercase">
              Review target
            </p>
            <p className="mt-1 text-sm font-semibold text-amber-950">{target}</p>
          </div>
          <label className="block text-xs font-semibold text-text-secondary">
            Change request
            <textarea
              autoFocus
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              className="mt-1 min-h-28 w-full resize-y rounded-lg border border-input bg-white px-3 py-2 text-sm font-normal transition outline-none focus:border-pine-700 focus:ring-2 focus:ring-pine-700/15"
              placeholder="Explain what needs to change and why…"
            />
          </label>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button disabled={!message.trim()} onClick={submit}>
            Submit request
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
