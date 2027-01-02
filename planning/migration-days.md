# Migration days

Each row reserves one day of migration timestamps (`yyyymmdd`, the first eight digits of a migration's name) for one issue or spec: `| yyyymmdd | RP-nnn (or spec RP-nnn) | lane | purpose |`. The planning session writes the rows with the spec, beside its ticket table's Migration days column (`planning/parallel-sessions.md` step 4.5), and lands them on `main` before the spec starts. A spec's rows are placeholders until its integration PR is ready to queue: then `pnpm migrations:reday` moves its migrations and rows to the final block in one commit, and a "migrations immutable" failure on the draft integration PR before that is expected (`planning/parallel-sessions.md` step 4.5, RP-675). A single ticket's migration gets its row from `pnpm migration:new number_at_first_submit --issue RP-1316` (RP-583), in the ticket's branch. When `main` overtakes a branch's migrations, `pnpm migrations:reday` (RP-988) moves them all past it in one commit: new names in the same order, references rewritten, this branch's old rows replaced by rows on the new days (no "Unused" row left), then `pnpm check:migrations`. Only table rows count.

`pnpm check:migrations` refuses a migration a branch adds on a day reserved for another issue, and names the reservation. A migration is its branch's issue's (a branch named `RP-nnn-…`) and the first issue key on its header comment's first line, so an integration branch's migrations pass on their issues' days, and a spec's review fixes pass on a day reserved for the spec when their header starts with it (`-- Review fixes for spec RP-525 …`). Keys named after that one, or further down, are mentions: `-- Card layout (RP-410), rebuilt from RP-437's …` does not pass on RP-437's day. A migration on a day nobody reserved passes with a warning. The check reads this file from `origin/main` and from the branch; `origin/main`'s row for a day wins, and the branch's rows count only for days `origin/main` doesn't reserve.

Why (RP-560): `20270117` was reserved for RP-525's review fixes only in a comment on RP-525; another lane used `20270117000000`–`000600` on `main`, and PR #180 had to rename its migration.

| Day | Issue or spec | Lane | Purpose |
| --- | --- | --- | --- |
| 20270401 | RP-593 | B | The Owner's review |
| 20270402 | RP-592 | B | Approved Supplier List |
| 20270403 | RP-590 | B | Submittal Type names |
| 20270404 | RP-591 | B | SAR and DAR Forms |
| 20270405 | RP-594 | B | A SAR at A or B adds its supplier |
| 20270406 | RP-595 | B | MAR supplier field |
| 20270407 | RP-596 | B | Eight default Workflows |
| 20270408 | RP-597 | B | Demo |
| 20270409 | spec RP-598 | B | Review fixes; RP-593's and RP-594's migrations, moved here to sort after RP-591's on `main` |
| 20270429 | RP-90 | 3A | Snag Type, Snag List Stages and permissions, Snag Workflow Version 1 |
| 20270430 | RP-622 | 3A | The raiser as a Step holder; Snag Workflow Version 2 |
| 20270501 | RP-623 | 3B | Photos and attachments in another Participant's section; After photos |
| 20270502 | RP-624 | 3C | Raised-from counts by Type |
| 20270503 | RP-94 | 3D | Snag List desktop views |
| 20270504 | RP-625 | 3A | Unused: the migration moved to 20270706, after main's later days |
| 20270505 | RP-626 | 3B | Question Types (QSN, QSC) |
| 20270506 | RP-627 | 3A | Site Observation Type and the "General" Trade |
| 20270507 | RP-628 | 3C | Snag item detail |
| 20270508 | RP-629 | 3D | Snag List bulk actions and exports |
| 20270509 | RP-630 | 3D | Snag List on a phone |
| 20270510 | RP-658 | 3A | Pick one of several covering Participants at a Submit |
| 20270511 | spec RP-619 | 3A | Review fixes |
| 20270812 | RP-636 | 1A | Build an Open Package (final block, reserved at queue time: RP-675) |
| 20270813 | RP-638 | 1A | Submit Package |
| 20270814 | RP-641 | 1A | Packages board and each viewer's counts |
| 20270815 | RP-642 | 1A | When a Package is Done |
| 20270816 | RP-643 | 1A | Grouped notification for a Package Submit |
| 20270817 | RP-646 | 1A | Bulk Transitions from the Package page |
| 20270818 | RP-647 | 1A | Package filter and Comments on the Package page |
| 20270819 | spec RP-616 | 1A | Review fixes |
| 20270820 | spec RP-616 | 1A | Reconciliation after `main`: `notification_kind_check` lists `package_submitted` and RP-155's `record_ready` (rule 11.1); stays last |
| 20270418 | RP-170 | 4A | WIR Workflow Version 2 (Engineer → Manager, Recommended Result) |
| 20270524 | RP-637 | 5A | Register Import tracer: import tables, row-level security, confirm function |
| 20270525 | RP-639 | 5B | Register Import: value matching, optional fields and Paper ref |
| 20270526 | RP-640 | 5C | Register Import: Assign to |
| 20270527 | RP-645 | 5C | Register Import by a Rabaed Engineer in Rabaed Admin |
| 20270528 | RP-644 | 5D | Register Import: Packages from an import, downloads and saved mappings |
| 20270529 | spec RP-631 | 5A | Review fixes |
| 20270530 | spec RP-631 | 5A | Merge-with-`main` reconciliation of the import's confirm function (rule 11.1) |
| 20270531 | RP-656 | 4D | Annotated photo beside the original (moved from 20270425: RP-90's 20270429 is on `main`) |
| 20270601 | RP-82 | 4B | Link questions that accept chosen outcomes; WIR Form Version 2 (moved from 20270419) |
| 20270602 | RP-652 | 4C | Show Inspections in the Submittals tab (moved from 20270424) |
| 20270603 | RP-651 | 4B | Unused: the migration moved to 20270630 (via 20270612), after main's later days |
| 20270604 | RP-86 | 4A | The Consultant Engineer's checklist on site; the proposed Result |
| 20270605 | RP-577 | 4A | Unused: the migration moved to 20270922, after main's later days |
| 20270606 | RP-653 | 4A | "Snags from Rev 0" on a WIR Revision |
| 20270607 | spec RP-649 | 4A | Review fixes |
| 20270608 | spec RP-649 | 4A | Reconciliation after `main` redefines an `app.*` function a ticket also redefines (rule 11.1) |
| 20270610 | RP-624 | 33 | raised_item_counts_by_type |
| 20270612 | RP-651 | 42 | Unused: the migration moved to 20270630, after 20270613 and 20270628 on main |
| 20270611 | RP-622 | 3A | The raiser as a Step holder (moved after RP-624's 20270610 on main) |
| 20270613 | RP-618 | 2D | Fingerprint each Document's bytes; the content hash covers it (moved from 20270512, then 20270610) |
| 20270628 | RP-637 | 5A | Register Import tracer: import tables, row-level security, confirm function (20270524, 20270609 and 20270613 overtaken on main) |
| 20270707 | RP-639 | 5B | Unused: the migration moved to 20270723, after main's 20270708–20270720 |
| 20270705 | RP-668 | 33 | comment_not_raised_directly |
| 20270630 | RP-651 | 42 | Project Checklist Templates and the Checklist Template choice (moved from 20270612) |
| 20270705 | RP-668 | 33 | comment_not_raised_directly |
| 20270630 | RP-651 | 42 | Project Checklist Templates and the Checklist Template choice (moved from 20270612) |
| 20270713 | RP-640 | 5B | Unused: the migration moved to 20270721, after main's 20270714 and 20270716 |
| 20270714 | RP-673 | 41 | Unused: the migration moved to 20270726 (main took 20270714, 20270716 and 20270720 first) |
| 20270706 | RP-625 | 3A | Unused: the migration moved to 20270714, after main's 20270708 and 20270709 |
| 20270708 | RP-85 | 21 | stored_file |
| 20270709 | RP-620 | 22 | documental_record |
| 20270715 | RP-623 | 3B | Unused: the migration moved to 20270721, after main's 20270716 |
| 20270716 | RP-626 | 33 | The Question Types (QSN, QSC) and the Consultant's `submit` (moved from 20270706, then 20270705) |
| 20270714 | RP-625 | 3A | Informed Participants: `informed` access and a shared move inside one Participant reaching the others (moved from 20270504, then 20270706: main's later days) |
| 20270716 | RP-673 | 41 | Unused: the migration moved to 20270726 (main took 20270716 and 20270720 first) |
| 20270716 | RP-651 | 42 | checklist_templates_review_fixes |
| 20270722 | RP-640 | 5B | Unused: the migration moved to 20270725 |
| 20270723 | RP-639 | 5B | Unused: the migration moved to 20270801 (main gained 20270726) |
| 20270724 | RP-640 | 5B | Unused: the migration moved to 20270802 (main gained 20270726) |
| 20270725 | RP-640 | 5B | Unused: RP-640's notification dropped (owner, 2026-10-19) |
| 20270721 | RP-623 | 3B | Unused: the migration moved to 20270731, after main's 20270726 |
| 20270720 | RP-673 | 41 | Unused: the migration moved to 20270726, after RP-151's 20270720 on main |
| 20270720 | RP-151 | 22 | record_page_one |
| 20270727 | RP-85 | 21 | member_signature |
| 20270728 | RP-85 | 21 | drop_is_signing |
| 20270729 | RP-617 | 21 | company_stamp |
| 20270730 | RP-632 | 21 | review_fixes |
| 20270726 | RP-673 | 41 | wir_review_codes: WIR Review Codes, the Inspections Stages moved to the Submittals set, app.move_stage_key, app.recommendable_outcomes (moved from 20270714, 20270716, 20270720) |
| 20270801 | RP-639 | 5B | Unused: the migration moved to 20270822 before queueing |
| 20270802 | RP-640 | 5B | Unused: the migration moved to 20270823 before queueing |
| 20270804 | RP-645 | 5B | Unused: the migration moved to 20270806, after 20270805 |
| 20270731 | RP-623 | 3B | Unused: the migration moved to 20270803, after main's 20270731 (RP-629) |
| 20270731 | RP-629 | 34 | snag_bulk_reassign |
| 20270803 | RP-623 | 32 | reply_screen_files |
| 20270806 | RP-645 | 5B | Unused: the migration moved to 20270809 |
| 20270805 | RP-155 | 23 | record_checks |
| 20270808 | RP-645 | 5B | Unused: the migration moved to 20270824 before queueing |
| 20270809 | RP-645 | 5B | Unused: the migration moved to 20270825 before queueing |
| 20270821 | RP-644 | 5B | Unused: the migration moved to 20270826 before queueing |
| 20270822 | RP-639 | 5B | Unused: the migration moved to 20270829 (main gained 20270827) |
| 20270823 | RP-640 | 5B | Unused: the migration moved to 20270830 (main gained 20270827) |
| 20270824 | RP-645 | 5B | Unused: the migration moved to 20270831 (main gained 20270827) |
| 20270825 | RP-645 | 5B | Unused: the migration moved to 20270901 (main gained 20270827) |
| 20270826 | RP-644 | 5B | Unused: the migration moved to 20270902 (main gained 20270827) |
| 20270827 | RP-86 | 44 | reply_checklist |
| 20270830 | RP-640 | 5B | Unused: the migration moved to 20270905 (main gained 20270829, RP-958) |
| 20270831 | RP-645 | 5B | Unused: the migration moved to 20270906 (main gained 20270829, RP-958) |
| 20270901 | RP-645 | 5B | Unused: the migration moved to 20270907 (main gained 20270829, RP-958) |
| 20270902 | RP-644 | 5B | Unused: the migration moved to 20270908 (main gained 20270829, RP-958) |
| 20270829 | RP-958 | 22 | outbox_attempt_on_take |
| 20270904 | RP-639 | 5B | Unused: the migration moved to 20270916 (main gained 20270914) |
| 20270905 | RP-640 | 5B | Unused: the migration moved to 20270917 (main gained 20270914) |
| 20270906 | RP-645 | 5B | Unused: the migration moved to 20270918 (main gained 20270914) |
| 20270907 | RP-645 | 5B | Unused: the migration moved to 20270919 (main gained 20270914) |
| 20270908 | RP-644 | 5B | Unused: the migration moved to 20270920 (main gained 20270914) |
| 20270911 | RP-960 | 5B | Unused: the migration moved to 20270921 (main gained 20270914) |
| 20270910 | RP-157 | 23 | documental_record_verification |
| 20270911 | RP-577 | 42 | Unused: the migration moved to 20270922, after 20270914 on main |
| 20270914 | RP-627 | 33 | site_observation_type_and_general_trade |
| 20270922 | RP-577 | 41 | snags_from_failed_check_items |
| 20270915 | RP-981 | 42 | annotate_reply_photos |
| 20270914 | RP-627 | 33 | site_observation_type_and_general_trade |
| 20270916 | RP-639 | 5B | Register Import: value matching, optional fields and Paper ref (work_item.paper_ref; moved from 20270707, 20270720, 20270723) (final day, moved from 20270904 before queueing) |
| 20270917 | RP-640 | 5B | Register Import: Assign to (rows raised by their assignee; moved from 20270713, 20270721, 20270724) (final day, moved from 20270905 before queueing) |
| 20270918 | RP-645 | 5B | Register Import by a Rabaed Engineer in Rabaed Admin (moved from 20270803, then 20270805: RP-623 and RP-155 took them on main) (final day, moved from 20270906 before queueing) |
| 20270919 | RP-645 | 5B | Rabaed Admin may call app.current_project_ids() (final day, moved from 20270907 before queueing) |
| 20270920 | RP-644 | 5B | Register Import: Packages from an import, downloads and saved mappings (final day, moved from 20270908 before queueing) |
| 20270921 | RP-960 | 5B | Register Import: a Type counts as raisable only on a Rabaed or the Project's own Workflow (Rabaed Admin's import runs as the app role: bootstrap) (final day, moved from 20270911 before queueing) |
| 20270925 | RP-658 | 3A | Unused: the migration moved to 20270928 (main's RP-650 took 20270925) |
| 20270925 | RP-650 | 22 | record_signatures |
| 20270926 | RP-147 | 22 | record_appendix |
| 20270928 | RP-658 | 3A | Unused: the migration moved to 20270929 (main's RP-621 took 20270928) |
| 20270928 | RP-621 | 24 | working_copy |
| 20270930 | RP-677 | 34 | snag_report |
| 20271001 | RP-677 | 34 | snag_report_outbox_kind |
| 20270929 | RP-658 | 3A | Snag List: pick one of several covering Participants at a Submit (`app.next_step_holder`, `app.take_transition`, `app.work_item_actions`) |
| 20271007 | RP-950 | 24 | record_ready_email (moved from 20271004: #353 has it) |
| 20271006 | RP-670 | 23 | record_job_monitor (moved from 20271002: main's RP-973 took 20271003) |
| 20271003 | RP-973 | 52 | package_write_lock_order |
| 20271004 | RP-973 | 52 | discard_package_locks_unseen_items |
| 20271008 | RP-653 | 43 | previous_item_raised_counts |
| 20271015 | RP-982 | 43 | record_reply_checklist (moved from 20271010: main's RP-959 took 20271013, #377 holds 20271014) |
| 20271009 | RP-976 | 1d | package_one_definition |
| 20271013 | RP-959 | 51 | register_import_original_hand_over (moved from 20271009: main's RP-976 took it) |
| 20271014 | RP-1003 | 34 | snag_report_photo_check (moved from 20271012: main took 20271013) |
| 20271016 | RP-1031 | 33 | raised_from_link_arrival_zero |
| 20271017 | RP-1039 | 21 | outbox_take_kinds (`app.take_outbox_row` takes a kinds filter) |
| 20271018 | spec RP-1034 | 21 | review fixes |
| 20271019 | RP-1050 | 11 | reads_at_scale |
| 20271021 | RP-1058 | 43 | password_reset (moved from 20271020) |
| 20271022 | RP-1051 | 13 | member_company_projects (`app.company_participants` reads through `app.current_participant_ids`; moved from 20271020 before queueing: main's RP-1058 took 20271021) |
| 20271023 | RP-1062 | 54 | work_item_chat |
| 20271026 | RP-1075 | 22 | package_owner_before_lock |
| 20271025 | RP-664 | 42 | show_inspections_setting_audit |
| 20271102 | RP-1082 | 31 | inspections_cleanup (moved from 20271031: main's RP-1079 took 20271101) |
| 20271101 | RP-1079 | 23 | reply_files_event_audience |
| 20271030 | RP-1078 | 32 | snag_hardening |
| 20271104 | RP-1081 | 32 | raised_from_check_item_photos (moved from 20271103: main's RP-664 took it) |
| 20271103 | RP-664 | 42 | required_field_audit |
| 20271106 | RP-1087 | 11 | linked_documental_record |
| 20271105 | RP-1086 | 22 | record_clean_up |
| 20271116 | RP-1091 | 52 | approval log Position in the history read (spec RP-1054 follow-ups, lane 5B; placeholder) (moved from 20271110) |
| 20271117 | spec RP-1054 | 52 | review fixes, lane 5B integration branch (placeholder) (moved from 20271111) |
| 20271115 | RP-1110 | 32 | snag_report_recheck (20271113 is RP-1089 #485, 20271114 is RP-1108 #487) |
| 20271113 | RP-1089 | 13 | may_raise_type |
| 20271120 | RP-1065 | 51 | Submittal Panel number segments (spec RP-1054, lane 5A; placeholder) (moved from 20271107) |
| 20271119 | RP-655 | 41 | previous_raised_items |
| 20271118 | RP-1108 | 31 | questions_any_role (moved from 20271114: main's RP-1110 took 20271115, RP-1054 holds 1116 and 1117) |
| 20271121 | RP-1138 | 54 | owner_review_hides_holder |
| 20271124 | RP-1162 | 43 | admin_reassign_step (20271122 is RP-955's, 20271123 RP-1140's #548) |
| 20271123 | RP-1140 | 51 | event_from_step_own_participant (20271122 is RP-955's, claimed on RP-603) |
| 20271122 | RP-955 | 31 | close_shares_handed_over |
| 20271125 | RP-1042 | 32 | record_test_key (20271123 is RP-1140 #548) |
| 20271126 | RP-1192 | 12 | step_hidden_outside_holder |
| 20271127 | RP-1203 | 12 | event_step_reached_holder |
| 20271130 | RP-1152 | 11 | work_item_type_description (20271128 is RP-1219's #647) |
| 20271128 | RP-1219 | 31 | submittal_stage_order |
| 20271201 | RP-1221 | 42 | wir_type_description |
| 20271203 | RP-1155 | 32 | participants_pages (20271202 is RP-1153 #669) |
| 20271202 | RP-1153 | 12 | notification_pool |
| 20271207 | RP-1157 | 32 | activity_feed_viewer_flags (moved from 20271204, then 20271206: main's RP-1156 and RP-1238 took them) |
| 20271206 | RP-1238 | 24 | mute_email_only |
| 20271205 | RP-1156 | 31 | project_visibility_gap (20271204 is RP-1157's, lane 32) |
| 20271209 | RP-1239 | 31 | dimension_value_status (20271208 is RP-1189's #689) |
| 20271208 | RP-1189 | 12 | step_people |
| 20271213 | RP-1252 | 32 | gap_skips_discarded_drafts (moved from 20271210, then 20271212: RP-1251 took 20271211, RP-1139 #705 holds 20271212) |
| 20271211 | RP-1251 | 31 | settings_refuse_deactivated_values (20271210 is RP-1252's, lane 32) |
| 20271215 | RP-952 | 31 | withdraw_participant (20271214 is RP-1139's #705, 20271216 RP-1117's) |
| 20271214 | RP-1139 | 11 | member_ids_own_company (moved from 20271212, then 20271213: both were RP-1252's #699) |
| 20271219 | RP-1117 | 41 | admin_action_seq (moved from 20271216: main's 20271217 sorts after it, and RP-952 #721 holds 20271218) |
| 20271218 | RP-952 | 32 | vacancy_steps |
| 20271217 | RP-1139 | 11 | member_ids_rest |
| 20271224 | RP-1262 | 42 | vacancy_handoff (moved from 20271221: RP-1263 #730 took 20271223, so 20271222 would sort before main) |
| 20271223 | RP-1263 | 12 | cancelled_from_outcome (reserved by Main 1) |
| 20271220 | RP-1261 | 41 | reinvite_withdrawn_participant |
| 20271226 | RP-1304 | 42 | whole_project_location (20271225 is RP-1300's #748) |
| 20271227 | RP-1300 | 21 | revision_draft_base_number (moved from 20271225) |
| 20271228 | RP-1301 | 11 | linked_from_only_seen (given by Main 1; 20271226 and 20271227 taken meanwhile) |
| 20271231 | RP-1316 | 11 | number_at_first_submit (given by Main 1; 20271229 is planned for RP-1306, 20271230 for RP-1315) |
| 20271230 | RP-1315 | 42 | checklist_template_scope (20271229 left to RP-1306's open lane 54) |
| 20271229 | RP-1306 | 54 | approved_supplier_approvals |
| 20280101 | RP-1319 | 12 | no_number_file_names_admin_search_verification |
| 20280102 | RP-1331 | 11 | claude_connection (spec RP-1328: connections, codes and tokens) |
| 20280103 | RP-1332 | 11 | claude_access_log (spec RP-1328: access log and limits) |
| 20280104 | RP-1333 | 21 | claude_connection_ends (spec RP-1328) |
| 20280105 | RP-1334 | 31 | claude_search (spec RP-1328: only if the search needs a migration) |
| 20280106 | RP-1340 | 21 | claude_connection_admin (spec RP-1328: emergency switch, admin_action kinds) |
| 20280107 | spec RP-1328 | 11 | Review fixes (RP-1341) |
