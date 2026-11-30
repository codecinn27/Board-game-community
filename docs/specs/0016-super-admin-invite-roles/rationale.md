# 0016. Reasoning and options

## Context

> ⚠️ Premise note: you chose that removing the code opens joining to everyone, that new games stay visible at once, and that there is no disable button yet. Together this means a stranger could join and post while the code is off, and your only tool would be the Supabase dashboard. This is your call and the spec follows it. Setting a code at release and adding a disable button soon would both lower the risk.

Today the invite code is a Vercel environment variable, so changing it means editing settings and deploying again. Admins exist (they review new games), but the only way to appoint one is SQL or the dashboard. You want to do both from the app, as the one person in charge.

The forces: a small trusted community, one engineer, no budget for new services, an app that already enforces permissions with row level security (database rules for who may read or write), and an invite gate that is deliberately soft (spec 0010). The code must be readable by admins so they can share it.

Not deciding costs little today, but a leaked code stays live until you redeploy, and every new admin needs a manual database edit.

## Options considered

### Option 1: Code and roles in the database, third role value (chosen)

A one row table for the code, `super_admin` added to the role list, database functions for every read and write.

**Pros**:
- Instant changes, rules enforced by the database, reuses the existing role field and `is_admin()` (basis: spec 0002).
- One dropdown in Supabase sets the super admin.

**Cons**:
- Two or three migrations and several functions to test.
- Every place in the app that tests for `admin` must also accept `super_admin`.

### Option 2: Same, but a separate `is_super_admin` column

**Pros**:
- Existing `admin` checks keep working unchanged.

**Cons**:
- Two fields that can disagree (a super admin who is not an admin).

### Option 3: App edits the Vercel variable through Vercel's API

**Pros**:
- No schema change for the code.

**Cons**:
- Still needs a redeploy, needs a powerful Vercel token inside the app, and does nothing for admin roles.

### Option 4: Do nothing

**Pros**:
- Nothing to build.

**Cons**:
- Redeploy to change the code, SQL to appoint an admin.

## Rationale

Option 1 is the only one that gives instant changes without a new secret or service. A third role value beats a separate flag because one field cannot contradict itself, and the cost (a handful of checks) is paid once.

Binding the invite pass to the code was chosen over storing a version number: changing the code then cancels old passes with no extra state (basis: signed token invalidation by input). Functions that check the caller were chosen over table policies plus the secret key, so a mistake in a page cannot grant power (basis: least privilege; your AGENTS.md, row level security rule). A failed read counts as closed because an empty code means open, so the two must never be confused (basis: fail closed). The runner up for the join link was a query value; the part after `#` was chosen because it is not sent to the server.

Your answers fixed the rest: one code, no expiry, one super admin, admins may see the code, games stay visible at once, no history, no disable button yet.

## References

**Project sources**:
- Spec 0002 (data model, admin rules), spec 0010 (invite gate), spec 0013 (admin review), spec 0015 (Google sign in)
- `supabase/migrations/20261023164946_foundation_thread.sql`, `supabase/migrations/20261025090000_admin_tools.sql`, `src/lib/auth/invite-pass.ts`

**Practices & standards**:
- Fail closed on a permission check
- Least privilege, enforced in the database
- Signed token invalidation by binding it to the value it proves
