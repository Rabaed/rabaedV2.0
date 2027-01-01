# Rabaed

Rabaed is a B2B construction management platform where companies collaborate on construction projects. Each company takes a different role on each project.

## Language

### Platform and tenancy

**Company**:
A legal business registered on Rabaed, identified by its official name, CR (Commercial Registration) number, and VAT number. Companies are onboarded by Rabaed Engineers; there is no self sign-up yet.
_Avoid_: Tenant, organization, account, customer

**Authorized Person**:
The one Member who legally represents a Company on Rabaed. Only the Authorized Person edits the Company profile and adds Members.
_Avoid_: Representative, company admin, owner (clashes with Owner Representative)

**Project Creator**:
A Member whom the Authorized Person allows to create Projects on the Company's behalf.

**Member**:
A person who signs in to Rabaed. A Member belongs to exactly one Company and keeps a Signature in their profile. Their email address is theirs alone on the Instance: a person already a Member of one Company can't also become a Member of another. A deactivated Member whom their Company invites again is reactivated, keeping their Signature and records.
_Avoid_: User, employee, staff

**Claude Connection**:
A Member's permission for Claude to read Rabaed as them: across all their Projects, never more than they can see themselves, and never changing anything. Each Member makes and ends their own.
_Avoid_: Claude account (that is the Member's own, with Anthropic)

### Projects

**Project**:
A construction project on which several Companies collaborate, each in a Project Role. It is created directly or from a Tendering award, and is Active until it is Closed, after which everything in it is archived and read-only.

**Active Project**:
A Project that is not Closed. Subscriptions will be sold as bundles of Active Projects.
_Avoid_: Live project, open project

**Host Company**:
The Company whose subscription a Project counts against and whose Project Number series it uses; normally the Company that created it.
_Avoid_: Account, tenant, customer, subscriber

**Project Number**:
A Project's number within its Host Company's own series (1, 2, 3…); two Host Companies can each have a Project 1.
_Avoid_: Project ID

**Project Admin**:
A Member who configures a Project's Settings. The Project's creator is the first one and can appoint others; Rabaed Engineers can too.
_Avoid_: Project owner, project manager

**Project Participant**:
One Company taking part in one Project, in one Project Role. A Project can have any number of Participants in each role. A Company becomes a Participant only when its Authorized Person accepts a Participant Invitation. When a Participant is withdrawn, all its in-progress Work Items are Cancelled, and its replacement starts them afresh.
_Avoid_: Project company, party

**Participant Invitation**:
A Project Admin's offer to a Company, found by its CR number, to join a Project in a given Project Role. It is Invited until the Company's Authorized Person accepts (the Company becomes a Participant) or declines it, or the Project Admin withdraws it.
_Avoid_: Join request, add company

**Company Projects**:
What a Company's Members see of the Projects their Company takes part in, before and besides the Project itself: each Project's name, code, number and Host Company, their own Project Role and Project Members, and pending Participant Invitations.
_Avoid_: My projects list, project directory

**Position**:
A named bundle of Function Permissions (View, Create, Submit, Review, Approve, Assign, Close, Attach) that a Member holds on a Project, such as Engineer or Project Manager. Rabaed supplies defaults; Project Admins can add their own, and a Member can hold several.
_Avoid_: Role, job title, permission set

**Project Role**:
The part a Company plays on one Project: Contractor, Consultant, Owner or Owner Representative, or a custom role (e.g. Subcontractor, PMC) that is based on one of these and can do no more than it. A Company can hold different Project Roles on different Projects.
_Avoid_: Company role, company type

**Contractor**:
The Project Role of a Company that builds the works for its Trades.

**Consultant**:
The Project Role of a Company that designs and/or supervises the works for its Trades on the owner's behalf.

**Owner**:
The Project Role of the Company that owns and pays for the project.
_Avoid_: Client, employer, developer

**Owner Representative**:
The Project Role of a Company that acts for the Owner on the project, such as a PMC.
_Avoid_: Client representative

### Visibility and scope of works

**Visibility Dimension**:
A way a Project is divided that controls who sees which Work Items, such as Trade or Location; more can be added.
_Avoid_: Filter, category, scope

**Trade**:
A discipline of the works, such as Civil, Architectural, Electrical or Mechanical. Rabaed supplies a default list that each Project can extend. A Project Admin can rename a Trade (its code never changes) or deactivate it ("Archive" on screen): a deactivated Trade stays on the Work Items that use it but is never picked for new ones. The General Trade (GEN) is never deactivated. Outside the screen it is "deactivated", as for Scopes: "archived" is kept for Closed Projects.
_Avoid_: Discipline, package

**Location**:
A place in the Project's physical breakdown, such as a Zone, Building, Villa or Floor, or a Sector on infrastructure projects. A Location can be drawn on the Project's site map or floor plans so Work Items and Drawings can be shown on it. A Project Admin can rename a Location (its code never changes) or deactivate it ("Archive" on screen) with every Location inside it: it stays on the Work Items that use it but is never picked for new ones. Every Project also has a **Whole Project** Location («المشروع كامل»), first above the Zones, for Work Items that apply to the whole Project, such as a general specification: it is built in (never renamed, archived or given Locations inside it), and any Location covers it, so a Member whose Visibility covers any Location of the Project sees its Work Items of their Trades, and no Visibility lists it on its own.
_Avoid_: Area, WBS

**Visibility**:
The values of each Visibility Dimension a Participant or a Member covers on a Project, each either "all" or a chosen list; a Work Item is visible only if all its values are covered. A Member never covers more than their Company does. A value that no active Participant covers is a Visibility Gap, which Project Settings warns Project Admins about. Each Authorized Person is also warned about values their Participant covers that none of its Project Members do.
_Avoid_: Scope, access, coverage

**Scope**:
A defined piece of work within a Trade (e.g. under Electrical: lighting), broken down further into Sub-scopes. Rabaed supplies defaults; Project Admins can add more.
_Avoid_: Work package, visibility

**Sub-scope**:
A finer piece of work within a Scope.
_Avoid_: Sub-package

### Work Items

**View**:
A way of displaying Work Items: List, Kanban, Floor (by building and floor), Plan (pinned on a floor plan Drawing) or Map (zones on the site map). Floor, Plan and Map show Work Items from several Modules together and live in the Project's Views tab.
_Avoid_: Layout, screen (a Screen is what a Transition asks), Multiple View

**Pin**:
The optional point where a Work Item sits on a plan Drawing of its Location, used by the Plan View.
_Avoid_: Marker, tag

**Location Status**:
A Location's progress picture (Complete, In Progress, Issues, Pending) worked out from the Work Items at that Location.
_Avoid_: Progress percentage

**Module**:
One tab of a Project: Dashboard, Submittals, Inspections, Site Reports, Snag List, Drawings, Files, Views, Schedule, Settings. Submittals, Inspections, Site Reports and Snag List hold Work Items. Packages live inside Submittals, the Activity Feed inside the Dashboard, and the Approved Supplier List inside Settings. A Project may show Inspections inside the Submittals tab instead of its own; it stays its own Module either way.
_Avoid_: Section, app

**Work Item**:
One trackable item in a Project, such as a submittal, an inspection or a snag, made from a Form and routed through a Workflow. Each Work Item has exactly one Trade and may cover several Scopes within it.
_Avoid_: Ticket, request, form (for the instance)

**Work Item Type**:
A kind of Work Item within a Module, such as Material Approval Request, Inspection Request, Snag or Comment, with a short code (e.g. MAR, SAR, DAR) used in filters and Document Numbers. It fixes which Form and which Workflow its Work Items use.
_Avoid_: Form type, category

**Submittal**:
A Work Item in the Submittals Module in which the Contractor asks the Consultant to approve something before it is used, and which ends with a Review Code. The Types are the Material Approval Request (MAR), the Supplier Approval Request (SAR) and the Document Approval Request (DAR).
_Avoid_: Transmittal

**Material Approval Request (MAR)**:
A Submittal asking approval of a material or product for the works, from a supplier on the Approved Supplier List for its Trade.
_Avoid_: Material Submittal, Material submittal form

**Supplier Approval Request (SAR)**:
A Submittal asking approval of a supplier or manufacturer; approved with Code A or B, the supplier joins the Approved Supplier List.
_Avoid_: Prequalification, vendor approval, Shop Drawing Submittal

**Document Approval Request (DAR)**:
A Submittal asking approval of a document, such as a report, a calculation or a plan.
_Avoid_: Document submittal

**Subtask**:
A Work Item created under another Work Item, of any Type in the same Module and with its own Workflow. There is only one level, and the parent cannot close while a Subtask is open.
_Avoid_: Child item

**Link**:
A reference from one Work Item to another in the same Project, in any Module, which opens the other item; for example an Inspection linking the approved material, drawing and method submittals it relies on, instead of attaching their PDFs. A Link is added freely in the Links System Field or by answering a link question in the Form, and an item can have any number of them. Only an item the linker can see, and that has been Submitted at least once (it has a Submission Date), can be linked, even while it is Sent Back to its raiser. Every Link shows the other item's Document Number and Subject; a viewer who cannot see the linked item sees only those, and can open its Documental Record but not the item itself. The linked item lists the items that have been Submitted and link to it as **Linked from**, each with its Document Number and Subject, but only those the viewer may see. One they cannot see is left out without a trace: no number, no Subject, no count (visibility.md E3, RP-1301). A Link is not a parent–child relationship and does not block anything.
_Avoid_: Relationship, dependency

**Inspection**:
A Work Item in the Inspections Module, such as a Work Inspection Request (WIR), in which the Contractor requests an inspection of work at a Location and Trade, and the Consultant carries it out, against its Checklist when its Form has one, and issues a Review Code, as for a submittal. An inspection that ends with Code C is re-inspected as a Revision (ADR 0025).
_Avoid_: Site visit, check, IR (as a term on its own)

**Inspection Result**:
The retired outcome of an Inspection: Passed, Passed with Comments or Failed. Only Inspections started on WIR Workflow Version 1 or 2 end with one; newer Inspections end with a Review Code (ADR 0025).
_Avoid_: grade

**Expected Frequency**:
How often a Work Item Type, such as the Daily Site Report, must be issued. A missing one shows as a gap, triggers reminders, and is flagged when the next Weekly report is prepared, where it can be added afterwards or ignored.
_Avoid_: Recurrence, schedule

**Site Report**:
A Work Item in the Site Reports Module that records site conditions or findings, such as a Daily Site Report (weather, manpower, equipment, materials, work done, problems), a Weekly report, a Quality report or a Safety report. It is Submitted by the Contractor. The Consultant Approves it, Sends it Back with comments ("Return for Comment") to be fixed and Submitted again, or Rejects it. It ends Approved or Rejected; it carries no Review Code and is not a submittal.
_Avoid_: Site log, diary, Affirm

**Checklist**:
A Form field made of predefined check items, each answered and optionally evidenced with photos.
_Avoid_: Tick list

**Checklist Template**:
A named, official set of check items, such as "Concrete pour" or "Blockwork", kept in the library for one Trade, either the whole Trade or one Scope or Sub-scope of it. A Form's Checklist copies its items, or, on an Inspection, the Contractor picks one when requesting and its items are copied onto the item, fixed once it is Submitted.
_Avoid_: Checklist type, inspection form

**Snag List**:
The Module holding follow-up Work Item Types, a task list of things to be done that are not official submittals or packages: Snags, Site Observations, Questions and Comments by default, and any Types a Project adds, each with its own Form and Workflow.
_Avoid_: Comment list, punch list

**Snag**:
A Work Item in the Snag List recording a defect in the work, raised from site with photos, a Location and an optional Pin, or from a failed check item of an Inspection.
_Avoid_: Punch item, defect

**Site Observation**:
A Work Item in the Snag List recording something on site that needs to be put right but is not a defect in the work, such as a violation, waste, or an area to clean. The Type is called Site Observation, not Violation.
_Avoid_: housekeeping item, NCR

**Question**:
A Work Item in the Snag List asking another Participant something, with no reviewed item behind it. Any Participant asks one of another role than its own: a Question to Consultant, to Contractor or to Owner (answered by the Owner Representative where the Project has one). No Contractor asks another Contractor.
_Avoid_: Comment (reserved for Code B)

**Comment**:
A Work Item in the Snag List created from a reviewer's comment on a Code B approval, of a submittal or an inspection, linked to the reviewed Work Item.
_Avoid_: Remark (the text written with a Code is Remarks), note, question

**Cancelled**:
The outcome of a Work Item stopped before it finished, such as when its Participant is withdrawn from the Project. It cannot be reopened.
_Avoid_: Deleted, voided


**Form**:
The customisable middle of a Work Item, built in the form builder: the fields a Work Item Type captures between the System Fields above and below it. Field labels are in Arabic and English. A Form is a Rabaed Default, kept in a Company's Library, or copied into a Project. The Form belongs to the raiser: only the raiser's Member holding the current Step edits it, at the Steps its Workflow allows, before the first Submit, or after a Send Back to a Step the Workflow lets edit the Form; otherwise a change needs a Revision. A field the Document Number is built from never changes once the item is numbered. Every other Participant answers in its reply Screen, never in the Form.
_Avoid_: Template (on its own), general template

**Form Section**:
A titled group of fields in a Form. Every Form Section is the raiser's: a Participant other than the raiser, such as the Consultant verifying a sample, answers in its reply Screen instead (ADR 0019).
_Avoid_: Section (on its own), panel, tab

**System Field**:
A part of every Work Item that no Form can remove or move out: Subject and Document Number above the Form, Attachments and Links below it.
_Avoid_: Default field, header

**Built-in Field**:
A field that sits inside every Form but can't be deleted or made optional, because visibility depends on it: Trade, Location, Scopes, and any Visibility Dimension a Project requires on Work Items. A Form chooses only where they appear and how they are labelled.
_Avoid_: Locked field, mandatory field

**Subject**:
The short line that names a Work Item, such as "Lighting Fixtures". A System Field.
_Avoid_: Title, name

**Option List**:
A managed list of choices with up to three levels (list, sub-list, sub-sub-list), kept in one place and used by Form fields. Changing it changes the choices in every Form that uses it; an option removed later stays on Work Items that already chose it.
_Avoid_: List (on its own), dropdown, lookup

**Saved Field**:
A field set up once (labels, type, rules, Option List) and kept in the Field Library, so it can be inserted into many Forms. Inserting copies its settings into the Form.
_Avoid_: Field template, reusable field

**Field Library**:
The part of a Library that holds Saved Fields and Option Lists.
_Avoid_: Field management (the screen, not the thing)

**Library**:
A Company's own collection of Forms, its Field Library, its Trade and Scope lists, and its Workflows, Screens and Work Item Types, built or copied. A Project copies a Company's Trade and Scope lists when it is set up, and takes later changes only when its Project Admin pulls them in. A Project takes its Forms, Workflows and Screens from the Rabaed Defaults or from any of its Participants' Libraries, as the Project Admin chooses. Taking or copying one always makes an independent copy that keeps no link to the original (ADR 0016): later changes to the original never reach it.
_Avoid_: Template library, catalogue

**Company default**:
A Library Form, Workflow or Screen that its Company marks as the one to start from for a Work Item Type. A Project the Company creates starts from its Company defaults, Type by Type, else from the Rabaed Defaults. Companies that join the Project use the Project's copies; an exception for one joining Company's items is only set up on purpose.
_Avoid_: Company template, preset

**Workflow**:
The versioned graph of Steps and Transitions, drawn in the visual workflow builder, that a Work Item passes through. A Work Item stays on the Workflow version it started with. A Project runs its own copy for each Work Item Type, sometimes a different one for one raising Participant; everyone on the Project can read its map (ADR 0016).

**Version**:
A published, unchangeable edition of a Form, a Workflow, a Screen or a Numbering Pattern. A Work Item stays on the Versions it started with (its Workflow Version pins the Screen Versions it uses; its number keeps the pattern it was numbered under); later Versions apply only to new Work Items.
_Avoid_: Revision (reserved for Work Items), edition

**Change Note**:
What the author writes when publishing a Workflow Version: what changed and why. Required in the builder's publish dialog, kept with the Version and shown in its Versions history to the Workflow's authors only (RP-555).
_Avoid_: release note, changelog

**Stage**:
A named phase that shows where a Work Item is overall. The Submittals' Rabaed Defaults, in their order: Draft, Internal Review, Revise & Resubmit, Pending Approval, Approved, Rejected, Cancelled. Each Module has one shared set of Stages (Rabaed Defaults the Project can rename or extend), and every Workflow places its Steps into them; a Stage can hold several Steps, such as Internal Review's Contractor Engineer and Contractor PM. Stages are the Kanban columns, in their order. The Draft column, first, is shown only to a Member who may raise a Work Item Type of that Module on the Project, and holds only their own Participant's Drafts, by Subject; anyone else, such as a Consultant, has no Draft column. A Participant sees its own Steps inside a Stage, with their counts; other Participants see the Stage only.
_Avoid_: Status, state, phase

**Step**:
One point in a Workflow where a Work Item waits for a person or Step Pool to act, such as "Contractor Project Manager review". A Step belongs to one Stage.
_Avoid_: Node, task, state

**Draft**:
A Work Item that has never been sent: it sits at its Workflow's Draft Step, in the Draft Stage, with no Document Number and no Step Age. Only its holder edits it; by the Draft Step's setting, the rest of the author's Company reads it, or nobody but the author. Other Companies never see it. A Return never makes an item a Draft again: it stays in Internal Review.

**Transition**:
A move of a Work Item from one Step to another, shown as a button whose label the Workflow sets, such as "Send for Review", "Request More Information" or "Submit". Each Transition has its own Action Form and notifications.
_Avoid_: Action, button

**Action Form**:
The pop-up form a Member fills in when taking a Transition, such as choosing a Review Code, writing a reason or an Internal Note, attaching files, or, with Code B, writing the reviewer's Comments, each of which becomes its own Comment in the Snag List. Its fields come from the Screen the Transition names. For a Participant other than the raiser it is the reply: where it answers, since it never edits the Form.
_Avoid_: Dialog, modal

**Screen**:
A named, reusable, versioned set of fields and checklists, with the ones that are required, that a Transition shows as its Action Form, such as the Consultant Engineer's verification. A Project keeps its Screens in Project Settings, edited by its Project Admins and copied from the Rabaed Default Screens; a Company keeps them in its Library. A published Workflow Version pins the Screen Versions it uses, so editing a Screen never changes a running Work Item.
_Avoid_: Template (on its own), form (for the pop-up)

**Submit**:
The Transition that hands a Work Item from one Participant to another, such as from the Contractor to the Consultant.

**Return**:
A Transition that sends a Work Item back to an earlier step within the same Participant, such as a Contractor manager asking their engineer for more information.
_Avoid_: Reject, RFI

**Send Back**:
A Transition that hands a Work Item back to the Participant that Submitted it, with a comment and no Review Code. It stays the same item with the same Document Number, and carries on when that Participant Submits it again. That Participant only replies with a comment, unless the Workflow lets the Step it lands on edit the Form, as a Site Report's does; others see its changes only once it is Submitted again. Unlike Code C, it neither closes the item nor starts a Revision. A Workflow may offer it; the Rabaed Default submittal Workflows don't, and use Code C instead.
_Avoid_: Return (which stays inside one Participant), RFI, Reject

**Creation Date**:
The date a Work Item first left Draft (for a MAR, when the engineer sends it to their PM). It is not when the item got its Document Number, which comes at the first Submit. Only the raiser's Participant sees it; other Companies see the Submission Date. When a Draft was first started is kept for audit, even if the Draft is cancelled or discarded. Once the item has left Draft, that time is shown to nobody, in any form; while it is still a Draft, the Members working on it see each other's saves as they happen.

**Submission Date**:
The date a Work Item was first Submitted out of its raiser's Participant, such as from the Contractor to the Consultant. It is empty until then, a later Submit doesn't change it, and each Revision has its own. Other Companies see a Work Item from its Submission Date: before it, the item is the raiser's own work.

**Step Age**:
How many weeks a Work Item has sat at its current step (1, 2, 3, 4+), shown as dots and sent in a periodic ageing report. Inside the Company holding the item it counts from the current Step; every other Company sees it counted from when the item reached that Company. Rabaed shows age only; it sets no due dates or SLAs.
_Avoid_: Overdue, SLA, deadline

**Vacancy**:
A Workflow step held by a Participant that was withdrawn from the Project. It passes to the replacement Participant's Step Pool: the one active Participant in the withdrawn Participant's Project Role, of another Company, whose Visibility covers the Work Item. While none covers it, or two or more do, the step stays a Vacancy. The withdrawn Company, invited again in the same role, is not its replacement (ADR 0028; decided 2026-11-09, RP-1262 comment 15760). A Member never leaves a Vacancy: their Steps are handed over first (Handover).
_Avoid_: Orphaned task, unassigned

**Handover**:
Giving each open Step a Member holds, their Drafts included, to another Member of that Step's Step Pool, before the Member is deactivated, removed from the Project, or leaves the Step Pool through a change of Position or Visibility. The change waits until every Step has a new holder, so a Step is never left without one.
_Avoid_: Reassignment (on its own), vacancy (for a Member)

**Submittal Register Import**:
Uploading a Participant's list of submittals (as a spreadsheet now, later as a PDF read by an AI agent) and mapping each row to a Work Item Type, a Trade and optional fields, which creates Draft Work Items, optionally grouped into new or still-Open Packages. Rows with errors are left out and can be downloaded to fix and import again. Each import is kept with exactly what it created, for anyone to check. An import is either a plan, whose rows become Drafts with no number (a submittal still under review on paper starts again this way), or history, whose rows become Paper or Legacy Submittals, closed with their own numbers and Codes.
_Avoid_: Bulk upload, migration

**Origin**:
Where a submittal came from: Rabaed (made here), Paper (brought in from paper records) or Legacy (brought in from another system). It is not the submittal's Work Item Type.

**Paper Submittal**:
A submittal finished before the Project used Rabaed, brought in from paper by a history import with its Document Number, Subject, Work Item Type, Trade and Issued Code. It never went through a Workflow. Members see it only with the View Paper Submittals Function Permission, and only where their Company would have seen it had it been Submitted in Rabaed.
_Avoid_: Historical submittal, migrated item

**Legacy Submittal**:
Like a Paper Submittal, but brought in from another system.
_Avoid_: Historical submittal, migrated item

**Step Pool**:
The group of Members who can pick up a Workflow step, such as all Consultant engineers on the Work Item's Trade. One of them picks it up, unless the step already has a holder: the Member it came back to, the one picked with "Assign to", or the pool's only Member, who holds it at once.
_Avoid_: Queue, group inbox

**Pick up**:
Taking a Work Item waiting in one's Step Pool, so that one holds its Step and it leaves the other pool Members' Need My Action. "Return to pool" undoes it, offered only while the pool has more than one Member.
_Avoid_: Claim (that is a request for payment), take from the pool, assign to myself

**Need My Action**:
A toggle on a Project's views that keeps only the Work Items waiting on the viewer: Steps they hold, and Steps in their Step Pool that nobody has picked up yet. Their own Drafts stay in view but are never counted, since nobody is waiting on them. Each Project card shows the count.
_Avoid_: Assigned to me, My tasks, Inbox

**Watch**:
A Member's choice to be told what happens on one Work Item they can see, and on its later Revisions. Its raiser and the Member who Submitted it watch it from the start; anyone can stop. Nobody sees who else watches an item.
_Avoid_: Follow, Subscribe

**Rabaed Default**:
The Forms, Workflows, Screens and Work Item Types that Rabaed supplies ready-made, which Companies can use or copy into their own. A Project starts from them for each Work Item Type its creating Company has no Company default for.
_Avoid_: System template, built-in

**Review Code**:
The formal outcome of reviewing a Work Item such as a submittal or an inspection: A (Approved), B (Approved with Comments), C (Revise and Resubmit) or D (Rejected). Every code closes the Work Item; with B, its Comments continue in the Snag List.
_Avoid_: Status, result

**Outcome**:
How a Work Item ends, set by the Transition that closes it: a Review Code, or another outcome its Work Item Type defines, such as Approved or Rejected. Each outcome is positive or negative, and some lead to more work: Comments in the Snag List with Code B, a Revision with Code C, a replacement with Code D.
_Avoid_: Status, result

**Recommended Code**:
A Review Code a reviewer proposes to the next reviewer: inside the Consultant, for information, and the next reviewer can accept it, override it, or send it back; to the Owner, where the Workflow ends with the Owner's review, the Owner confirms it, which issues it, or Sends the item Back to the Consultant. Nobody else sees a Recommended Code. On an inspection, the Consultant Engineer recommends one to the Consultant Manager.
_Avoid_: Draft code, proposed status

**Issued Code**:
The Review Code given at the Workflow's final review step, which is the one that counts and appears on the Documental Record. Which step is final depends on the Workflow (e.g. the Consultant manager, or the Owner confirming the Consultant's Recommended Code).
_Avoid_: Final status

**Remarks**:
The shared text the Consultant writes with a Review Code, a field of the Code Transitions' Action Form: optional with A, required with C. Unlike an Internal Note, everyone who can see the Work Item reads it, in the item's history. The raiser's shared text with its Submit is the Cover Note.
_Avoid_: Comments (reserved for the Snag List), note, recommendation (too close to Recommended Code), highlights

**Revision**:
A resubmission of a Work Item that ended with Code C, such as a re-inspection: a new Work Item, started as a Draft from the latest one, that keeps the same number with a revision suffix (MS-003 → MS-003 Rev 1) and is linked to the one before it. The first submission has no suffix. The earlier one stays closed at Code C, and anyone who sees a Revision can switch to the earlier ones they may see.
_Avoid_: Version (reserved for Forms, Workflows, Screens and Numbering Patterns), resubmittal

**Document Number**:
The identifier a Work Item gets at its first Submit out of its raiser's Participant (e.g. TWR-MAR-CCM-0001), built from the Project's Numbering Pattern; numbers are never reused. Until then it has none. An item another Company's review raises, such as a Code B Comment or a Snag from a failed check item, gets its number when it is created, and an item whose Workflow has no Submit gets it when it first leaves Draft. A Revision keeps the number of the one before it, with its revision suffix, which it gets at its own first Submit.
_Avoid_: ID, reference number

**Numbering Pattern**:
How a Project builds its Document Numbers: up to six segments (Project, Work Item Type, Trade, Participant Code, Location level, fixed text), a separator and a sequence, with the segments the sequence counts separately for. One per Project, optionally a Custom pattern per Work Item Type. Set by the Project Admin or a Rabaed Engineer; a change applies only to Work Items numbered after it.
_Avoid_: Numbering scheme, format

**Participant Code**:
The short code (2–6 letters or digits) that stands for a Participant in that Project's Document Numbers, such as CCM; until it is set, the Participant's order on the Project (01, 02…). Set by the Project Admin, and fixed once a number uses it.
_Avoid_: Company code, contractor code

**Package**:
A named group of submittals, numbered in sequence per Project and owning Participant (PKG-001; each Participant counts its own, as Document Numbers do, so a number never reveals how many Packages another Company holds), that a Participant (usually the Contractor) puts together to follow one piece of work (e.g. bathrooms), from its Drafts or straight from a Submittal Register Import. It has no Workflow of its own: the Participant Submits the Package once, which Submits its submittals, and from then on each follows its own Workflow to its own Review Code, while the Package shows their progress. While it is Open, submittals can be added and removed; once any is Submitted, they can still be added (even when it is Done) but never removed, and Revisions and replacements join it by themselves; Comments raised from its submittals show in it for information but are not part of it. It is Open until Submitted, then In Progress, and Done (not Closed) once every latest submittal in it has closed at Code A, B or D (a Code C waits for its Revision); a later replacement, or a submittal added to it, puts it back In Progress.
_Avoid_: bundle, batch, transmittal

**Approved Supplier List**:
A Project's register of suppliers and manufacturers that may be used, per Trade: a Supplier Approval Request closed at Code A or B adds its supplier, and a Project Admin can add one by hand or withdraw one. A Material Approval Request chooses its supplier from it; every Participant sees who is on it, and the submittal that put them there only a Member who already sees that submittal.
_Avoid_: Vendor list, AVL

**Chat**:
The discussion thread on a Work Item, visible to every Participant who can see the Work Item, for talking without moving it between Steps. Messages cannot be edited or deleted.
_Avoid_: Comments (reserved for the Snag List), messages

**Internal Communication**:
The part of a Work Item's history (Internal Notes, Step changes, Returns, approvals) that happens inside one Participant and is visible only to that Participant. Other Participants see only the Transitions between Participants, such as Submit and the Issued Code.
_Avoid_: Private log

**Internal Note**:
Free text a Member writes in the Action Form when taking a Transition, recorded with it in Internal Communication. It is never posted on its own, and it stays inside the writer's Participant even when the Transition goes to another Participant. Text meant for the other side goes in the Cover Note (with a Submit) or the Remarks (with a Code).
_Avoid_: Note, remark (shared text written with a Code is Remarks), comment

**Cover Note**:
Optional shared text ("ملاحظة الإحالة") the raiser writes in its Submit's Action Form, next to the Internal Note, such as what the submittal covers. Everyone who sees the Work Item from the Submit on reads it, in the item's history. Not Remarks, which the Consultant writes with a Code, and not an Internal Note, which stays inside the writer's Participant.
_Avoid_: Remark, comment, transmittal letter, covering letter

**Activity Feed**:
The Project-level log of what happened across the Project, filtered by each viewer's Visibility and Internal Communication rules.
_Avoid_: Activity (reserved for the Schedule), audit log

### Files and signing

**Document**:
A file attached to a Work Item.
_Avoid_: Attachment, file

**File Version**:
An earlier copy of a free file in the Files Module, kept when a new copy is uploaded. Documents attached to a submitted Work Item are frozen and have no File Versions.
_Avoid_: Revision, Drawing Revision

**Signature**:
A Member's handwritten signature, drawn, typed or uploaded in their profile, and applied, together with who acted and when, every time they take a Transition on a Work Item; the Documental Record shows the Signature of everyone who acted on the item's path (ADR 0017). A Member without one cannot take Transitions. A new Signature never changes records already made. There is no separate signing step: confirming a Transition applies it.
_Avoid_: Stamp, initials, e-signature

**Stamp**:
A Company's official stamp, uploaded to its Company profile by its Authorized Person beside its logo. The Documental Record prints the Stamp of every Company whose Members acted on the item. While a Company has no Stamp, none of its Members can take Transitions, as a paper submittal without its stamp isn't processed (ADR 0023).
_Avoid_: Seal (the record's digital seal), company signature

**Documental Record**:
The sealed PDF produced when a Work Item closes, whatever its outcome (approved, issued, Code C or D, Cancelled): its Form content, the shared replies and Remarks, the Signature of everyone who acted on its path with their Companies' Stamps, and its Documents as an appendix, in one file nobody can change without it showing (ADR 0023). It is made from the item's Record Data. Internal Communication and Chat are left out. Everyone who can see the closed item may download it, and Signatory Access keeps it for those who signed. It is printed in Arabic, English or both, as the Project's settings choose.
_Avoid_: Output, report, printout

**Record Data**:
The data file written when a Work Item closes, holding exactly what its Documental Record prints and nothing more. The record is made from it and carries it inside, and can be made again from it; it never changes.
_Avoid_: Transaction file, data dump

**Verification Code**:
The code printed on a Documental Record, under its QR and in its footer, that opens the record's public verification page: whether it is genuine, its Document Number, Subject, Project, outcome, date and signers, and a check of a copy against the original. Typing it needs the Document Number too.
_Avoid_: Reference number, serial

**Working Copy**:
A PDF of a Work Item that isn't closed, made on request for anyone who can see it: the item as shared, Companies named but not their people, no Signatures, no Verification Code, unsealed, and watermarked with the Project's text ("Not Final / غير نهائي" unless the Project Admin changes it).
_Avoid_: Draft (an item never sent), print copy

**Disclaimer**:
Fixed text a Form carries, in Arabic and English, printed at the end of every Documental Record made with it. Rabaed Defaults come with one; a Company may change it in its own Forms.
_Avoid_: Footer note, legal note

**PDF Template**:
The one Rabaed layout every Documental Record and Working Copy is printed with. What differs between Work Item Types is their Forms' fields, never the layout.
_Avoid_: Print template, report format

**Signatory Access**:
The permanent right of every Member who signed a Work Item to see the Project's name and open the Documental Records they signed, even after removal from the Project or its closure. The Company keeps the same right, through its Authorized Person, for everything its Members signed.
_Avoid_: Legacy access, archive access

### Drawings

**Drawing**:
A controlled design file (of any file type) in the Drawings Module that keeps every Drawing Revision uploaded for it. Drawings are reviewed through drawing-submittal Work Items; approved Drawing Revisions become current in the register.
_Avoid_: Plan, sheet, document

**Drawing Revision**:
One uploaded issue of a Drawing; the newest is current and earlier ones are kept. Two Drawing Revisions can be overlaid to see exactly what changed.
_Avoid_: Version, Revision (reserved for Work Items)

**Markup**:
An annotation a reviewer places on a spot of a Drawing Revision. Every open Markup must be answered (fixed, or replied to) before the next revision can be resubmitted; Markups carry over to the next Drawing Revision, and open ones become Comments on Code B.
_Avoid_: Redline, annotation, comment (reserved for the Snag List)

### Modules

**Project Module**:
The part of Rabaed for running Projects.

**Schedule Module**:
The Project tab for planning and tracking the programme of works. To be designed in its own session.

**Tendering Module**:
The part of Rabaed where a project's specs and BOQ are put out to tender. The award creates the Project, onboards the winner, and carries over the specs, BOQ and required submittals. Not designed yet.

**Financial Module**:
The part of Rabaed that holds a Project's BOQ, Claims, invoices and payments, synced with the Company's invoicing system (e.g. Oracle, SAP). Not designed yet.

**BOQ**:
The Bill of Quantities: the priced list of every item of work in a Project.
_Avoid_: POQ, price list

**Claim**:
A Contractor's request for payment for quantities done, built from the BOQ quantities recorded on passed WIRs. Only this: taking a Step from one's Step Pool is Pick up.
_Avoid_: Invoice (that belongs to the invoicing system), payment application

**Executive Report**:
A high-level periodic report for management meetings: schedule milestones against target, claimed against plan, and spend against budget.
_Avoid_: Management summary

### Operations

**Rabaed Admin**:
The portal where Rabaed Engineers onboard and support Companies and Members. It is separate from the app Companies use: its own address, its own sign-in with a one-time code, and never served by the same system as the customer app.
_Avoid_: Back office, super admin

**Instance**:
One independent deployment of Rabaed: the standard one hosted outside Saudi Arabia, or the premium one hosted inside it. Each Project lives on the Instance its Owner requires; its Companies and Members are onboarded on that Instance, separately from any account on the other. Data is never migrated between Instances.
_Avoid_: Region, tenant, environment

**Rabaed Engineer**:
A Rabaed staff member who uses Rabaed Admin. Not a Member of any Company. May reassign or reset a stuck step but never makes a decision in a Workflow, and never moves a Work Item to another Workflow version.
