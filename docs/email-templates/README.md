# ECOVOLT Supabase Auth Email Templates

These responsive HTML email templates are designed to be pasted directly into **Supabase Dashboard → Authentication → Email Templates** and delivered via **Brevo Custom SMTP**.

## Templates Included

1. **`confirm-signup.html`** → Paste into **Confirm signup**
   - Suggested Subject: `Verify your email address | ECOVOLT`
   - Preserves `{{ .ConfirmationURL }}` and `{{ .SiteURL }}`.
   - Redirect target configured in frontend signup: `/verify-email`.
2. **`invite-user.html`** → Paste into **Invite user**
   - Suggested Subject: `You're invited to join ECOVOLT`
   - Preserves `{{ .ConfirmationURL }}` and `{{ .SiteURL }}`.
   - Redirect target configured in backend Admin/Recycler invite API: `/reset-password` (`?type=invite`).
3. **`reset-password.html`** → Paste into **Reset password**
   - Suggested Subject: `Reset your ECOVOLT password`
   - Preserves `{{ .ConfirmationURL }}` and `{{ .SiteURL }}`.
   - Redirect target configured in frontend password reset: `/reset-password`.

## Important Security Rules

- Always keep `{{ .ConfirmationURL }}` untouched—Supabase Auth generates and validates all confirmation, invitation, and recovery tokens server-side.
- Keep **Confirm email** enabled in **Supabase Dashboard → Authentication → Providers → Email**.
- Never place Brevo SMTP keys or Supabase service-role secrets inside templates or application code.
