# Project decisions
- Keep custom orders and careers on dedicated TanStack Start routes while reusing shared shop chrome, so each remains directly addressable and has its own metadata.
- Store customer feedback in a separate RLS-protected reviews table and label admin-authored notes clearly so they cannot be mistaken for customer testimonials.