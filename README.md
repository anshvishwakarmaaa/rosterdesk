# RosterDesk
AI internship assessment by Ansh Vishwakarma.

## Reviewer deployment
The Render Blueprint in render.yaml starts a free shared Node web service. The server initializes fictional sample data automatically. Everyone using that URL shares one editable demo workspace. Free hosting uses ephemeral storage, so changes can disappear after restarts or redeploys.

A monthly workforce planner for a multi-brand operations team. Open dist/index.html to run the browser-local demo. With Node.js installed, run `node server.js` and visit http://localhost:8080 for a shared workspace. Run `node test.js` for scheduling regression checks. No package install or API key is needed.

## Deployment and storage
Serve dist on a static web host for a reviewer demo. Each browser retains its own changes. For shared planning run the Node server on a host with a persistent disk. PORT defaults to 8080 and DATA_DIR defaults to data beside server.js. Protect shared deployments with an authentication proxy and back up workspace.json. The server uses atomic replacement and version checks to reject stale edits. Run one server process per data directory.

## Approach and assessment questions
1. Employees belong to pods. A pod has a lead. Each coverage rule represents a brand, process and shift, and employees have a configurable list of eligible rules. Fictional seed data contains 30 employees, 25 brands and three pods. Twenty brands have a single primary employee. One also has a cross-brand relief allocation.
2. For each day derive demand from the rule's operating calendar, then apply weekday minimums on open days. In each AM/PM shift, create one position per required person. Match eligible, available employees to positions using augmenting paths. Try scarce positions first and prefer employees without a day-off preference conflict. Maximum coverage takes priority. Preferences are a tie-break heuristic. The validator independently recomputes availability, eligibility, overlaps and staffing counts.
3. A dedicated employee can handle one AM process and another PM process. Multi-person teams may split duties or share a process with demand above one. Every person can fill at most one position per half-day. No hourly or overnight shifts are assumed.
4. Recording leave immediately invalidates affected assignments and exposes their shortages. Regeneration reallocates eligible, available employees. An uncovered shift stays visible when no substitute exists.
5. Hard conflicts and staffing shortages appear in Conflicts. Soft day-off preferences also appear there as warnings. A double-booked person counts toward neither conflicting assignment until the manager resolves the overlap. An operating holiday is distinct from a person's approved absence.
6. Generation, validation and coverage totals are automatic. Managers own rules, eligible assignments, absences and overrides. Editing a coverage cell pins its selections, including an intentionally empty assignment. Choose “Return this shift to automatic planning” to release it.
7. At twice the scale, profile generation and rendering independently. Cache daily validation, render only visible columns, and move shared records to a transactional database with indexed assignments and revision history.
8. With another week, prioritize role-based permissions, an audit trail and prioritized alternative repairs for shortages.

## Demo walkthrough (3–5 minutes)
Open December 2026. Compare Aster’s AM and PM coverage rules and the holiday on December 25 (the initial sample holiday is seeded in the first opened month; add December 25 if needed). Generate the roster and open Aster's December 1 AM cell. Note the employee assigned. Under Availability, record planned leave for that employee on December 1. Open Conflicts to see the affected shifts. Regenerate and check the Aster AM cell for the eligible relief worker, or an explained shortage if that worker is unavailable. Show the employee schedule and pod filter. Manually select a replacement and demonstrate that regeneration preserves the edit.
