# NJ Hitz site administration

`/admin` is a responsive staff-only dashboard. Its HTML shell is public, as with the existing management page, but every summary/read and roster mutation requires a Firebase token validated by `actorV2_` and the existing `ADMIN_EMAILS` allowlist. Sign-in alone grants no access. No new accounts, roles, permissions, paid services, or database are required.

## Roster management

The original `data/teams.json` supplies the initial five teams / 54 players. The first admin publication appends a normalized, versioned snapshot to `SiteRosterEvents` in the existing profile workbook. Subsequent publications append further revisions with the authenticated actor and timestamp. No original roster files, historical season archives, profile source rows, ownership records, or profile events are overwritten.

Admins can add/edit teams, their season, level, class range, coaches, USA Softball team ID, and GameChanger team ID. Player controls support name, jersey number, positions, graduation year, photo filename, GameChanger player GUID, adding, moving, and removing roster entries. Existing slugs remain read-only in the editor, preserving links and QR codes. New slugs must be unique across the current roster. Duplicate jersey numbers are allowed (they already occur).

Apply edit modifies the in-browser working copy. Publish roster changes validates the full snapshot on the backend and checks its revision under a script lock. A concurrent update rejects the stale publication and retains local edits until refresh. Removing a player removes roster membership only; event history and old source rows remain. Empty teams can be removed after moving/removing members.

`publicRoster` exposes only the explicitly validated public roster schema, never ownership, private profile fields, summaries, or event history. Teams and profiles use this feed with a six-second timeout and the original GitHub JSON as an availability fallback; an outage may therefore temporarily display the original roster. Archived seasons continue using their original JSON. Profile display identity (name, number, current team, class, configured photo) follows the roster; profile positions retain the existing moderated values, using roster positions when no profile positions exist. New roster-only players can open the existing claim/profile-management workflow without requiring manual source-sheet creation.

## Recruitment readiness

The dashboard loads active source profiles and profile events once per refresh, then joins by stable slug to every current roster member, including players without an intake submission. It shows published completeness, latest draft/pending completeness, outstanding reviews, approved owner email addresses, pending claimant email addresses, and a missing-information checklist. Approved ownership means an active access grant; a pending request or a revoked grant does not count. Ownership rows link to the existing management page for relationship verification and reviews.

This is information completeness, not an assessment of talent, academic qualification, or recruiting eligibility. All information items have equal weight; sections show their own filled/total counts. Identity includes 10 items, academics 5, bio/recruiting 4, measurables 4, video 1, batting statistics 10, plus 6 pitching statistics for players identified as pitchers. A player does not need to disclose a public phone to complete a profile. Placeholders such as N/A, none, unknown, TBD, and dashes do not count; real numeric zero does count. Readiness is based on the existence of entered values, not verification of every linked resource or claim. A photo filename counts as a supplied photo; file availability is not tested.

Latest dated imported batting/pitching seasons supply their respective metrics; legacy values apply when there is no imported applicable season. One video link or clip satisfies the video item. Multiple videos do not inflate the score. Removed statistics/videos are excluded. A working score uses the latest saved draft or pending submission and relevant staged statistics/videos/removals; an unsaved browser edit is not counted. Stale working versions are labeled. Published completeness never includes unpublished family content. Leah is assessed using the same checklist rather than being assigned an artificial 100% benchmark.

## Deployment

Concatenate these scripts into the existing Apps Script Code.gs in this order:

1. scripts/gc-stats-v2.js
2. backend/profile-v2/Core.js
3. backend/profile-v2/AdminCore.js
4. backend/profile-v2/Admin.js
5. backend/profile-v2/RecruitingContact.js
6. backend/profile-v2/Service.js
7. backend/profile-v2/TryoutRegistration.js
8. backend/profile-v2/SiteContact.js

Save and update the existing web-app deployment version, keeping the current deployment URL, execute-as identity, anonymous access setting, manifest scopes, private properties, and existing notification trigger. No setup function is needed: the roster log is created on the first authorized publication. Publish the repository frontend after the backend, then verify staff access and a non-admin rejection. No real roster edits, claim approvals, or test emails are needed to verify initial loading.

Node regression check: `node --test tests/*.test.cjs`.
