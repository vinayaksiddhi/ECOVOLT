import { z } from 'zod';

export const profileFormSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(120),
  phone: z
    .string()
    .trim()
    .refine(
      (val) => val === '' || (val.length >= 7 && val.length <= 20),
      'Phone number must be between 7 and 20 characters',
    ),
  addressLine: z.string().trim().max(255, 'Address must be 255 characters or less'),
  city: z.string().trim().max(100, 'City must be 100 characters or less'),
  state: z.string().trim().max(100, 'State must be 100 characters or less'),
  postalCode: z.string().trim().max(20, 'Postal code must be 20 characters or less'),
});

export type ProfileFormValues = z.infer<typeof profileFormSchema>;

export const changePasswordSchema = z
  .object({
    newPassword: z.string().min(8, 'New password must be at least 8 characters'),
    confirmPassword: z.string(),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export type ChangePasswordValues = z.infer<typeof changePasswordSchema>;
