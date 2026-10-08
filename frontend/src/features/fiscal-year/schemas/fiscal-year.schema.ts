import * as z from 'zod';

export const formSchema = z
  .object({

    openDate: z.string().min(1, 'Submission open date is required'),
    deadline: z.string().min(1, 'Submission deadline is required'),
    pool: z.string().min(1, 'Enter a budget pool').refine((val) => {
      const num = Number(val.replace(/[^\d]/g, ''));
      return !Number.isNaN(num) && num > 0;
    }, 'Enter a budget pool > 0'),
  })
  .refine((data) => !data.openDate || !data.deadline || data.deadline > data.openDate, {
    message: 'Deadline must be after the open date',
    path: ['deadline'],
  });

export type FormValues = z.infer<typeof formSchema>;
