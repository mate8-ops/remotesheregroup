# Project decisions
- Keep custom orders and careers on dedicated TanStack Start routes while reusing shared shop chrome, so each remains directly addressable and has its own metadata.
- Store customer feedback in a separate RLS-protected reviews table and label admin-authored notes clearly so they cannot be mistaken for customer testimonials.
- Keep application conversations in an application-linked, RLS-protected table so only the applicant and admins can read or send messages.
- Send admin emails through the existing queue one recipient at a time with server-side admin and recipient checks, so personal messages cannot bypass access controls or become bulk blasts.