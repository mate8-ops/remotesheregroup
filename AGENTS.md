# Project decisions
- Resolve the saved homepage switch at the root entry before mounting storefront content; render the preserved original remote-work landing page at / when enabled so all existing Home and logo links share one destination rule without duplicating settings reads.
- Keep custom orders and careers on dedicated TanStack Start routes while reusing shared shop chrome, so each remains directly addressable and has its own metadata.
- Store customer feedback in a separate RLS-protected reviews table and label admin-authored notes clearly so they cannot be mistaken for customer testimonials.
- Keep application conversations in an application-linked, RLS-protected table so only the applicant and admins can read or send messages.
- Send admin emails through the existing queue one recipient at a time with server-side admin and recipient checks, so personal messages cannot bypass access controls or become bulk blasts.- Count visits/exits only as anonymous daily totals via a server route, and send instant admin emails only for meaningful actions (orders, requests, applications), to avoid tracking or emailing individual visitors.
- Read GitHub product files through server-side, admin-only functions and keep connector credentials out of browser code; importing publishes only the products the admin explicitly selects.

- Keep the original remote-work landing content in RemoteWorkHome and reuse current shared navigation; the homepage switch selects content without redirecting or replacing the storefront.
