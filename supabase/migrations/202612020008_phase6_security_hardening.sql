-- Phase 6: Security Advisor Hardening
-- Explicitly revoke EXECUTE from `anon` on authenticated-only SECURITY DEFINER RPCs.
-- (Public/token-authorized RPCs `get_shift_counts`, `get_ical_feed_events`,
--  `get_recruiter_link_meta`, and `get_recruiter_resume_book` remain intentionally callable by `anon`.)

revoke all on function public.rsvp_for_shift(uuid) from anon;
revoke all on function public.cancel_shift_rsvp(uuid) from anon;
revoke all on function public.qr_checkin_shift(uuid, text) from anon;
revoke all on function public.cast_secret_ballot(uuid, uuid, boolean) from anon;
revoke all on function public.get_position_tally(uuid) from anon;
