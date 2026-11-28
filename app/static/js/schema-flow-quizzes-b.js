// Questions about import recovery, source pages, and indexing. Option arrays are
// shuffled when this module loads; the practice UI shuffles them again per page.
(() => {
  const bank = {
    'confluence-rate-limit': {
      basic: [
        ['Confluence responds with HTTP 429 during an import. What should the worker preserve?', 'The current space and pagination cursor', 'The current lease and attempt number', 'The previous access token ciphertext', 'The last successful page response', 'A rate limit delays this batch; it does not prove that its pages were processed, so the cursor stays at the last committed checkpoint.'],
        ['An owner checks why a crawl paused. Which stored state should explain the throttle?', 'The run status and retry count', 'The job status and lease deadline', 'The connection grant and token expiry', 'The prior batch cursor and page count', 'import_runs carries the business status and retry count; the job row separately carries claim timing.'],
        ['What does the worker do to the paired jobs row after a 429?', 'Release its lease and delay availability', 'Keep its lease until the next page', 'Mark it done and retain the cursor', 'Insert a second job for the same run', 'The job becomes pending with a future available_at so it can be claimed later.'],
        ['Which value can influence the wait after Confluence returns 429?', 'The response Retry-After header', 'The page version number', 'The source page modified time', 'The document chunk ordinal', 'Retry-After controls the delay, subject to the worker’s parsing and bounds; it is not a page checkpoint.'],
        ['Does HTTP 429 mean the user grant is invalid?', 'No; it is treated as a temporary rate limit', 'Yes; the grant is always quarantined', 'Yes; the connection is always deleted', 'No; the batch is marked complete', 'A rate limit is distinct from a 401 or 403 authorization failure.']
      ],
      medium: [
        ['Why is import_runs.cursor left unchanged when the job is delayed?', 'No successful batch has been committed', 'The cursor belongs only to connections', 'The next cursor is stored in jobs', 'The cursor is reset on every retry', 'Advancing it would skip pages that the worker did not save.'],
        ['Which pair of status changes best describes the wait?', 'Run rate_limited; job pending', 'Run completed; job done', 'Run pending; job failed', 'Run cancelled; job running', 'The run reports why progress stopped while the queue keeps the same job eligible after its delay.'],
        ['What is the role of jobs.available_at after a 429?', 'It postpones the next eligible claim', 'It records the last source modification', 'It limits viewer access to pages', 'It expires the browser session', 'The scheduler reads available_at to avoid immediately re-claiming the rate-limited job.'],
        ['Which operation should happen when the delayed job is claimed again?', 'Fetch from the saved space and cursor', 'Start from the next unvisited space', 'Create a fresh import_runs identity', 'Reuse the stale HTTP response body', 'The existing run checkpoint remains the source of truth for the next request.'],
        ['Why does the worker clear lease_until while waiting?', 'It no longer owns an active execution claim', 'It has completed the full import', 'It has revoked the connection grant', 'It has deleted all imported pages', 'The lease describes current claim ownership, not the eventual availability date.']
      ],
      hard: [
        ['A 429 arrives after the grant is refreshed. Which state can still change even though the page cursor does not?', 'Grant tokens and retry controls', 'Only the imported page version', 'Only the page outcome status', 'Only the active document chunks', 'Token refresh and rate-limit bookkeeping are separate from committing a page batch.'],
        ['What prevents a rate-limited response from silently skipping a page batch?', 'The checkpoint remains at its last committed cursor', 'The worker increments page IDs itself', 'The browser resends the import request', 'The index deactivates all old chunks', 'The worker resumes the same batch boundary rather than inferring that Confluence returned usable pages.'],
        ['A second worker sees the delayed job before available_at. What should its claim query do?', 'Treat the pending job as not yet due', 'Claim it because its lease is null', 'Cancel it because the run is rate_limited', 'Create a new job with a new ID', 'Pending work still must be due by available_at; clearing the lease alone does not make it runnable.'],
        ['Why is quarantining the connection wrong for an ordinary 429?', 'It would hide indexed evidence for a throttling event', 'It would speed up the next Retry-After claim', 'It would preserve the saved pagination cursor', 'It would prevent duplicate outcome records', 'Quarantine is for invalid authorization; throttling is handled by delayed retry.'],
        ['If the worker restarts during the delay, what makes recovery possible?', 'The run checkpoint and job availability are durable', 'The HTTP response remains in worker memory', 'The browser keeps the worker lease alive', 'The page title encodes the next cursor', 'Both cursor and next eligibility live in database rows, so process memory is not required.']
      ]
    },
    'transient-page-request-failure': {
      basic: [
        ['Which event follows the transient request-failure path?', 'A recoverable page-list request error', 'An HTTP 429 rate-limit response', 'An HTTP 403 permission rejection', 'One malformed page in a valid list', 'The worker uses this path for network or malformed page-list failures before committing a batch.'],
        ['A status screen reports repeated fetch failures. Which state should it read?', 'The run retry count', 'The job attempt count', 'The grant expiry time', 'The stored page version', 'The run tracks business retry progress; the job tracks queue availability and lease.'],
        ['How does the paired queue job remain retryable?', 'It returns to pending with a later available_at', 'It stays running with a longer lease', 'It becomes done with the same attempt', 'It is replaced by a new job ID', 'The same job is released and scheduled with backoff.'],
        ['What happens to the saved cursor on this failure path?', 'It stays at the last committed position', 'It advances to the next batch', 'It becomes the failed page ID', 'It always resets to the first space', 'A failed request cannot establish that the next page batch was stored.'],
        ['What helps the owner distinguish a request error from an idle queue?', 'The run’s saved last_error', 'The job’s next available_at', 'The run’s saved cursor', 'The connection’s grant_status', 'The run records a recoverable error while waiting for retry.']
      ],
      medium: [
        ['Why is jobs.attempts checked before recording a retry?', 'To reject writes from a superseded worker claim', 'To verify that the page version is newer', 'To identify the owner membership role', 'To determine how many chunks were embedded', 'An old worker must not overwrite a newer attempt’s status after its lease was reclaimed.'],
        ['What changes when several transient requests fail in succession?', 'Retry count and next available time increase', 'Page IDs and cloud IDs increase', 'Viewer role and connection owner change', 'Stored page versions are decremented', 'Backoff stretches the delay and the run tracks repeated failures.'],
        ['What is the correct relationship between the run and job during a retry wait?', 'Both remain durable under their original IDs', 'Both are deleted and recreated each time', 'The run is deleted while the job remains', 'The job is done while the run advances', 'The same paired records carry retry state across attempts.'],
        ['Why is a malformed page-list response different from one malformed page?', 'The batch cannot be safely checkpointed', 'It is always an OAuth permission failure', 'It proves the entire space is empty', 'It can be ignored after counting one failure', 'Per-page failures can be recorded individually; a bad list response undermines the batch boundary.'],
        ['Which table remains unchanged merely because the request failed?', 'imported_pages for the uncommitted batch', 'jobs for the claimed attempt', 'import_runs for the retry count', 'connections for its cloud ID', 'Without a valid page batch, no new imported page from that response is committed.']
      ],
      hard: [
        ['Worker A loses its lease and Worker B claims the job. What should A’s late failure handler do?', 'Fail its attempt guard without changing B’s work', 'Reset the run cursor for both workers', 'Mark B’s job failed immediately', 'Insert an outcome for each missing page', 'Attempt fencing prevents a stale worker from changing the current claim’s state.'],
        ['A network failure occurs after the previous batch committed cursor-2. Where does retry begin?', 'At cursor-2 on the same run', 'At the first page of the first space', 'At the next cursor guessed from time', 'At the newest stored page version', 'Only committed checkpoints are trusted; the failed request did not advance them.'],
        ['Why is an exponential delay useful here?', 'It limits repeated pressure during transient failure', 'It makes the grant active again automatically', 'It guarantees the next page will parse', 'It removes duplicate imported pages', 'Backoff controls retry pressure but does not itself repair an upstream failure.'],
        ['What distinguishes the fifth failure from an earlier transient failure?', 'It enters the terminal failed path', 'It advances the cursor before retrying', 'It deletes the selected schedule', 'It quarantines every active connection', 'The retry limit changes whether the paired run and job can be reclaimed automatically.'],
        ['If a retry transaction fails before commit, what state should a new worker rely on?', 'The previously committed run and job state', 'The failed worker’s local delay timer', 'The uncommitted last_error string', 'The latest HTTP response held in memory', 'Recovery uses durable database state, not a failed transaction or process memory.']
      ]
    },
    'exhaust-import-retries': {
      basic: [
        ['When does this flow mark an import failed?', 'After its fifth failed request attempt', 'After its first failed request attempt', 'After its fifth successful page batch', 'After a scan with one malformed page', 'The worker treats the fifth repeated request failure as terminal for automatic retries.'],
        ['An owner reopens run status after the retry limit. What should it show?', 'The import run is failed', 'The queue job is pending', 'The grant is invalid', 'The schedule is overdue', 'The import run’s business status becomes failed.'],
        ['What happens to the paired jobs row?', 'It becomes failed and releases its lease', 'It becomes pending with no delay', 'It becomes done after indexing pages', 'It is deleted with the connection', 'A terminal failure stops automatic queue claims for this job.'],
        ['What explains the terminal failure in the owner’s run view?', 'The run’s last_error text', 'The job’s available_at time', 'The run’s saved cursor', 'The connection’s grant_status', 'The run retains the latest failure description for status inspection.'],
        ['Does exhaustion by itself delete already imported pages?', 'No; existing source rows are retained', 'Yes; every page row is deleted', 'Yes; only active chunks are deleted', 'No; it completes the next schedule', 'Failing a request stops the run; it does not interpret missing pages as removals.']
      ],
      medium: [
        ['Why is the saved cursor not advanced on the terminal attempt?', 'The failed request did not commit new pages', 'Failed status requires a null cursor', 'A new job will infer the cursor later', 'The source page ID replaces the cursor', 'The last committed checkpoint remains useful for diagnosis and manual retry handling.'],
        ['What changes between failure four and failure five?', 'Automatic retry becomes terminal', 'The connection owner changes', 'All outcomes switch to imported', 'The source version is republished', 'The retry threshold controls whether a pending job is scheduled or closed.'],
        ['How can an owner start another attempt after exhaustion?', 'Use the retry action on the same run', 'Wait for the failed job to be claimed', 'Change a document chunk ordinal', 'Open the source page in the browser', 'Manual retry resets the run’s checkpoint and makes the paired job pending again.'],
        ['Why does the worker clear lease_until on terminal failure?', 'No worker should retain an active claim', 'The grant expires at the same moment', 'The next cursor is already known', 'The schedule must run immediately', 'The lease is execution ownership, separate from the durable failed status.'],
        ['What should a status screen show after exhaustion?', 'Failed run, fifth retry, and last error', 'Completed run and zero failed pages', 'Invalid grant and deleted connection', 'Pending run and an immediate job', 'These fields explain that automatic attempts stopped at the retry limit.']
      ],
      hard: [
        ['Why must terminal failure check the current job attempt?', 'A stale worker must not fail a newer claim', 'A page version must match the job ID', 'The owner must renew their browser session', 'A schedule must be due before failure', 'Attempt fencing applies to both retry and terminal updates.'],
        ['A run has prior imported outcomes but the final request fails five times. What is unsafe to infer?', 'That unseen source pages were removed', 'That prior imported rows remain stored', 'That the run is now failed', 'That the job lease was released', 'A failed scan is incomplete evidence for missing-page reconciliation.'],
        ['What happens if the terminal update transaction rolls back?', 'The previous committed retry state remains', 'The run must still read as failed', 'The connection is automatically deleted', 'The cursor advances despite rollback', 'Run and job terminal changes are only authoritative after commit.'],
        ['Why is jobs.status=failed needed alongside import_runs.status=failed?', 'The queue must stop claiming terminal work', 'The browser needs a second page count', 'The source body needs new encryption', 'The version must become inactive', 'The run describes business failure; the job status controls worker eligibility.'],
        ['What distinguishes exhaustion from a revoked grant?', 'One stops retries; the other invalidates access', 'Both stop retries and preserve active access', 'Both invalidate access and delete the grant', 'Both end the run but keep chunks active', 'A transient request failure does not prove that OAuth permission was revoked.']
      ]
    },
    'cancel-an-active-import': {
      basic: [
        ['Who may request cancellation of an active import?', 'A workspace owner', 'Any viewer of the page', 'The Confluence page author', 'A worker with a live lease', 'The application checks owner role for this control action.'],
        ['An owner cancels mid-crawl. What durable status should the run report?', 'Cancelled, while its job is done', 'Pending, while its job is running', 'Completed, while its job is pending', 'Rate limited, while its job is done', 'Cancellation belongs to the import run; the paired job is closed as done.'],
        ['How is the paired queue job closed?', 'Set done and clear its lease', 'Set pending and delay availability', 'Set failed and clear its lease', 'Keep running until the fetch returns', 'Closing the job prevents another claim while its lease is released.'],
        ['Does cancelling the run delete its already imported pages?', 'No; prior committed pages remain', 'Yes; all page versions are removed', 'Yes; only source HTML is removed', 'No; it marks them all as missing', 'Cancellation stops future progress and does not perform a clean-scan removal.'],
        ['What does the browser receive after a successful cancel request?', 'The updated run status', 'A refreshed job lease time', 'The latest page outcome only', 'The previous cursor only', 'The endpoint returns the run view with cancelled status.']
      ],
      medium: [
        ['Why are import_runs and jobs updated together?', 'Business progress and claim eligibility must agree', 'Both rows contain encrypted page bodies', 'Both rows own viewer chat history', 'Both rows store source version hashes', 'A cancelled run should not leave a runnable paired job.'],
        ['What should an in-flight worker check after its HTTP response arrives?', 'That run and attempt are still current', 'That the browser remains on the data tab', 'That the source page title is unchanged', 'That the last schedule is still due', 'The worker rechecks database state before committing pages fetched before cancellation.'],
        ['Why is cancellation different from a failed page outcome?', 'It stops the whole run by owner request', 'It marks only one malformed page', 'It hides one retrieved citation', 'It rotates the Atlassian grant', 'A per-page failure can coexist with continued crawling; cancellation halts the job.'],
        ['What happens to the saved run cursor when cancellation is recorded?', 'It remains a record of prior progress', 'It is always reset to the first space', 'It becomes the current job attempt', 'It is deleted with the connection', 'Cancel updates status and queue state, not the committed pagination checkpoint.'],
        ['What prevents a cancelled run from resuming on an old lease?', 'The worker checks run status before writing', 'The old HTTP response includes a cancel flag', 'The page title changes on cancellation', 'The browser sends another page request', 'The post-fetch lock and status guard prevent stale work from committing.']
      ],
      hard: [
        ['Cancellation occurs while Worker A is outside the database fetching a page. Which result is expected?', 'A cannot commit after the cancellation guard', 'A must commit because the HTTP call began', 'A creates a replacement import run', 'A deletes every previously stored page', 'External work is not a commit; the worker checks current run and claim state again.'],
        ['What if the job lease expires just before the owner cancels?', 'Cancellation still closes the paired job', 'A new claim makes cancellation impossible', 'The run becomes completed automatically', 'The connection is quarantined automatically', 'The owner action updates the run and job regardless of whether a lease remains valid.'],
        ['Why does cancellation avoid missing-page reconciliation?', 'It has not proven a complete clean scan', 'It has removed the viewer’s grant', 'It has counted all pages as imported', 'It has advanced the scheduled run time', 'An incomplete crawl cannot establish which old pages truly disappeared.'],
        ['Can the owner retry the same cancelled run through the retry route?', 'Yes; the retry route accepts cancelled runs', 'No; only failed runs can be retried', 'Yes; it resumes the old cursor unchanged', 'No; a new connection is mandatory', 'The manual retry route resets checkpoints for eligible failed, partial, or cancelled runs.'],
        ['What does clearing the job lease accomplish at cancellation?', 'It removes worker ownership without making work pending', 'It immediately schedules the next page batch', 'It refreshes the source access token', 'It deletes the imported page outcomes', 'The job is done, so a null lease records no active claim and does not make it runnable.']
      ]
    },
    'retry-a-failed-import': {
      basic: [
        ['What does a manual retry do with the import run ID?', 'Reuses the existing run ID', 'Creates a new run ID for the site', 'Rotates the run ID but keeps its job', 'Keeps the run ID but creates a new job', 'The retry endpoint resets the same run and paired job rather than making a duplicate crawl.'],
        ['Where does the retried crawl begin?', 'At the first selected space with no cursor', 'At the saved cursor from the failure', 'At the newest imported page version', 'At the next scheduled run deadline', 'Manual retry resets space_index to zero and cursor to null.'],
        ['After manual retry, what makes the same job eligible for a worker?', 'Pending status and immediate availability', 'Running status and a renewed lease', 'Done status and a saved cursor', 'Failed status and a later schedule', 'The paired job returns to pending and its available_at is set to now.'],
        ['What happens to retry_count during manual retry?', 'It resets to zero failures', 'It keeps its terminal value', 'It becomes the page count', 'It becomes the attempt number', 'The run’s recoverable-failure counter is reset for the new crawl.'],
        ['Does manual retry erase already imported page rows?', 'No; it leaves source rows in place', 'Yes; it deletes all source rows first', 'Yes; it deletes only newer versions', 'No; it marks all pages removed', 'The retry operation changes control state, not previously committed page content.']
      ],
      medium: [
        ['Which run statuses can the owner retry through this route?', 'Failed, partial, or cancelled', 'Pending, running, or rate limited', 'Completed, pending, or running', 'Any status with a saved cursor', 'The route permits terminal or interrupted runs, not an active crawl.'],
        ['Why are old import_page_outcomes important on a same-run retry?', 'They may remain until reobserved and overwritten', 'They are always deleted before the first claim', 'They become the new pagination cursor', 'They are converted into removed_pages rows', 'The retry code resets run controls but does not clear its per-page outcome table.'],
        ['What happens to jobs.available_at on manual retry?', 'It becomes immediately due', 'It waits for the old backoff delay', 'It moves to the next schedule time', 'It equals the prior page version time', 'The owner action requeues the same job for prompt claiming.'],
        ['How is a previous last_error treated?', 'It is cleared on the run', 'It is copied to every page row', 'It becomes the new job key', 'It is kept as the current failure', 'The retry reset removes the old run-level error before another attempt.'],
        ['Why does imported_pages use a version-aware upsert during retry?', 'Repeated fetches should not downgrade newer source data', 'The worker must always create a duplicate page row', 'Page versions determine the next job attempt', 'Older HTML should replace a newer active index', 'Replaying the crawl can revisit pages, so stale responses must not overwrite newer stored versions.']
      ],
      hard: [
        ['A retry clears cursor but retains old outcomes. What subtle risk follows?', 'Unrevisited outcomes can distort counts or reconciliation', 'The job cannot be claimed because its ID changed', 'The grant is automatically marked invalid', 'The connection must be deleted before crawling', 'The same run’s outcome rows can survive the checkpoint reset unless a new observation overwrites them.'],
        ['Why does a new worker claim increment jobs.attempts after manual retry?', 'To fence any older worker still finishing', 'To count Confluence pages already stored', 'To change the owner membership role', 'To rotate the encrypted refresh token', 'Attempt generation distinguishes current queue ownership from stale work.'],
        ['If the owner retries a failed run while an old HTTP request returns, what protects state?', 'The job attempt and run status guards', 'The old response page title check alone', 'The browser’s current selected tab', 'The schedule’s next_run_at value', 'The worker must prove it still owns the current attempt before committing the page batch.'],
        ['Why is retrying the same run different from queuing a fresh manual import?', 'It resets control fields on existing identities', 'It creates another connection and grant', 'It immediately marks all pages removed', 'It changes the viewer’s session workspace', 'The retry route keeps run/job IDs while a new import creates new paired IDs.'],
        ['What should remain searchable before the retried scan republishes content?', 'Previously active permitted chunks', 'Only chunks from failed page outcomes', 'No chunks until every space completes', 'Only the raw encrypted source body', 'A failed run does not automatically hide previously published evidence; retrieval still applies authorization checks.']
      ]
    },
    'store-a-new-source-page': {
      basic: [
        ['A worker saves a newly fetched page. What is kept as the local source copy?', 'Encrypted HTML in imported_pages', 'Passage text in document_chunks', 'A cursor value in import_runs', 'A future time in sync_schedules', 'The source page row keeps an encrypted copy of storage HTML.'],
        ['How is the fetched storage HTML kept in the source row?', 'As encrypted body_cipher', 'As plaintext normalized_text', 'As a vector embedding', 'As an import cursor string', 'The worker encrypts source HTML before storing it in imported_pages.'],
        ['A scan needs to remember it saw page 98765. What does it save?', 'An imported page outcome for the run', 'Only a refreshed source page row', 'Only a new document version row', 'Only an incremented run page count', 'An outcome is keyed to the run and page observation, separate from the source row.'],
        ['Which values identify the local source page?', 'Tenant, connection, and page ID', 'Job, attempt, and cursor', 'Viewer, session, and role', 'Version, title, and token count', 'The source identity scopes the upstream page ID to its tenant and connection.'],
        ['What is the connection row used for before the write?', 'Confirm the selected grant is active', 'Count the new page chunks', 'Store the page body directly', 'Mark the import completed', 'A valid connection is a prerequisite to accepting the fetched page.']
      ],
      medium: [
        ['Why is imported_pages separate from document_chunks?', 'It retains encrypted source independently of search spans', 'It owns the worker lease for page requests', 'It stores the viewer’s answer citations', 'It replaces the connection grant at import', 'Source retention and searchable derived passages have different roles.'],
        ['What happens when the same page is fetched again with a newer version?', 'The source row can update under its existing key', 'A second source row must use a new page ID', 'The old connection must be disconnected first', 'The job attempt must become the page version', 'The composite page identity remains stable while versioned content changes.'],
        ['Why is a returned source version checked after upsert?', 'To avoid indexing an older fetched response', 'To compute the next pagination cursor', 'To verify the owner membership role', 'To determine the browser session expiry', 'A conditional upsert may retain a newer stored version, so read-back determines whether this response should be indexed.'],
        ['When can a removed_pages tombstone be cleared?', 'After a valid reappearing page is stored', 'As soon as any page list returns 200', 'When a viewer opens the chat screen', 'After the job lease is initially claimed', 'The page transaction removes the matching tombstone only when the source page is accepted again.'],
        ['Why does the worker write an import_page_outcomes row?', 'To record this run’s observation of the page', 'To persist the encrypted refresh token', 'To create a viewer-owned conversation', 'To replace the active chunk embedding', 'Outcome rows distinguish what one scan saw from the durable source cache.']
      ],
      hard: [
        ['The incoming page is version 7 but local source is version 8. What should happen?', 'Keep version 8 and skip indexing version 7', 'Overwrite version 8 with version 7', 'Create a second row with the same page key', 'Delete every chunk before comparing', 'The upsert refuses a downgrade; read-back prevents an old response from activating stale content.'],
        ['A database error occurs after source upsert but before checkpoint commit. What persists?', 'The prior committed batch state only', 'The new source row without an outcome', 'The cursor without the new source row', 'The new chunk without its version row', 'The page and checkpoint writes share the transaction and roll back together.'],
        ['Why does the worker lock the active connection before committing a page?', 'To avoid resurrecting content after grant revocation', 'To let the page title choose a tenant', 'To extend every browser session expiry', 'To advance the next schedule immediately', 'The post-fetch guard verifies authorization still exists at commit time.'],
        ['A fetched page has valid metadata but no indexable text. What is recorded?', 'A failed page outcome, without a new source insert', 'An imported outcome and an empty chunk', 'A completed scan with zero pages failed', 'A new source row with an active version', 'prepare_page rejects an empty indexable body before the source upsert in this path.'],
        ['Why can page storage and cursor advancement be committed together?', 'The cursor must never outrun saved page data', 'The cursor is derived from the ciphertext', 'The page version equals the job attempt', 'The viewer role controls pagination', 'Atomic batching makes replay safe after a crash.']
      ]
    },
    'reject-a-malformed-page': {
      basic: [
        ['What does a malformed page usually change in the database?', 'A failed import_page_outcomes row', 'A new active document version', 'A refreshed imported_pages body', 'A terminally failed queue job', 'The worker records a per-page failure instead of indexing unsupported content.'],
        ['What happens to other valid pages in the same batch?', 'They can continue through import', 'They are all marked failed too', 'They wait for the next claim', 'They force a full batch rollback', 'The worker catches supported per-page parse errors and continues the batch.'],
        ['One page is rejected but all spaces finish. How is that scan classified?', 'A partial import run', 'A completed import run', 'A cancelled import run', 'A rate-limited import run', 'A scan with page-level failures is partial rather than cleanly completed.'],
        ['Which page property could cause this failure?', 'An empty storage body with no chunks', 'A valid title and numeric version', 'A timezone-aware modification time', 'A currently active connection grant', 'Preparation requires at least one indexable chunk; an empty body fails.'],
        ['Does a malformed page automatically delete older indexed content?', 'No; old valid content may remain', 'Yes; all versions are cascaded away', 'Yes; the connection is deleted', 'No; it marks the page removed', 'The malformed observation is not evidence that old content vanished.']
      ],
      medium: [
        ['Why is the failure recorded in import_page_outcomes rather than imported_pages?', 'It is an observation, not accepted source content', 'The outcome row contains the encrypted HTML', 'The source row owns per-run retry status', 'The browser session contains the page ID', 'Rejected source content should not be treated as a valid cached page.'],
        ['How can a page without a usable ID still get a failure outcome?', 'Use a distinct unidentified marker for its position', 'Borrow the previous page ID in the batch', 'Use the connection ID as the page ID', 'Skip all outcome recording for the batch', 'The worker creates a marker from space, cursor/start, and position to count that failure.'],
        ['Why does the run count failed outcomes at batch end?', 'To reflect the actual per-page records', 'To infer the next Confluence cursor', 'To refresh the access token expiry', 'To choose the active document version', 'Counters are derived from observed outcome rows.'],
        ['Which exception class is handled as a malformed page here?', 'A per-page KeyError, ValueError, or TypeError', 'Every database constraint error', 'Every revoked OAuth grant', 'Every network timeout for the page list', 'The parser catches expected per-page shape and preparation errors, not all failures.'],
        ['What should a later corrected fetch do with the failed outcome?', 'Upsert that run/page observation as imported', 'Delete the entire connection grant', 'Copy the old error into document_chunks', 'Change the failed page into a job row', 'Outcome conflicts can replace status and error when the same run reobserves a valid page.']
      ],
      hard: [
        ['Why must missing-page cleanup be skipped after malformed observations?', 'The scan is not reliable evidence of absence', 'The failed page has a new cursor', 'The worker lease has already expired', 'The index has no active versions anywhere', 'A partial scan can omit pages due to errors, so cleanup would risk deleting valid content.'],
        ['A SQL constraint fails during the page transaction. Is it treated as one malformed page?', 'No; it rolls back the whole batch transaction', 'Yes; it becomes a failed page outcome', 'Yes; it advances the cursor anyway', 'No; it invalidates the grant automatically', 'Database failure is outside the per-page parse-error handler.'],
        ['Why is an empty but syntactically valid body still rejected?', 'It produces no indexable chunk', 'It cannot be encrypted with the app key', 'It must be a removed-page tombstone', 'It makes the browser session expire', 'Preparation requires usable text for the downstream index.'],
        ['A page fails now but had a valid active version earlier. What can search still see?', 'The old version if current access checks allow it', 'The malformed body as a new active chunk', 'Every old version regardless of grant', 'No pages from the entire connection', 'Per-page rejection does not automatically deactivate a prior valid indexed version.'],
        ['Why does the fixed error text avoid storing raw malformed HTML in the outcome?', 'The outcome is a safe failure summary', 'The outcome is the new source cache', 'The worker needs it to embed the page', 'The cursor parser requires raw HTML', 'The row records failure without treating rejected source data as an accepted page body.']
      ]
    },
    'normalize-a-page-for-indexing': {
      basic: [
        ['What does normalization turn storage HTML into?', 'Searchable plain text with structure', 'A ciphertext copy of the same HTML', 'A vector for the whole source page', 'A title-only page metadata row', 'The index uses normalized text rather than raw storage markup.'],
        ['A search index needs the prepared text for version 7. Where should it look?', 'The version’s normalized_text', 'The grant’s access_cipher', 'The job’s available_at', 'The run’s saved cursor', 'The document version holds the searchable text for that source revision.'],
        ['What change should make source_hash differ on a later fetch?', 'Changed storage HTML content', 'Changed worker lease expiry', 'Changed viewer membership role', 'Changed pagination cursor value', 'The digest tracks whether the underlying HTML changed.'],
        ['How is the original storage body retained locally?', 'Encrypted in imported_pages.body_cipher', 'Plaintext in document_versions.normalized_text', 'Split across document_chunks.content', 'Reduced to document_versions.source_hash', 'The source cache keeps ciphertext while the index stores derived text.'],
        ['Who performs normalization in this flow?', 'The background import worker', 'The application during retrieval', 'The answer provider during chat', 'The Confluence API before the fetch', 'The worker prepares the page before writing versioned search data.']
      ],
      medium: [
        ['Why is normalized_text tied to a document version?', 'A newer source revision can have different text', 'It changes only when a browser zooms', 'It is shared across all workspace users', 'It defines the worker’s next lease time', 'Versioned text preserves which content was indexed for each source revision.'],
        ['What is the source_hash useful for on a repeat fetch?', 'Detecting unchanged HTML and avoiding rebuild', 'Confirming the current owner membership', 'Calculating Retry-After from the API', 'Choosing the next OAuth redirect URI', 'A matching digest can let indexing reuse an active version.'],
        ['Why is plaintext HTML prepared in memory before encrypted storage?', 'Parsing and chunking need readable source content', 'The database cannot store encrypted bytes', 'A viewer must read every source body', 'The job key must include the HTML body', 'The worker derives normalized text and chunks before persisting ciphertext and index rows.'],
        ['Which two representations serve different purposes?', 'Encrypted source HTML and normalized searchable text', 'Job lease and browser cookie digest', 'OAuth state and schedule deadline', 'Page ID and workspace membership role', 'One preserves source material securely; the other supports retrieval.'],
        ['What should a title-only change with identical HTML avoid?', 'Rebuilding unchanged chunk content', 'Updating the displayed version title', 'Recording the page as observed', 'Reading the existing source version', 'An unchanged source hash allows a fast path even if metadata such as title changes.']
      ],
      hard: [
        ['Why should source_hash not be based solely on normalized_text?', 'Different HTML could normalize to the same text', 'The worker lease would otherwise expire', 'The OAuth state would become replayable', 'The page ID would stop being unique', 'The digest is meant to track the stored source representation, not just its derived text.'],
        ['A page body parses to no usable chunks. What should happen before version insertion?', 'Preparation fails and records a page failure', 'Insert an active empty version', 'Advance the cursor without an outcome', 'Delete all older source rows', 'The worker requires indexable content before committing this page’s new index.'],
        ['Why does a version start inactive before publication?', 'Chunks and embedding must be ready first', 'The grant is always invalid at import', 'A source row must be deleted first', 'The viewer must approve each version', 'Staging prevents partially built content from appearing in search.'],
        ['How can a batch rollback affect normalization output?', 'In-memory text disappears; old DB state remains', 'Plaintext is retained in jobs after rollback', 'The cursor still advances automatically', 'The connection is always quarantined', 'Derived text is not durable until its transaction commits with the page batch.'],
        ['What protects against an older fetch replacing newer normalized text?', 'Version-aware source upsert and read-back check', 'The page title alphabetical order', 'The browser’s selected workspace tab', 'The chunk ordinal numeric order', 'The worker indexes only when the stored source version matches the fetched version.']
      ]
    },
    'split-normalized-text-into-chunks': {
      basic: [
        ['What is a document chunk?', 'A bounded passage from a versioned page', 'The complete encrypted page source body', 'A summary shared by every page revision', 'The entire normalized text for one space', 'Chunks are searchable spans derived from normalized page text.'],
        ['Where should retrieval find a page’s bounded passage?', 'In a document_chunks row', 'In a document_versions row', 'In an imported_pages row', 'In an import_page_outcomes row', 'Each chunk row carries its text and metadata.'],
        ['What does ordinal describe for a chunk?', 'Its order within the document version', 'Its rank within one search result set', 'Its order among pages in a space', 'Its position in the raw HTML bytes', 'Ordinals preserve passage order inside one version.'],
        ['Why is heading_path stored?', 'To retain section context for a passage', 'To locate the exact source offsets', 'To choose the embedding model version', 'To mark a page revision as active', 'Headings help explain and present where a chunk came from.'],
        ['What do source_start and source_end identify?', 'Offsets in normalized source text', 'Offsets in the encrypted source bytes', 'Boundaries in a pagination batch', 'Token positions in an answer prompt', 'Offsets connect a chunk back to its position in the prepared text.']
      ],
      medium: [
        ['Why are chunks attached to document_versions rather than directly to a connection?', 'Different page revisions need distinct passages', 'Connections cannot have foreign keys', 'Chunks are browser session properties', 'A connection stores only one source page', 'The version relation keeps passages tied to the revision that produced them.'],
        ['How does structure-aware splitting use headings?', 'It keeps section labels with nearby content', 'It assigns each heading a job lease', 'It turns headings into OAuth scopes', 'It replaces every body paragraph with a title', 'Section context improves passage meaning and citation display.'],
        ['Why are chunk text lengths bounded?', 'Retrieval and model context need manageable spans', 'The connection token must fit in one chunk', 'The page version must equal chunk length', 'The cursor API requires fixed-length HTML', 'Bounded passages support search ranking and prompt budgets.'],
        ['What does token_count help control later?', 'The amount of text sent in an answer prompt', 'The number of job claims permitted', 'The OAuth refresh token lifetime', 'The number of spaces in a schedule', 'Prompt assembly uses token budgets rather than unlimited page bodies.'],
        ['When are the chunk rows made visible to retrieval?', 'After publication activates their version', 'As soon as HTML reaches the worker', 'When the browser opens the Data tab', 'Before their version row is inserted', 'The worker stages index rows and then activates the published set.']
      ],
      hard: [
        ['Why must source offsets refer to the same normalized text stored on the version?', 'Citations need a stable passage-to-source mapping', 'Job attempts are calculated from offsets', 'Grant refresh uses those character positions', 'Space pagination derives cursors from offsets', 'Offsets lose meaning if the referenced text differs from what was chunked.'],
        ['A newer version inserts chunks but publication fails. What should retrieval use?', 'The prior active version and chunks', 'The uncommitted new chunks first', 'The encrypted source body directly', 'All versions regardless of active status', 'Staged chunks are inactive, and the failed transaction does not publish them.'],
        ['Why can changing the chunker_version matter even with identical source HTML?', 'It can change passage boundaries and embeddings', 'It changes the OAuth site selection', 'It resets the browser session cookie', 'It makes the source page ID nonunique', 'The chunking algorithm is part of how text becomes searchable units.'],
        ['What should a chunk’s heading_path contain after splitting a nested section?', 'The relevant ancestor headings in order', 'Every heading from every source page', 'The current worker lease history', 'The viewer’s membership roles', 'The path records structural context for that passage, not unrelated metadata.'],
        ['Why are ordinal and offsets both useful?', 'Order and exact text span answer different questions', 'Both are identical copies of the page ID', 'One replaces the need for source text', 'One proves live viewer permission', 'Ordinal orders chunks; offsets locate each passage in normalized text.']
      ]
    },
    'compute-a-chunk-embedding': {
      basic: [
        ['What does the worker store with each searchable chunk?', 'A 384-dimensional embedding vector', 'A digest of the complete source HTML', 'A full-page normalized text copy', 'A list of every matching query term', 'The local embedding provides a vector representation for semantic retrieval.'],
        ['Which component computes the local embedding?', 'The import indexing worker', 'The application during retrieval', 'The answer provider during chat', 'The Confluence API during fetch', 'The worker prepares chunk vectors during indexing.'],
        ['What text is embedded?', 'The prepared chunk content', 'The full normalized page text', 'The unparsed storage HTML body', 'The current section heading only', 'A vector is derived from the passage that retrieval will search.'],
        ['A vector has been computed for one passage. Where is it persisted?', 'With that document chunk', 'With the page’s document version', 'With the encrypted source page', 'With the current import run', 'The vector belongs to each chunk row.'],
        ['Does the local embedding call a hosted model?', 'No; it uses a deterministic local hashing method', 'Yes; every chunk calls the answer provider', 'Yes; Confluence returns the vector', 'No; the browser computes it at query time', 'The implementation hashes terms into a fixed-size lexical vector locally.']
      ],
      medium: [
        ['Why is embedding_model stored beside the vector?', 'Retrieval must know which representation was used', 'It records the OAuth product grant', 'It chooses the next import schedule', 'It identifies the browser owner role', 'A vector and its model identifier form one search representation contract.'],
        ['Why is a vector made for every chunk instead of only the full page?', 'Search can rank focused passages', 'Only chunks have connection grants', 'Full pages cannot be encrypted', 'Page versions do not have titles', 'Passage-level vectors support narrower evidence selection.'],
        ['What happens if identical text is embedded twice by this local method?', 'The same vector is produced', 'A random vector is produced each time', 'The source grant is refreshed each time', 'The chunk is always marked inactive', 'The hash-based implementation is deterministic for the same text and configuration.'],
        ['How does embedding relate to lexical search?', 'It supplies another ranking signal for hybrid retrieval', 'It replaces all tokenization and access checks', 'It changes the Confluence page version', 'It decides the worker lease duration', 'Vector and lexical signals are combined later; neither grants source access.'],
        ['When does the new vector become searchable?', 'When its chunk and version are activated', 'Immediately after HTML is fetched', 'Only when a user opens history', 'Before its document version is inserted', 'The worker stages the vector with the chunk before publishing the version.']
      ],
      hard: [
        ['Why is an embedding similarity match insufficient to show text to a viewer?', 'Grant and live page access still need checking', 'The vector already proves page ownership', 'The model ID replaces all tenant checks', 'The chunk ordinal authorizes the viewer', 'Similarity ranks candidates; authorization is a separate retrieval gate.'],
        ['If a chunk is rebuilt with a different embedding_model, what else must match?', 'Query vectors must use a compatible representation', 'The browser cookie hash must change', 'The source page ID must become new', 'The import job key must use the model name', 'Comparing vectors from incompatible models would make similarity scores unreliable.'],
        ['A page transaction rolls back after vectors are computed. What remains durable?', 'Only previously committed vectors and chunks', 'The new vectors without chunk rows', 'The new cursor without imported pages', 'The plaintext HTML in the job table', 'In-memory computation is not a database write until the transaction commits.'],
        ['What limits the role of this deterministic lexical embedding?', 'It approximates related terms through hashed features', 'It understands every sentence like the answer model', 'It replaces the need for active flags', 'It proves a cited page is current', 'The fixed local representation supports ranking but does not replace answer generation or access validation.'],
        ['Why does the worker keep embedding and chunk content in the same row?', 'The vector must correspond to that exact passage', 'The vector is needed to refresh the grant', 'The passage text is a browser-only value', 'The row is the owner membership record', 'Search scores and returned evidence should refer to the same indexed span.']
      ]
    },
    'publish-a-new-document-version': {
      basic: [
        ['What makes a newly indexed version available to search?', 'Activating its version and chunks', 'Activating only its version row', 'Activating only its chunk rows', 'Updating only its source-page row', 'Retrieval filters for active version and chunk rows.'],
        ['What happens to the previous published version?', 'It becomes inactive with its chunks', 'It is deleted with its chunks', 'It stays active beside the new one', 'It is overwritten with the new text', 'The switch makes one revision current while retaining historical version rows.'],
        ['When does publication happen relative to chunk creation?', 'After the new chunks are inserted', 'After the source row is first upserted', 'As soon as the version row exists', 'Only when the full scan completes', 'The worker stages the complete new index before making it visible.'],
        ['A newer revision replaces version 7. Which flag marks the current revision?', 'The new document version’s active flag', 'The new document chunk’s active flag', 'The source page’s version number', 'The page outcome’s imported status', 'document_versions.active marks the published revision.'],
        ['A passage is staged but not yet published. Which passage-level flag keeps it out of search?', 'Its document chunk’s active flag', 'Its document version’s active flag alone', 'Its imported page’s version field', 'Its page outcome’s imported status', 'document_chunks.active is the passage-level visibility flag.']
      ],
      medium: [
        ['Why are both version and chunk active flags updated?', 'Search requires a consistent current revision and passages', 'The OAuth callback requires two matching hashes', 'The browser must be able to drag both tables', 'The schedule reads chunk flags to choose spaces', 'A version-only switch could leave the wrong passages visible.'],
        ['What is the role of the new version before activation?', 'A staged revision with prepared chunks', 'A published answer with citations', 'A replacement workspace membership', 'A deleted source-page tombstone', 'Staging lets the worker finish index preparation before search can use it.'],
        ['Why are the activation changes in one transaction?', 'Readers should see an atomic revision switch', 'The page title must equal the job ID', 'The grant token must rotate at publication', 'The browser session must be extended', 'Committing together avoids a window with a half-published index.'],
        ['What would retrieval see if the activation transaction rolls back?', 'The old active version remains current', 'The new chunks appear active anyway', 'No source permission checks are needed', 'The page is permanently removed', 'Uncommitted switches do not replace the previous published state.'],
        ['Why can old version rows remain after publication?', 'They preserve revision history but are inactive', 'They hold the current job lease', 'They replace the connection grant', 'They are needed to renew sessions', 'Historical rows need not be searchable once the new revision is active.']
      ],
      hard: [
        ['A reader queries during publication. What state should a committed transaction boundary present?', 'Either the old or the new active set', 'A mix of old version and new chunks', 'Every version active until the next run', 'No chunks until the schedule advances', 'Atomic updates prevent a partially published revision from becoming a valid search result.'],
        ['If inserting the final new chunk fails, what should happen to active flags?', 'Keep the old version and chunks active', 'Activate the partially inserted new set', 'Deactivate all chunks permanently', 'Mark the connection grant invalid', 'Publication follows successful chunk insertion in the same page transaction.'],
        ['Why is document_versions.active alone not enough for retrieval?', 'Chunk-level activity must also match publication', 'The version ID is not unique', 'The page title cannot be searched', 'The job attempt must match the viewer', 'The query checks both current revision and passage visibility.'],
        ['A newer version is staged but the grant is revoked before commit. What should the worker do?', 'Fail the current-grant guard rather than publish', 'Publish because chunk embedding already finished', 'Switch versions but hide only the title', 'Create another OAuth attempt automatically', 'A post-fetch connection check prevents stale work from activating inaccessible content.'],
        ['What distinguishes version publication from deleting a missing source page?', 'Publication keeps old rows; removal cascades deletes', 'Both keep old rows and only change active flags', 'Both delete the source and create tombstones', 'Publication deletes source; removal only hides it', 'An update to a page revision and a confirmed page removal have different durable effects.']
      ]
    },
    'skip-unchanged-source-content': {
      basic: [
        ['What allows the worker to skip rebuilding chunks?', 'Matching source hash on an active version', 'Matching source version number alone', 'Matching page title and space alone', 'Matching encrypted body length alone', 'The matching digest and active state show the existing indexed content is reusable.'],
        ['Which database content may still change on this fast path?', 'The page and version title', 'Every chunk embedding value', 'The published version identity', 'Every chunk source offset', 'Metadata such as title may refresh while passage content remains untouched.'],
        ['What happens to existing document_chunks rows?', 'They remain stored and unchanged', 'They are deleted and reinserted', 'They are copied into a new version', 'They are reactivated even if active', 'The fast path avoids unnecessary passage and vector writes.'],
        ['Does an unchanged source page still get an import outcome?', 'Yes; this run records it as imported', 'No; the scan skips recording it', 'Yes; it records a failed outcome', 'No; only the source row is refreshed', 'The run still observed the page even if it reused the index.'],
        ['The page is fetched again with the same version. Which stored copy may refresh?', 'The imported page’s source row', 'The OAuth attempt’s state row', 'The viewer’s conversation row', 'The workspace membership row', 'The source cache upsert can refresh metadata and encrypted body under the same page key.']
      ],
      medium: [
        ['Why can a title change without rebuilding chunks?', 'The HTML hash and active indexed text still match', 'The job ID doubles as the title hash', 'The viewer grant determines the title', 'The page version is always ignored', 'A metadata change need not change normalized passage content.'],
        ['Which condition prevents returning early on an inactive matching version?', 'Its chunks must be reactivated before use', 'Its source page ID must be changed', 'Its connection must be deleted first', 'Its job lease must be doubled', 'A matching hash alone does not make inactive evidence searchable.'],
        ['What if the same source version has different HTML?', 'Rebuild its chunks from the changed content', 'Keep the old chunks because the version matches', 'Mark the viewer session invalid', 'Wait for a scheduled import only', 'The hash detects content changes even when the upstream version number is unchanged.'],
        ['Why is this optimization valuable?', 'It avoids duplicate chunk and embedding work', 'It removes the need for live access checks', 'It shortens the OAuth token lifetime', 'It changes the source page identity', 'Reuse saves indexing work while preserving the active evidence.'],
        ['What happens to a matching removed-page tombstone?', 'It is deleted after valid reobservation', 'It is kept to hide the imported page', 'It becomes an import job', 'It changes the page version number', 'A returned valid page clears its local removal marker in the page transaction.']
      ],
      hard: [
        ['Why is matching version number alone insufficient for skipping work?', 'HTML could change without a version increment', 'Version numbers are stored only in jobs', 'The cursor must match the version number', 'Viewer role determines content hash', 'The source digest checks actual HTML content in addition to revision metadata.'],
        ['If the matching version is inactive, which action best fits?', 'Reactivate its existing version and chunks', 'Ignore it and leave search unchanged', 'Delete every source page in the space', 'Create a new OAuth connection', 'The fast return applies to an already active matching version; inactive rows need a visibility switch.'],
        ['A title-only update fails before commit. What should readers observe?', 'The previous committed title and chunks', 'The new title with old outcome only', 'The new title without a source row', 'No active version until retry', 'The metadata refresh and page outcome are transactional.'],
        ['Why does this path not prove viewer permission?', 'Index reuse is separate from live source access', 'The hash includes the viewer’s grant', 'The title is private to one user', 'The chunk ordinal authorizes the page', 'Retrieval must still check the viewer’s current grant and Atlassian access.'],
        ['Why is an imported outcome still needed for missing-page reconciliation?', 'A clean scan must know the page was observed', 'The outcome stores the new embedding', 'The outcome replaces the source hash', 'A title change must create a new run', 'Skipping reindexing is not the same as being absent from this scan.']
      ]
    },
    'import-a-newer-page-version': {
      basic: [
        ['What happens when Confluence returns a newer page version?', 'The source row and versioned index are updated', 'Only the encrypted source row is updated', 'Only the page outcome row is updated', 'The old version’s chunks are edited in place', 'The worker stores the newer source and builds its versioned search content.'],
        ['Version 8 arrives after version 7. Which record must first accept the new source revision?', 'The imported page source row', 'The existing version 7 chunk row', 'The current run outcome row', 'The current queue job row', 'The source cache tracks the latest accepted upstream version.'],
        ['What does the worker create for the new revision?', 'A document_versions row with new chunks', 'Only a source row with no searchable text', 'Only a page outcome marking it observed', 'Updates to version 7 chunks in place', 'A distinct version row and passages represent the new source revision.'],
        ['What becomes of the prior active version?', 'It remains stored but inactive', 'It is deleted on every update', 'It remains active alongside version 8', 'It is overwritten with version 8 text', 'Publication switches search visibility from the old revision to the new one.'],
        ['After version 8 is accepted, what should this run record?', 'An imported page outcome', 'A failed page outcome', 'A removed-page tombstone', 'A completed run before pagination', 'The run records the page as successfully observed and imported.']
      ],
      medium: [
        ['Why does imported_pages use a conditional upsert?', 'To refuse an older response after a newer version', 'To make all page IDs globally unique', 'To extend the job lease on every page', 'To replace every old conversation citation', 'A late stale response must not downgrade source state.'],
        ['Why are new document_chunks inserted inactive first?', 'They must be complete before publication', 'They wait for a user to approve the title', 'They cannot be embedded until active', 'They belong to the old version initially', 'Staging prevents incomplete new evidence from entering search.'],
        ['What happens if version 8 adds a new section to version 7?', 'Version 8 gets fresh normalized text and chunks', 'Version 7 chunks are edited in place only', 'The page ID changes to the section title', 'The source row is deleted before parsing', 'A new upstream revision can change passage boundaries and embeddings.'],
        ['Which rows remain after a successful version switch?', 'New active rows and older inactive version rows', 'Only the old active rows', 'No source rows until the next schedule', 'Two simultaneous active page revisions', 'The old revision is retained for history but not current retrieval.'],
        ['When should the run checkpoint advance?', 'With the page and index writes at commit', 'Before the HTTP response is validated', 'As soon as the worker claims the job', 'Only when a viewer searches the page', 'The cursor must not outrun the stored source and indexed version.']
      ],
      hard: [
        ['Version 8 is stored, but a late response returns version 7. Which path is safe?', 'Keep version 8 and skip indexing version 7', 'Replace the source row with version 7', 'Activate both versions together', 'Delete version 8 and its chunks', 'The source upsert and read-back protect against downgrades.'],
        ['A newer fetched body is malformed. What should happen to version 7?', 'Leave its prior active index available', 'Deactivate it before recording the error', 'Overwrite it with an empty version 8', 'Delete it as a missing page', 'A rejected page observation does not publish a replacement revision.'],
        ['What if inserting a version 8 chunk fails mid-transaction?', 'Roll back source, index, and checkpoint changes', 'Keep the source update and advance cursor', 'Publish the chunks that were inserted', 'Mark the connection grant invalid', 'The batch transaction protects consistency between source cache, index, and progress.'],
        ['Why does the worker read back imported_pages.version after upsert?', 'It confirms whether this response won the version race', 'It derives the viewer’s role from the version', 'It chooses a Retry-After delay', 'It finds the browser session expiry', 'A conditional upsert may leave a newer version in place, so the fetch must not blindly index.'],
        ['Why does a new active version not automatically authorize old citations?', 'History citations reference exact versions and live access', 'All old citations are rewritten to version 8', 'The source hash replaces the citation ID', 'The worker owns every viewer grant', 'A citation to version 7 may become stale even though version 8 is current.']
      ]
    },
    'remove-a-missing-source-page': {
      basic: [
        ['When may the worker treat an old page as missing?', 'After a clean full scan never observes it', 'After one empty page-list response', 'After a partial scan with failed pages', 'After a delayed batch with no results', 'Only a clean scan of all selected spaces supports absence.'],
        ['A clean scan confirms page 98765 disappeared. What local record blocks stale retrieval?', 'A removed_pages tombstone', 'An inactive chunk flag alone', 'A failed outcome for the page', 'A future sync schedule time', 'The tombstone is a durable local exclusion for that connection/page.'],
        ['What happens to the matching imported_pages row?', 'The source row is deleted', 'It is kept but marked inactive', 'Its version is reset to zero', 'Its body is retained but cleared', 'The worker removes the source cache once absence is confirmed.'],
        ['What removes dependent versions and chunks?', 'Foreign-key cascades from the source deletion', 'Explicit deletion of chunks before source', 'A retrieval filter that hides old rows', 'A schedule reset for the connection', 'The schema links derived versions and chunks to the source page.'],
        ['Why can evaluation_captures be purged?', 'They may retain text from the removed source', 'They may reference the deleted job lease', 'They may preserve the old page cursor', 'They may keep the old grant expiry', 'The worker removes captures that could contain excerpts from a deleted page.']
      ],
      medium: [
        ['Which evidence determines that a stored page was not seen?', 'No matching page outcome in the clean run', 'No matching active chunk in the index', 'No matching page in the viewer’s session', 'No matching future sync schedule entry', 'The worker compares stored pages with pages observed by this specific successful run.'],
        ['Why is one empty batch insufficient for removal?', 'Other pages or spaces may remain unscanned', 'An empty batch always means OAuth failure', 'The page version must equal the cursor', 'The source body cannot be decrypted', 'Absence is meaningful only after full pagination and selected-space completion.'],
        ['What does the tombstone protect at retrieval time?', 'It excludes a page even if an index row lingers', 'It hides only the source cache, not search results', 'It refreshes the page from the old source body', 'It allows the page if its chunk is still active', 'The retrieval query checks local removal state as a safety gate.'],
        ['What should a partial run do with pages it did not observe?', 'Leave them in place without reconciliation', 'Delete them as missing immediately', 'Mark every one with a tombstone', 'Copy them into the job queue', 'A scan with failures cannot distinguish missing pages from pages not processed.'],
        ['Which selected pages are compared for missing-page cleanup?', 'Stored pages for the connection and scanned spaces', 'All pages in every tenant workspace', 'Only pages cited in recent chat turns', 'Only pages with expired access tokens', 'Reconciliation is scoped to the connection and spaces actually scanned.']
      ],
      hard: [
        ['An old page has no outcome, but one page in the scan failed to parse. What is safe?', 'Skip missing-page deletion for this partial scan', 'Tombstone the old page anyway', 'Delete its chunks but keep source HTML', 'Advance the schedule as fully successful', 'A failed outcome invalidates the clean-scan premise for destructive reconciliation.'],
        ['The worker inserts a tombstone and source deletion fails in the same transaction. What persists?', 'Neither change from that failed transaction', 'Only the tombstone remains', 'Only the source deletion remains', 'The cursor advances with both rolled back', 'The transactional boundary prevents a half-applied removal.'],
        ['Why can removal affect captures for the whole tenant?', 'Captures may mix excerpts from several sources', 'The worker knows every capture’s exact page set', 'All captures are foreign-key children of one page', 'The source page owns all conversations', 'The code cannot safely isolate only captures containing the deleted page text.'],
        ['A removed page returns in a later valid scan. What should the worker do?', 'Reinsert source and index, then clear its tombstone', 'Keep the tombstone permanently', 'Restore old chunks without checking source', 'Copy the removed row into jobs', 'A valid reobservation can republish current content and remove the local exclusion.'],
        ['Why is live viewer access still needed for surviving pages?', 'A clean scan does not prove viewer permission', 'An active worker grant permits every viewer', 'An active chunk proves current page access', 'A missing tombstone proves viewer access', 'Source existence and viewer-specific authorization are separate gates.']
      ]
    }
  };

  // Expand the compact source choices into propositions about an actor, a
  // concrete row, and an operation. A choice must still be meaningful when it
  // is read apart from the prompt or from the other three choices.
  const contexts = {
    'confluence-rate-limit': ['import worker', 'import_runs and jobs', 'pausing a crawl after Confluence returns HTTP 429'],
    'transient-page-request-failure': ['import worker', 'import_runs and jobs', 'scheduling a retry after a failed page-list request'],
    'exhaust-import-retries': ['import worker', 'import_runs and jobs', 'ending a crawl after repeated request failures'],
    'cancel-an-active-import': ['application server', 'import_runs and jobs', 'recording an owner-requested cancellation'],
    'retry-a-failed-import': ['application server', 'import_runs and jobs', 'restarting a failed or cancelled crawl'],
    'store-a-new-source-page': ['import worker', 'imported_pages and import_page_outcomes', 'saving a validated Confluence page'],
    'reject-a-malformed-page': ['import worker', 'import_page_outcomes and imported_pages', 'handling a malformed page inside a valid batch'],
    'normalize-a-page-for-indexing': ['indexing worker', 'document_versions and imported_pages', 'normalizing Confluence storage HTML'],
    'split-normalized-text-into-chunks': ['indexing worker', 'document_versions and document_chunks', 'splitting normalized page text into ordered chunks'],
    'compute-a-chunk-embedding': ['indexing worker', 'document_chunks', 'computing a local vector for a chunk'],
    'publish-a-new-document-version': ['indexing worker', 'document_versions and document_chunks', 'publishing a fully built page version'],
    'skip-unchanged-source-content': ['indexing worker', 'imported_pages and document_versions', 'processing an unchanged source version'],
    'import-a-newer-page-version': ['indexing worker', 'imported_pages and document_versions', 'replacing an older indexed page version'],
    'remove-a-missing-source-page': ['import worker', 'removed_pages and imported_pages', 'reconciling a page absent from a complete scan']
  };

  function targetRow(choice, fallback) {
    const text = choice.toLowerCase();
    if (/chunk|embedding|vector|ordinal|token.count|heading.path/.test(text)) return 'document_chunks';
    if (/document.version|source.hash|normalized.text|published version/.test(text)) return 'document_versions';
    if (/source page|imported.page|body.cipher|encrypted html|page version|source html/.test(text)) return 'imported_pages';
    if (/outcome|observed page/.test(text)) return 'import_page_outcomes';
    if (/tombstone|removed.page/.test(text)) return 'removed_pages';
    if (/grant|access token|refresh token|connection/.test(text)) return 'connections';
    if (/lease|job|attempt|available.at|claim/.test(text)) return 'jobs';
    if (/run|cursor|space.index|retry.count|last.error|page count/.test(text)) return 'import_runs';
    if (/schedule|next.run/.test(text)) return 'sync_schedules';
    if (/capture/.test(text)) return 'evaluation_captures';
    return fallback.split(' and ')[0];
  }

  function actionVerb(prompt) {
    const p = prompt.toLowerCase();
    if (/preserve|remain unchanged|stay|survive/.test(p)) return 'preserve';
    if (/read|which stored|which value|what should it read/.test(p)) return 'read';
    if (/block|prevent|reject|guard/.test(p)) return 'check';
    if (/write|store|record|save|insert/.test(p)) return 'record';
    if (/update|change|happen|status|mean/.test(p)) return 'set';
    if (/why|reason/.test(p)) return 'rely on';
    if (/which row|which table/.test(p)) return 'select';
    return 'apply';
  }

  function completeChoice(choice, prompt, actor, tables, operation) {
    const row = targetRow(choice, tables);
    const verb = actionVerb(prompt);
    const lower = choice[0].toLowerCase() + choice.slice(1).replace(/[.!?]$/, '');
    if (/^(yes;|no;)/i.test(choice)) {
      const [decision, rest] = choice.split(';', 2);
      return `${decision}. ${rest.trim()} The ${actor} uses ${row} to decide how to continue ${operation}.`;
    }
    if (/^(it|they|its|that)\b/i.test(choice)) {
      return `${choice.replace(/[.!?]$/, '')}; the ${actor} applies that result to ${row} while ${operation}.`;
    }
    if (/^(release|keep|mark|insert|fetch|create|reuse|set|clear|skip|delete|advance|deactivate|activate|publish|wait|cancel|reset|copy|overwrite|start|claim|retry|fail|change|use|treat|leave|store|record|update)\b/i.test(choice)) {
      return `The ${actor} would ${lower} in ${row} while ${operation}.`;
    }
    return `The ${actor} would ${verb} ${lower} in ${row} while ${operation}.`;
  }

  // Five additional decisions at each difficulty. Each answer is a complete
  // operation with its actor and database effect; the other statements in its
  // flow form plausible, related distractors.
  const additionalFacts = {
    'confluence-rate-limit': {
      basic: [
        ['What does the worker do with a valid Retry-After value of 30 seconds?', 'The import worker schedules jobs.available_at about 30 seconds ahead before releasing its running claim.'],
        ['Which row tells an owner that Confluence throttled the crawl?', 'The application server reads import_runs.status as rate_limited when displaying the paused import.'],
        ['Which checkpoint survives the throttled response?', 'The import worker leaves import_runs.cursor at the last committed page batch position.'],
        ['What is the queue state while the throttle delay runs?', 'The import worker sets jobs.status to pending and clears its old lease_until value.'],
        ['Does the 429 response create source or chunk rows?', 'The import worker inserts no imported_pages or document_chunks rows from a throttled response.']
      ],
      medium: [
        ['How does a missing Retry-After header affect scheduling?', 'The import worker uses a two-second fallback when setting jobs.available_at for the retry.'],
        ['How does an oversized Retry-After value affect scheduling?', 'The import worker caps the parsed wait at 3600 seconds before updating jobs.available_at.'],
        ['What happens after jobs.available_at becomes due?', 'A worker claims the same jobs row and requests the saved import_runs cursor again.'],
        ['How is a second consecutive 429 handled?', 'The import worker reschedules the same jobs row without advancing import_runs.cursor.'],
        ['What differs between a 429 and a revoked grant?', 'The import worker delays the jobs claim for throttling instead of quarantining connections.']
      ],
      hard: [
        ['A worker refreshes a token just before receiving 429. Which changes may coexist?', 'The worker may update connections tokens while import_runs.cursor remains at its prior checkpoint.'],
        ['Why may another worker not claim the released job immediately?', 'The jobs claim query requires available_at to be due even when lease_until is null.'],
        ['What happens if the owner cancels during the throttle delay?', 'The application server marks import_runs cancelled and jobs done before a later claim.'],
        ['How is the next request protected from skipping an unprocessed batch?', 'The worker reuses import_runs.cursor because no successful page batch advanced that checkpoint.'],
        ['Why does a process restart not lose the throttle wait?', 'The next claim reads durable jobs.available_at and import_runs.cursor rather than worker memory.']
      ]
    },
    'transient-page-request-failure': {
      basic: [
        ['What does the worker save after the first recoverable request error?', 'The import worker sets import_runs.last_error to the request failure message for the owner.'],
        ['Where is the retry delay stored after the page-list request fails?', 'The import worker moves jobs.available_at forward while returning that jobs row to pending.'],
        ['Which page state is unchanged when no valid list was received?', 'The import worker leaves imported_pages untouched because it cannot validate a page batch.'],
        ['What does the owner see while the failed request is retryable?', 'The application server shows import_runs.status pending with its saved request error.'],
        ['Where does the next request begin after this failure?', 'The next worker claim reads the existing import_runs.cursor and retries that batch.']
      ],
      medium: [
        ['What delay follows the first recoverable request failure?', 'The import worker sets jobs.available_at roughly two seconds after the first failure.'],
        ['What delay follows the third recoverable request failure?', 'The import worker sets jobs.available_at roughly eight seconds after the third failure.'],
        ['What must the failure handler verify before changing retry rows?', 'The worker checks jobs.attempts so an old claim cannot overwrite a newer attempt.'],
        ['How does a malformed list differ from one malformed page?', 'The worker retries the list request rather than writing one failed import_page_outcomes row.'],
        ['What clears the run-level error after recovery?', 'The worker clears import_runs.last_error when a later valid batch checkpoint commits.']
      ],
      hard: [
        ['Worker A loses its lease before reporting failure. What protects Worker B?', 'The jobs.attempts guard rejects Worker A before it changes the current claim state.'],
        ['A transaction to schedule retry rolls back. What should recovery read?', 'The next worker reads the previously committed import_runs cursor and jobs availability.'],
        ['Why cannot a failed list response prove that a page disappeared?', 'The worker received no trustworthy page set, so it leaves removed_pages and source rows alone.'],
        ['What is retained from earlier successful batches during request backoff?', 'Previously committed imported_pages and active document_chunks remain stored under normal access checks.'],
        ['When does repeated request failure cease to be automatically retryable?', 'The fifth failure marks import_runs and jobs failed, excluding that job from claims.']
      ]
    },
    'exhaust-import-retries': {
      basic: [
        ['Which counter reaches five at the terminal request failure?', 'The import worker raises import_runs.retry_count from four to five before ending the run.'],
        ['Which run status follows the fifth failed page-list request?', 'The import worker sets import_runs.status to failed after the fifth request failure.'],
        ['Which queue status prevents another automatic claim?', 'The import worker marks jobs.status failed and clears its active lease.'],
        ['What happens to pages saved in earlier batches?', 'The import worker retains imported_pages rows already committed before the terminal failure.'],
        ['What must an owner do to resume this terminal crawl?', 'The application server requires an explicit retry action before requeuing the failed jobs row.']
      ],
      medium: [
        ['Why does a future available_at not restart a failed job?', 'The jobs claim query selects pending jobs, so failed status keeps this row ineligible.'],
        ['What happens to the run cursor at the terminal failure?', 'The worker leaves import_runs.cursor at the last page batch committed before failure.'],
        ['What source cleanup is unsafe after the failed request?', 'The worker does not insert removed_pages tombstones because the scan never finished cleanly.'],
        ['How does owner retry change the failed run?', 'The application server resets import_runs controls and requeues the same jobs identifier.'],
        ['What distinguishes 429 from the fifth ordinary request failure?', 'The 429 branch reschedules jobs from Retry-After without applying this five-failure terminal test.']
      ],
      hard: [
        ['Why is the old index still searchable after the failed crawl?', 'The failure path leaves active document_versions and document_chunks committed by earlier batches.'],
        ['What blocks a stale worker from changing the terminal state?', 'The failure handler checks jobs.attempts and running status before locking import_runs.'],
        ['What happens if a failed-run retry meets an unusable grant?', 'The worker cannot proceed until connections again holds a usable authorization grant.'],
        ['Why does owner retry begin at the first selected space?', 'The application server clears import_runs.space_index and cursor instead of trusting a failed scan.'],
        ['How does a later complete scan remove a genuinely missing page?', 'Only a clean scan compares import_page_outcomes and records removed_pages for absent source IDs.']
      ]
    },
    'cancel-an-active-import': {
      basic: [
        ['Which actor can issue the cancellation request?', 'The workspace owner calls the application server, which verifies owner role before updating import_runs.'],
        ['What state does the application server record for the run?', 'The application server changes import_runs.status from running to cancelled in its control transaction.'],
        ['How does the same transaction close queue work?', 'The application server sets jobs.status to done and clears its lease_until value.'],
        ['What source data survives a cancellation?', 'The application server leaves earlier imported_pages and active document_chunks rows in place.'],
        ['Does the cancel route create a failed page observation?', 'The application server writes no import_page_outcomes row because it observed no source page.']
      ],
      medium: [
        ['What happens to the saved pagination checkpoint on cancellation?', 'The application server retains import_runs.space_index and cursor as diagnostic progress history.'],
        ['Which run statuses may be cancelled by this route?', 'The application server accepts pending, running, or rate_limited import_runs statuses only.'],
        ['What does the worker do after an in-flight response returns?', 'The worker locks import_runs and refuses the page batch if status is cancelled.'],
        ['Why are run and queue rows changed together?', 'The cancel transaction prevents a cancelled import_runs row from leaving a claimable jobs row.'],
        ['What does the owner receive after a successful cancellation?', 'The application server returns the updated import_runs view with cancelled status.']
      ],
      hard: [
        ['What if the worker committed a batch before cancellation won the lock?', 'That imported_pages batch remains durable, while cancellation stops only later page commits.'],
        ['What if the owner cancels while Confluence is responding?', 'The worker checks the cancelled import_runs status after HTTP and before source inserts.'],
        ['Why is missing-page reconciliation skipped on cancellation?', 'The worker cannot infer absence from an incomplete scan, so removed_pages stays unchanged.'],
        ['What prevents an expired lease from making cancellation ineffective?', 'The application server closes the paired jobs row even if its former lease expired.'],
        ['How could this cancelled crawl be started again?', 'The owner retry route resets import_runs checkpoints and requeues the existing jobs row.']
      ]
    },
    'retry-a-failed-import': {
      basic: [
        ['Which identity is preserved by owner retry?', 'The application server reuses the existing import_runs and jobs identifiers for the restarted crawl.'],
        ['Where does a manually retried crawl begin?', 'The application server clears import_runs.cursor and sets space_index to zero before requeuing.'],
        ['What job state makes the retry claimable now?', 'The application server sets jobs.status pending and available_at to the current time.'],
        ['What happens to earlier source rows when retry is requested?', 'The application server retains imported_pages rows instead of deleting the prior crawl output.'],
        ['Which previous error indicator is cleared at retry?', 'The application server sets import_runs.last_error to null and retry_count to zero.']
      ],
      medium: [
        ['Which terminal runs does the manual route accept?', 'The application server accepts import_runs statuses failed, partial, or cancelled for retry.'],
        ['What happens to old per-page outcomes at retry time?', 'The application server leaves import_page_outcomes rows until later page observations overwrite them.'],
        ['Why can a replayed older source response not downgrade content?', 'The imported_pages upsert rejects incoming versions older than the stored source version.'],
        ['What makes an older worker attempt obsolete after retry?', 'The next jobs claim increments attempts before a worker may commit the restarted crawl.'],
        ['What happens to already active indexed chunks during the reset?', 'The application server leaves active document_chunks searchable until a later page transaction replaces them.']
      ],
      hard: [
        ['How can stale outcomes affect a same-run retry?', 'Old import_page_outcomes may survive if their pages are not observed in the restarted scan.'],
        ['Why does retry not resume from the old cursor?', 'The application server restarts the selected crawl by clearing import_runs cursor and space_index.'],
        ['What guards against a late response from a pre-retry attempt?', 'The worker requires current jobs.attempts and import_runs status before committing a batch.'],
        ['How is an unchanged page treated during the restarted scan?', 'The indexer can reuse active document_chunks when the source version and hash still match.'],
        ['What if the requested run is still active?', 'The application server returns a conflict instead of resetting an active import_runs row.']
      ]
    },
    'store-a-new-source-page': {
      basic: [
        ['What does the worker encrypt before storing a new page?', 'The import worker encrypts Confluence storage HTML into imported_pages.body_cipher for durable source storage.'],
        ['Which fields establish the local identity of one source page?', 'The import worker keys imported_pages by tenant_id, connection_id, and Confluence page_id.'],
        ['Where is the page version number first saved?', 'The import worker writes the validated source version number into imported_pages.version.'],
        ['Which row records that this run observed the page successfully?', 'The import worker writes import_page_outcomes.status imported for the run and page ID.'],
        ['What text is used to build search passages?', 'The indexing worker derives normalized text and document_chunks from the validated storage HTML.']
      ],
      medium: [
        ['How is a duplicate fetch of the same page handled?', 'The import worker upserts the existing imported_pages key instead of creating another source identity.'],
        ['What happens if the fetched page version is older than stored?', 'The imported_pages upsert preserves the newer stored version and skips indexing the stale fetch.'],
        ['What must be true before the page can be indexed?', 'The import worker reads imported_pages.version back and indexes only if it matches the fetched version.'],
        ['What happens to a tombstone when the page reappears?', 'The import worker deletes the matching removed_pages row in the valid page transaction.'],
        ['What if the page batch transaction fails after source insert?', 'The database rolls back imported_pages, indexing rows, outcomes, and the cursor checkpoint together.']
      ],
      hard: [
        ['Why must malformed HTML be rejected before a source insert?', 'The worker avoids a source-only imported_pages row when no indexable document_chunks can be prepared.'],
        ['How does the worker prevent writing after grant revocation?', 'The worker locks connections and confirms the grant before committing imported_pages changes.'],
        ['Why does retrieval not return the encrypted source body directly?', 'The application server reads active document_chunks only after grant, tombstone, and viewer-access checks.'],
        ['How can a newer page replace an earlier version atomically?', 'The worker inserts new document_versions and chunks before switching their active flags within one transaction.'],
        ['What source time is preserved when Confluence supplies it?', 'The import worker parses version.createdAt with timezone and saves imported_pages.source_modified_at.']
      ]
    },
    'reject-a-malformed-page': {
      basic: [
        ['What happens when one page lacks required storage HTML?', 'The worker writes a failed import_page_outcomes row for that page instead of indexing it.'],
        ['Does one malformed page stop all valid pages in the batch?', 'The worker continues processing other pages while retaining the malformed page failure outcome.'],
        ['Where does the failure appear in run progress?', 'The worker increments import_runs.pages_failed after recording the malformed page outcome.'],
        ['What source row is omitted for a newly malformed page?', 'The worker does not insert imported_pages for a page that fails preparation.'],
        ['What is kept from an older valid version of that page?', 'Previously active document_chunks remain available if a newer malformed response cannot be indexed.']
      ],
      medium: [
        ['How is a failed page distinguished from a failed page-list request?', 'The worker records one import_page_outcomes failure but can still checkpoint a valid list batch.'],
        ['What makes later missing-page cleanup unsafe after a page failure?', 'A failed import_page_outcomes row makes the scan partial rather than completely clean.'],
        ['What does the worker save as diagnostic detail?', 'The worker stores a bounded page error in import_page_outcomes.error for owner inspection.'],
        ['If a later run sees valid HTML, what changes?', 'The worker stores imported_pages and changes the new run outcome to imported.'],
        ['When does the browser learn about this page failure?', 'The application server reads run counters and outcomes after the worker commits the batch.']
      ],
      hard: [
        ['Why should a malformed page not become a removed-page tombstone?', 'The worker observed its page ID but could not prepare content, so absence is unproven.'],
        ['What if the outcome insert fails during the batch?', 'The database rolls back the outcome and checkpoint, leaving the batch retryable.'],
        ['What if only one page in a valid list is malformed?', 'The worker commits valid siblings while recording the one failed import_page_outcomes row.'],
        ['How is a prior active version protected from malformed replacement?', 'The worker avoids switching document_versions.active when new content cannot produce valid chunks.'],
        ['Why can the owner still search some older content?', 'The application server may read existing active chunks after current grant and page-access checks.']
      ]
    },
    'normalize-a-page-for-indexing': {
      basic: [
        ['Where does HTML normalization run?', 'The indexing worker converts Confluence storage HTML to text in memory before database inserts.'],
        ['Where is the resulting normalized text saved?', 'The indexing worker saves the normalized page text in document_versions.normalized_text.'],
        ['What identifies the original HTML content for reuse?', 'The indexing worker hashes the storage HTML and writes document_versions.source_hash.'],
        ['Why are headings retained in normalized output?', 'The indexing worker keeps heading structure so document_chunks can carry useful heading_path values.'],
        ['Does normalization itself grant search access?', 'The application server still checks active chunks, grants, tombstones, and viewer page permission.']
      ],
      medium: [
        ['What happens to script or layout markup during normalization?', 'The indexing worker removes script and layout markup before writing searchable document_versions.normalized_text.'],
        ['How is the normalized text linked back to source?', 'The worker stores document_versions with the tenant, connection, page ID, and source version.'],
        ['What if the HTML yields no indexable text?', 'The worker rejects page preparation before creating a searchable document_versions row.'],
        ['How do normalized offsets support later citations?', 'The worker records document_chunks.source_start and source_end as character positions within document_versions.normalized_text.'],
        ['What triggers normalization again for a same-version page?', 'The worker rebuilds document_versions when the incoming storage HTML has a different source_hash.']
      ],
      hard: [
        ['Why compare hashes of source HTML rather than only titles?', 'A title-only change can update document_versions.title without replacing document_chunks content.'],
        ['How does the worker avoid publishing incomplete normalized content?', 'The batch transaction activates document_versions only after valid chunks and embeddings are inserted.'],
        ['What happens if normalization fails mid-batch?', 'The database rolls back the page transaction and leaves the prior active version searchable.'],
        ['Why do offsets refer to normalized text?', 'The search passage and citation span are slices of document_versions.normalized_text, not raw HTML.'],
        ['How is normalization separated from the browser?', 'The application server serves saved active chunks, while the indexing worker prepares page text.']
      ]
    },
    'split-normalized-text-into-chunks': {
      basic: [
        ['Where is each finished passage stored?', 'The indexing worker inserts one document_chunks row per prepared passage and ordinal.'],
        ['How is a passage attached to its source version?', 'The worker writes document_chunks.document_version_id so each passage references its matching document_versions row.'],
        ['What identifies the order of passages within a page?', 'The worker assigns document_chunks.ordinal starting with zero for the first passage.'],
        ['What preserves the section context of a passage?', 'The worker stores each passage’s heading hierarchy in document_chunks.heading_path for retrieval context.'],
        ['Where does the complete normalized page remain available?', 'The worker stores the complete prepared page text in document_versions.normalized_text before splitting passages.']
      ],
      medium: [
        ['What causes a group of blocks to become a finished chunk?', 'The worker flushes a document_chunks passage when a heading or token limit requires it.'],
        ['How are passage boundaries tied to source text?', 'The worker records document_chunks.source_start and source_end as normalized character offsets.'],
        ['What does token_count represent for one chunk?', 'The worker stores a regular-expression word count in document_chunks.token_count for size accounting.'],
        ['How does the splitter avoid losing context at a boundary?', 'The worker overlaps a small final block or word window between adjacent document_chunks rows.'],
        ['What happens if a page has no indexable passage?', 'The worker rejects preparation rather than writing an empty document_chunks set.']
      ],
      hard: [
        ['Why should retrieval return a chunk instead of a whole page?', 'The application server can cite a focused document_chunks passage with its heading and version.'],
        ['What if new content changes a chunk boundary?', 'The worker replaces affected document_chunks rows before activating the new version.'],
        ['How does a source offset differ from a byte offset in HTML?', 'The worker measures document_chunks offsets as character positions in document_versions.normalized_text rather than HTML bytes.'],
        ['Why keep chunker_version with each passage?', 'The worker labels document_chunks with the splitting algorithm used for that stored passage.'],
        ['What makes the chunk operation transactional with import progress?', 'The worker commits document_chunks inserts and import_runs.cursor in the same page batch.']
      ]
    },
    'compute-a-chunk-embedding': {
      basic: [
        ['Which process calculates the stored chunk vector?', 'The indexing worker computes document_chunks.embedding locally from the prepared passage text.'],
        ['How many positions are in the local vector?', 'The indexing worker writes a normalized 384-dimensional value into document_chunks.embedding for vector comparison.'],
        ['Where is the algorithm identifier recorded?', 'The indexing worker sets document_chunks.embedding_model to local-hash-384-v1 so retrieval knows the vector scheme.'],
        ['Which field remains available for lexical search?', 'PostgreSQL derives document_chunks.search_vector from the saved passage content for lexical search.'],
        ['What does the application server embed at query time?', 'The application server converts the question with the same local function used for chunks.']
      ],
      medium: [
        ['How are individual words mapped into vector slots?', 'The indexing worker hashes casefolded words with SHA-256 before incrementing vector positions.'],
        ['What operation makes the vector unit length?', 'The indexing worker divides slot counts by their L2 norm before insertion.'],
        ['Why does the worker save both text and vector?', 'The document_chunks row supports lexical matching and vector comparison from one passage.'],
        ['What happens when the same active source hash reappears?', 'The indexer reuses existing document_chunks instead of recalculating matching vectors.'],
        ['Which rows can the vector index search?', 'The partial HNSW index covers active document_chunks rows for candidate retrieval.']
      ],
      hard: [
        ['Does this vector require an external embedding service?', 'The indexing worker performs local CPU hashing and writes document_chunks without a vendor request.'],
        ['Why is the vector a limited semantic signal?', 'The local hash counts words, so document_chunks.embedding does not model general language meaning.'],
        ['What if inserting a chunk vector fails?', 'The database rolls back the batch before document_versions and chunks become active.'],
        ['How does retrieval use the saved vector safely?', 'The application server ranks active chunks and then checks grant, tombstone, and viewer access.'],
        ['Why keep embedding_model alongside embedding?', 'The worker records the vector scheme so future document_chunks values are not silently mixed.']
      ]
    },
    'publish-a-new-document-version': {
      basic: [
        ['What is staged before the active version switches?', 'The indexing worker inserts new document_versions and document_chunks rows in inactive state.'],
        ['What happens to the previously active version?', 'The indexing worker sets old document_versions.active and its chunk flags to false.'],
        ['What happens to the fully built new version?', 'The indexing worker sets new document_versions.active and its chunk flags to true.'],
        ['Which process later reads the published passages?', 'The application server searches active document_chunks while answering a viewer question.'],
        ['When do the new flags become visible together?', 'The database exposes the activation changes after the worker commits the page batch transaction.']
      ],
      medium: [
        ['Why are new chunks initially inactive?', 'The worker keeps incomplete document_chunks out of search until every passage is inserted.'],
        ['Which two active checks does retrieval apply?', 'The application server requires both document_versions.active and document_chunks.active for candidates.'],
        ['What if an existing version has the same hash and is already active?', 'The indexer updates document_versions.title and returns without replacing any existing document_chunks rows.'],
        ['What if an older matching version exists but is inactive?', 'The indexer can reactivate its document_versions row and existing document_chunks after switching flags.'],
        ['Which source state changes in the same transaction?', 'The worker upserts imported_pages.version and records import_page_outcomes before the batch commits.']
      ],
      hard: [
        ['What if the final new chunk insert fails?', 'The page transaction rolls back, leaving the prior active document_versions and chunks searchable.'],
        ['Why is activation after chunk insertion important?', 'The worker prevents the application server from observing a half-built document version.'],
        ['Can an active version alone bypass source access rules?', 'The application server also verifies connection grant, tombstone absence, and viewer page access.'],
        ['What happens to old version rows after a successful switch?', 'Historical document_versions may remain stored while only the new active version is searchable.'],
        ['How is a newer version protected from an older delayed fetch?', 'The imported_pages upsert refuses to downgrade before the indexer considers publication.']
      ]
    },
    'skip-unchanged-source-content': {
      basic: [
        ['What can change even when page HTML is unchanged?', 'The worker refreshes imported_pages.title and document_versions.title for the observed page.'],
        ['Which comparison identifies unchanged page content?', 'The indexer compares document_versions.source_hash with the hash of incoming storage HTML.'],
        ['What happens to existing vectors on this fast path?', 'The indexer leaves existing document_chunks.embedding values and passage rows unchanged for the matching hash.'],
        ['Is this page still counted as observed?', 'The worker writes import_page_outcomes.status imported to record this page observation in the current run.'],
        ['What source version condition is required?', 'The matching document_versions row must have the same source version and be active.']
      ],
      medium: [
        ['Why can a title change avoid chunk rebuilding?', 'The indexer updates document_versions.title while retaining the same source_hash and chunks.'],
        ['What may the imported source upsert refresh?', 'The worker can update imported_pages.body_cipher, title, and source_modified_at at the same version.'],
        ['What if the matching version is inactive?', 'The indexer reactivates its document_versions and chunks instead of taking the active fast path.'],
        ['What if same-version HTML has a different hash?', 'The indexer replaces document_chunks for that version before publishing its new content.'],
        ['What happens to a matching removal tombstone?', 'The worker deletes removed_pages for a valid reobserved source page.']
      ],
      hard: [
        ['How does this branch reduce import cost?', 'The worker avoids deleting, inserting, and embedding document_chunks for an unchanged active hash.'],
        ['What if a later transaction fails after the title refresh?', 'The database rolls back imported_pages, document_versions.title, and page outcome changes together.'],
        ['Why does a different version number avoid the fast path?', 'The indexer identifies document_versions by page and version before comparing the source hash.'],
        ['Does a matching hash eliminate live viewer checks?', 'The application server still checks current grant, tombstone, and Confluence page permission.'],
        ['What does a changed API title mean for search display?', 'The application server reads the refreshed active document_versions.title with the reused chunks.']
      ]
    },
    'import-a-newer-page-version': {
      basic: [
        ['How is a fetched version 8 stored over version 7?', 'The worker updates imported_pages.version to eight and replaces its encrypted source body.'],
        ['Where is the new normalized text recorded?', 'The indexer inserts a version-eight document_versions row containing normalized page text.'],
        ['Where are the new passages stored?', 'The indexer inserts version-eight document_chunks with ordinals, offsets, headings, and vectors.'],
        ['What happens to version-seven search flags?', 'The indexer turns off active flags on version-seven document_versions and chunks.'],
        ['What does the current run record after success?', 'The worker sets import_page_outcomes.status imported for the version-eight page observation.']
      ],
      medium: [
        ['Why does an older response not overwrite version eight?', 'The imported_pages upsert compares source versions and rejects a delayed version-seven update.'],
        ['What check follows the source upsert?', 'The worker reads imported_pages.version back and indexes only the fetched version still stored.'],
        ['When do new chunks become searchable?', 'The indexer activates version-eight document_chunks only after all new inserts succeed.'],
        ['What happens if version-eight HTML is malformed?', 'The worker records a failed page outcome and keeps version-seven active search rows.'],
        ['How is the removal marker handled for a reappearing page?', 'The worker deletes removed_pages for that page in the successful page transaction.']
      ],
      hard: [
        ['What if insertion fails after the source row changes?', 'The batch transaction rolls imported_pages and indexing changes back to version seven.'],
        ['Can version seven remain stored after version eight publishes?', 'Historical document_versions can remain, but only version-eight chunks satisfy active retrieval filters.'],
        ['Why is version read-back necessary after the conditional upsert?', 'The worker avoids indexing a stale fetch when imported_pages already holds a newer version.'],
        ['Does publication alone authorize a viewer to read the page?', 'The application server still verifies the grant, tombstone, and live Confluence permission.'],
        ['Which checkpoint shares the new-version transaction?', 'The worker advances import_runs.cursor only with the committed source and index writes.']
      ]
    },
    'remove-a-missing-source-page': {
      basic: [
        ['When may the worker conclude a source page is missing?', 'The worker compares stored pages with outcomes only after every selected space scans cleanly.'],
        ['Which row records the local exclusion?', 'The worker inserts removed_pages with the missing page identity and removal time.'],
        ['What happens to the stored source row?', 'The worker deletes matching imported_pages after recording the missing-page tombstone.'],
        ['What happens to linked indexed versions?', 'Foreign key cascades delete document_versions and document_chunks with the removed source page.'],
        ['What does retrieval check before showing a candidate?', 'The application server excludes any page with a matching removed_pages tombstone.']
      ],
      medium: [
        ['Why does one malformed page block missing-page reconciliation?', 'The worker sees a failed import_page_outcomes row and cannot treat the scan as complete.'],
        ['What identifies an old page not observed this run?', 'The worker finds imported_pages without matching import_page_outcomes in the completed run.'],
        ['What happens to captured model context when a page is deleted?', 'The worker purges evaluation_captures for the tenant because captures may include removed text.'],
        ['What happens when a removed page reappears later?', 'The worker recreates imported_pages and active chunks, then deletes its removed_pages marker.'],
        ['When is the next scan schedule updated?', 'The worker updates sync_schedules after clean reconciliation and closes the completed run.']
      ],
      hard: [
        ['Why is an empty response batch insufficient proof of deletion?', 'The worker needs a complete selected-space scan with no failed outcomes before deleting pages.'],
        ['What if the tombstone insert succeeds but source deletion fails?', 'The database transaction rolls back both removed_pages and imported_pages changes when source deletion fails.'],
        ['Why can a same-run retry complicate absence detection?', 'Old import_page_outcomes can persist after retry and make an unseen page appear observed.'],
        ['Why are surviving pages still checked against live permissions?', 'A clean crawl proves source presence, while the application must verify viewer-specific access.'],
        ['What if the scan is cancelled before its final space?', 'The worker skips removed_pages reconciliation because the run never proved complete coverage.']
      ]
    }
  };

  const authoredDistractors = {
    'confluence-rate-limit': {
      basic: [
        ['The worker adds 30 seconds to jobs.lease_until while leaving the job running.', 'The worker advances import_runs.cursor and retries the next page batch in 30 seconds.', 'The worker moves sync_schedules.next_run_at forward and closes the current jobs row.'],
        ['The application server reads jobs.lease_until as the owner-facing reason for the paused crawl.', 'The application server reads connections.grant_status as rate_limited after Confluence throttles requests.', 'The application server reads imported_pages.version to infer whether the run is rate_limited.'],
        ['The worker clears import_runs.cursor and starts the first selected space after the delay.', 'The worker advances import_runs.cursor despite receiving no usable page-list response.', 'The worker copies jobs.available_at into import_runs.cursor as a retry checkpoint.'],
        ['The worker keeps jobs.status running and lengthens its old lease for the delay.', 'The worker marks jobs.status done and creates a new pending job for the retry.', 'The worker marks jobs.status failed until the owner explicitly restarts the crawl.'],
        ['The worker inserts an empty imported_pages row to mark the throttled page batch.', 'The worker creates document_chunks placeholders for pages expected after the delay.', 'The worker writes failed import_page_outcomes for every page in the throttled response.']
      ],
      medium: [
        ['The worker retries immediately by setting jobs.available_at to the current time.', 'The worker applies a one-hour wait to jobs.available_at whenever the header is absent.', 'The worker sets import_runs.cursor to a two-second marker instead of delaying jobs.'],
        ['The worker accepts any header duration and keeps jobs unavailable for that full interval.', 'The worker truncates the parsed header to 60 seconds before setting jobs.available_at.', 'The worker ignores oversized headers and makes the pending job immediately claimable.'],
        ['The application server starts a new import_runs row from the first selected space.', 'The worker resumes with the next cursor although the throttled batch did not commit.', 'The worker keeps the old lease and retries without a fresh jobs claim.'],
        ['The worker increments import_runs.cursor after the second throttle before delaying again.', 'The worker marks jobs failed on the second 429 and requires manual owner retry.', 'The worker deletes the existing jobs row and inserts a replacement with a new ID.'],
        ['The worker quarantines connections.grant_status because every 429 revokes authorization.', 'The worker deletes the grant ciphertext and requires a new browser OAuth callback.', 'The worker marks imported_pages removed because the rate limit hides source pages.']
      ],
      hard: [
        ['The worker advances import_runs.cursor whenever connections tokens are refreshed successfully.', 'The worker must roll back refreshed connections tokens if Confluence later returns 429.', 'The worker replaces imported_pages bodies while leaving both run and queue state untouched.'],
        ['The jobs claim query ignores available_at whenever lease_until has been cleared.', 'The jobs claim query treats rate_limited import_runs as immediately claimable pending work.', 'The application server grants the released lease to another worker before its delay ends.'],
        ['The owner cancel route leaves jobs pending so the delayed worker can finish its batch.', 'The cancel route changes only import_runs while jobs remains claimable after its delay.', 'The worker ignores a cancelled import_runs row if it has already fetched an HTTP response.'],
        ['The worker guesses a later cursor from the Retry-After header before the next request.', 'The worker uses the page title to infer which batch Confluence already processed.', 'The worker starts the next selected space because throttling counts as a completed batch.'],
        ['A restarted worker relies on the prior process memory to recover the retry deadline.', 'The browser repeats the initial import request to recreate the lost delay and cursor.', 'The restarted worker reads the last HTTP response body instead of durable jobs state.']
      ]
    },
    'transient-page-request-failure': {
      basic: [
        ['The worker clears import_runs.last_error because no page row was inserted.', 'The worker stores the HTTP exception in document_chunks.content as a search warning.', 'The worker writes the request failure into connections.grant_status as revoked.'],
        ['The worker extends jobs.lease_until and keeps the failed attempt running.', 'The worker changes sync_schedules.next_run_at without releasing the claimed jobs row.', 'The worker closes jobs as done and asks the browser to enqueue a fresh import.'],
        ['The worker inserts placeholder imported_pages for pages it expected from Confluence.', 'The worker deletes imported_pages in the selected space after a request timeout.', 'The worker updates imported_pages.version using the last cached page-list response.'],
        ['The application server shows import_runs.status completed because the request already ran.', 'The application server shows jobs.status done and hides the saved request error.', 'The application server reads connections.grant_status as invalid after any network timeout.'],
        ['The worker resets import_runs.cursor to null and starts the first selected space.', 'The worker guesses the next cursor using the last imported_pages.page_id.', 'The worker advances import_runs.cursor because a request was attempted successfully.']
      ],
      medium: [
        ['The worker waits one minute for every transient request error before retrying.', 'The worker makes jobs.available_at immediately due after the first timeout.', 'The worker stores the delay in import_runs.cursor instead of jobs.available_at.'],
        ['The worker still uses two seconds because retry timing ignores failure count.', 'The worker uses a four-second delay because the third failure repeats the second.', 'The worker marks jobs failed immediately on the third request failure.'],
        ['The worker checks document_chunks.ordinal to decide whether its claim is current.', 'The worker trusts its old lease without comparing the jobs attempt generation.', 'The worker checks imported_pages.version instead of the queue claim before updating state.'],
        ['The worker records one failed page outcome and advances the list cursor anyway.', 'The worker treats the malformed list as an empty valid space and completes it.', 'The worker deletes imported_pages because no trustworthy page IDs were returned.'],
        ['The worker clears import_runs.last_error as soon as jobs becomes pending again.', 'The browser clears the run error when the owner opens the status page.', 'The worker copies the old request error into each imported_pages row after recovery.']
      ],
      hard: [
        ['Worker A resets jobs.status despite its attempt being older than Worker B’s.', 'Worker A overwrites import_runs.cursor because its prior HTTP request has returned.', 'Worker A marks jobs.done without verifying the current attempt generation.'],
        ['The next worker reads an uncommitted cursor and skips the failed page batch.', 'The next worker trusts the previous process memory for the uncommitted retry delay.', 'The browser reconstructs the failed jobs row because the transaction did not commit.'],
        ['The worker inserts removed_pages tombstones for IDs absent from the failed payload.', 'The worker treats a network timeout as proof that the selected Confluence space is empty.', 'The worker deletes active document_chunks when the page-list JSON cannot be parsed.'],
        ['The worker removes earlier imported_pages because the latest request failed.', 'The worker deactivates all document_versions until a later request succeeds.', 'The worker deletes active chunks when jobs.available_at moves into the future.'],
        ['The worker keeps jobs pending indefinitely after the fifth ordinary failure.', 'The worker resets import_runs.retry_count to zero after the fifth failed request.', 'The worker treats the fifth timeout as a 429 and applies Retry-After instead.']
      ]
    },
    'exhaust-import-retries': {
      basic: [
        ['The worker resets import_runs.retry_count to zero when the fifth request fails.', 'The worker increments jobs.attempts but leaves import_runs.retry_count at four.', 'The worker stores the fifth failure in imported_pages.version instead of retry_count.'],
        ['The worker leaves import_runs.status pending so the queue retries a sixth time.', 'The worker changes import_runs.status to completed because old batches remain stored.', 'The worker marks import_runs.status rate_limited for every fifth request error.'],
        ['The worker leaves jobs.status pending with another available_at backoff.', 'The worker marks jobs.status done while keeping import_runs pending.', 'The worker creates a new pending jobs row with the same import run identity.'],
        ['The worker deletes imported_pages after the fifth timeout to clear stale data.', 'The worker marks every earlier page outcome removed despite an incomplete scan.', 'The worker deactivates all document_chunks when import_runs.status becomes failed.'],
        ['The worker automatically resets the failed jobs row as soon as available_at passes.', 'The browser must reconnect the entire Confluence grant before a failed job can retry.', 'The worker creates a new import run without an owner action after the terminal failure.']
      ],
      medium: [
        ['The claim query selects failed jobs whenever their available_at time has passed.', 'The claim query selects jobs by lease_until alone, regardless of failed status.', 'The browser directly changes jobs.status to pending on the next status refresh.'],
        ['The worker advances import_runs.cursor to the next page batch after timeout.', 'The worker resets import_runs.cursor to null as part of the fifth failure.', 'The worker copies jobs.available_at into import_runs.cursor as a resume marker.'],
        ['The worker inserts removed_pages for all IDs not returned by the failed request.', 'The worker deletes old imported_pages rows before recording terminal status.', 'The worker treats a failed scan as a clean completed space for reconciliation.'],
        ['The application server creates a fresh import_runs ID for the same failed crawl.', 'The application server requeues jobs but leaves retry_count at its terminal value.', 'The application server resumes from the failed import_runs cursor without reset.'],
        ['The 429 branch increments count to five and marks jobs failed immediately.', 'The 429 branch quarantines connections instead of scheduling another request.', 'The 429 branch advances import_runs.cursor because Retry-After confirms the batch.']
      ],
      hard: [
        ['The worker deactivates old document_versions on any terminal request error.', 'The application server hides all document_chunks whenever import_runs.status is failed.', 'The failed jobs row cascades deletion to earlier indexed page versions.'],
        ['The stale worker updates import_runs because its HTTP request began before failure.', 'The stale worker ignores jobs.attempts when import_runs is already failed.', 'The browser lease timestamp alone authorizes the stale worker to overwrite status.'],
        ['The worker proceeds using old token ciphertext even though connections is unusable.', 'The failed-run retry marks the grant active without an OAuth refresh.', 'The browser session role can substitute for a valid Confluence connection grant.'],
        ['The retry route preserves import_runs.cursor to continue the failed batch.', 'The retry route creates a new jobs ID and keeps the old run checkpoint.', 'The retry route deletes selected space_ids and lets the worker choose any space.'],
        ['The fifth failed request immediately inserts removed_pages for unobserved IDs.', 'The worker reconciles missing pages from the stale failed-run outcomes alone.', 'The application server deletes absent pages when the owner views failed status.']
      ]
    },
    'cancel-an-active-import': {
      basic: [
        ['Any viewer can cancel because jobs has a readable status endpoint.', 'The Confluence page author cancels directly by editing source page metadata.', 'The import worker cancels a run only when the browser tab is closed.'],
        ['The application server marks import_runs completed to show no more work remains.', 'The application server leaves import_runs running until the worker lease naturally expires.', 'The application server changes only jobs.status and lets import_runs infer cancellation later.'],
        ['The application server leaves jobs pending so a later worker can finish the interrupted batch.', 'The application server deletes jobs and creates a new failed row for audit history.', 'The application server extends jobs.lease_until so the current worker can finish first.'],
        ['The cancel route deletes imported_pages written before the owner request.', 'The cancel route deactivates every document_chunks row from the interrupted crawl.', 'The cancel route inserts removed_pages for pages not reached by the worker.'],
        ['The application server writes failed import_page_outcomes for all pages still in flight.', 'The worker records one page outcome to represent the entire owner cancellation.', 'The browser creates a removed_pages tombstone for the unfinished page request.']
      ],
      medium: [
        ['The application server clears import_runs.cursor so cancellation leaves no progress trace.', 'The application server advances import_runs.cursor to the next space while closing the job.', 'The application server copies jobs.attempts into import_runs.space_index as cancel history.'],
        ['The application server permits cancellation of completed, failed, and already cancelled runs.', 'The application server permits cancellation only after a worker has claimed jobs as running.', 'The application server permits any run with a saved cursor, regardless of status.'],
        ['The worker commits the fetched page before checking import_runs.status.', 'The worker trusts its old jobs lease after cancellation and advances cursor.', 'The worker waits for the browser to resend cancel before skipping page writes.'],
        ['The application server updates only import_runs and waits for the queue to infer cancellation.', 'The application server updates only jobs, leaving owner status as running until timeout.', 'The application server deletes both control rows so no state can be displayed.'],
        ['The application server returns a new jobs lease and lets the browser poll for final status.', 'The application server returns an empty response while import_runs remains running.', 'The application server returns source page rows instead of the cancelled run view.']
      ],
      hard: [
        ['The application server rolls back all earlier imported_pages when cancellation eventually commits.', 'The worker removes all document_versions from a batch already committed.', 'The browser decides which earlier page batches to undo after cancelling.'],
        ['The worker commits the response because HTTP began before the owner cancelled.', 'The worker checks only jobs.lease_until and ignores import_runs.status.', 'The application server waits for Confluence to finish before committing the cancel transaction.'],
        ['The worker inserts removed_pages for every source not yet crawled at cancellation.', 'The worker treats cancellation as a clean completed import for missing-page cleanup.', 'The application server deletes old source rows to restore a pre-import state.'],
        ['The expired jobs lease prevents the owner from changing import_runs.status.', 'The application server only clears jobs.lease_until and leaves jobs pending.', 'The queue creates a fresh jobs row before accepting the owner cancel request.'],
        ['The worker resumes the cancelled run automatically from its saved cursor.', 'The retry route creates a new connection and discards the old run identity.', 'The owner must delete imported_pages before a cancelled crawl can restart.']
      ]
    },
    'retry-a-failed-import': {
      basic: [
        ['The application server creates a new import_runs ID but reuses the old jobs ID.', 'The application server creates a new jobs ID while preserving the old failed run.', 'The application server rotates both IDs and removes the old outcome history.'],
        ['The application server resumes from the old import_runs.cursor without revisiting earlier spaces.', 'The application server sets space_index to the final selected space before requeueing.', 'The application server derives a restart cursor from imported_pages.page_id instead of clearing it.'],
        ['The application server keeps jobs.status failed but moves available_at to the current time.', 'The application server sets jobs running and creates a worker lease during the HTTP retry call.', 'The application server leaves jobs.pending with its old delayed availability timestamp.'],
        ['The application server deletes imported_pages before allowing the worker to revisit the space.', 'The application server turns every stored page into a removed_pages tombstone at retry.', 'The application server clears all document_chunks so no prior content can be searched.'],
        ['The application server preserves import_runs.last_error so the new attempt appears failed.', 'The application server copies retry_count into jobs.available_at as a delay value.', 'The application server increments retry_count before the worker makes the first new request.']
      ],
      medium: [
        ['The application server accepts pending, running, and rate_limited runs for manual retry.', 'The application server accepts completed runs and creates duplicate active work.', 'The application server accepts any import_runs row with a non-null cursor regardless of status.'],
        ['The application server deletes all import_page_outcomes before requeuing the same run.', 'The application server converts old outcomes into removed_pages markers during retry.', 'The worker copies old outcomes to a new run ID before its first claim.'],
        ['The imported_pages upsert replaces version eight with a delayed version seven response.', 'The worker uses jobs.attempts rather than source version to choose which page wins.', 'The application server deletes the source row so every replayed page can overwrite freely.'],
        ['The old worker remains authorized because the run and jobs IDs are unchanged.', 'The browser increments jobs.attempts before it sends the retry request.', 'The worker chooses a new page ID to fence the old attempt instead of jobs.attempts.'],
        ['The application server deactivates every document_chunks row before the next crawl starts.', 'The application server deletes document_versions but retains their orphaned chunks.', 'The application server marks old active chunks as removed_pages before any source check.']
      ],
      hard: [
        ['The retry route clears all old outcomes so no stale observation can remain.', 'The worker treats an old outcome as absent even if it is keyed to the same run.', 'The application server creates a new run ID automatically, preventing any outcome reuse.'],
        ['The application server preserves cursor and resumes only the failed page batch.', 'The application server uses jobs.available_at as the cursor for the first selected space.', 'The application server changes the selected connection instead of resetting the run checkpoint.'],
        ['The stale worker can commit because the retried run reuses its original ID.', 'The stale worker checks only imported_pages.version before writing the batch.', 'The browser session token decides whether an older jobs.attempts value is current.'],
        ['The indexer always deletes and recomputes chunks for the same active hash.', 'The worker skips source validation because old imported_pages already exists.', 'The application server recomputes document_chunks while serving the status page.'],
        ['The application server resets the active import_runs row and creates a second pending jobs claim.', 'The application server silently ignores the request while returning a successful retry status.', 'The worker changes jobs.status to pending without checking the active run.']
      ]
    },
    'store-a-new-source-page': {
      basic: [
        ['The worker writes plaintext HTML into imported_pages.body_cipher for direct database search.', 'The worker encrypts a document_chunks passage instead of the full Confluence storage body.', 'The worker stores source HTML only in the jobs payload until indexing finishes.'],
        ['The worker keys imported_pages by page title, source version, and worker attempt.', 'The worker keys imported_pages by browser session, run ID, and page ordinal.', 'The worker keys imported_pages by space ID, chunk number, and citation label.'],
        ['The worker saves the source version number only in document_chunks.ordinal.', 'The worker records the source version in jobs.attempts rather than imported_pages.', 'The worker infers source version from imported_pages.updated_at without storing it.'],
        ['The worker records the page as imported only in imported_pages.title.', 'The worker marks jobs.status imported for each fetched Confluence page.', 'The worker records the observation in removed_pages instead of import_page_outcomes.'],
        ['The browser derives search passages from imported_pages.body_cipher for each query.', 'The application server chunks raw Confluence HTML when a viewer asks a question.', 'The worker indexes the page title alone without processing its storage HTML.']
      ],
      medium: [
        ['The worker creates a second imported_pages row using the newer version as its key.', 'The worker changes the Confluence page ID so the old source row stays untouched.', 'The worker replaces the connection ID to keep both copies of the same page.'],
        ['The imported_pages upsert replaces the newer stored body with the older response.', 'The worker always indexes the incoming older response regardless of stored version.', 'The worker deletes the newer imported_pages row before saving any stale version.'],
        ['The worker indexes the fetched body without comparing imported_pages.version after upsert.', 'The worker indexes only when jobs.attempts equals the Confluence source version.', 'The worker indexes only when imported_pages.updated_at is newer than the HTTP response.'],
        ['The worker clears removed_pages whenever any page-list endpoint returns HTTP 200.', 'The application server clears tombstones whenever a browser opens the Data tab.', 'The worker deletes removed_pages before validating the reappearing page content.'],
        ['Only the imported_pages insert rolls back while document_chunks and cursor survive.', 'The worker commits import_runs.cursor before attempting the source insert transaction.', 'The database retains a failed import_page_outcomes row after rolling back the batch.']
      ],
      hard: [
        ['The worker inserts imported_pages first and leaves it without chunks on parse failure.', 'The worker marks a malformed body as a successful imported page outcome.', 'The worker stores empty document_chunks placeholders when body preparation fails.'],
        ['The worker trusts its cached connections grant without checking revocation at write time.', 'The browser session alone authorizes imported_pages writes after Confluence revokes access.', 'The worker checks document_chunks.active instead of connections before accepting source data.'],
        ['The application server decrypts imported_pages.body_cipher and returns it to every viewer.', 'The application server treats active chunks as proof of current Confluence permission.', 'The application server skips tombstone checks when the page row is encrypted.'],
        ['The worker activates the new document_versions row before any chunks are inserted.', 'The worker publishes version eight while still computing its final chunk vector.', 'The worker commits imported_pages separately from the index activation transaction.'],
        ['The worker stores version.createdAt in jobs.available_at as the next crawl time.', 'The worker treats the source timestamp as the import_runs cursor for pagination.', 'The worker drops the source modification time because only page titles are indexed.']
      ]
    },
    'reject-a-malformed-page': {
      basic: [
        ['The worker inserts malformed HTML into imported_pages and marks the outcome imported.', 'The worker deletes a prior active document_versions row because this body is malformed.', 'The worker records the malformed page only by changing jobs.status to failed.'],
        ['The worker stops the entire job immediately after one malformed page in a valid list.', 'The worker discards all valid siblings and retries the whole list as a request failure.', 'The worker marks the connection grant invalid whenever one page body cannot parse.'],
        ['The worker increments jobs.attempts to count each malformed page in the batch.', 'The worker changes import_runs.retry_count instead of pages_failed for a page error.', 'The worker records page failures only in imported_pages.version without a run counter.'],
        ['The worker saves a malformed source body in imported_pages for later browser repair.', 'The worker inserts an empty imported_pages row before page validation finishes.', 'The worker creates a source row with null body_cipher and indexes its title alone.'],
        ['The worker deactivates prior chunks when a newer malformed body is fetched.', 'The worker deletes every document_versions row for the malformed source page.', 'The worker replaces prior chunk content with the parsing error message.']
      ],
      medium: [
        ['The worker retries the entire page-list request instead of recording one failed outcome.', 'The worker treats the malformed page as a Confluence 429 and delays jobs.available_at.', 'The worker marks import_runs failed without checkpointing other valid pages.'],
        ['The worker removes old pages because a failed outcome proves the scan is clean.', 'The worker ignores failed outcomes when reconciling missing imported_pages rows.', 'The worker inserts removed_pages for the malformed page before finishing the scan.'],
        ['The worker stores the page error only in transient process logs, not the database.', 'The worker writes the parser error into connections.access_cipher for later review.', 'The worker stores the error in document_chunks.content as a searchable passage.'],
        ['The worker keeps the page outcome failed even after valid HTML is observed later.', 'The worker updates jobs.status imported instead of recording a new page outcome.', 'The worker restores an old source body without checking the new valid response.'],
        ['The browser reads only document_chunks.active to count page parsing failures.', 'The application server infers failed pages from missing imported_pages keys alone.', 'The application server reads connections.grant_status as the count of malformed pages.']
      ],
      hard: [
        ['The worker treats malformed content as absence and inserts removed_pages immediately.', 'The worker deletes imported_pages because no valid chunk came from this observation.', 'The worker marks every page in the selected space removed after one parse error.'],
        ['The outcome row persists while import_runs.cursor rolls back to the previous batch.', 'The worker advances import_runs.cursor even though the outcome insert failed.', 'The database keeps a half-written document_versions row after the batch rollback.'],
        ['The worker drops valid sibling pages when one item in a valid list fails parsing.', 'The worker treats all siblings as failed outcomes before committing the cursor.', 'The worker creates source rows for valid siblings but leaves their chunks uncommitted.'],
        ['The worker deactivates old document_versions before it knows whether new HTML parses.', 'The worker publishes an empty new version to replace the malformed source response.', 'The worker clears prior document_chunks when the failed outcome is written.'],
        ['The application server returns old chunks without checking the current grant.', 'The application server treats a prior active chunk as proof of live viewer access.', 'The browser decrypts the old imported_pages body to bypass the malformed update.']
      ]
    },
    'normalize-a-page-for-indexing': {
      basic: [
        ['The application server normalizes raw HTML when a viewer opens a citation.', 'PostgreSQL normalizes the page body only after document_chunks becomes active.', 'The browser strips Confluence markup before posting the import request.'],
        ['The worker saves normalized text in jobs.payload beside its queue lease.', 'The worker stores normalized text only in imported_pages.body_cipher.', 'The worker writes normalized text into document_chunks.embedding instead of a version row.'],
        ['The worker hashes the browser session token to identify the page body.', 'The worker uses document_chunks.ordinal as the digest of source HTML.', 'The worker stores the Confluence page title as document_versions.source_hash.'],
        ['The worker discards headings before building document_chunks.heading_path.', 'The worker stores headings only in imported_pages.title and never in chunks.', 'The application server reconstructs heading context from raw HTML at query time.'],
        ['The application server returns every normalized version without access checks.', 'The worker treats document_versions.normalized_text as a viewer permission grant.', 'The browser bypasses tombstones when a normalized text row already exists.']
      ],
      medium: [
        ['The worker retains scripts and navigation markup in normalized search passages.', 'The application server removes layout markup each time a viewer asks a question.', 'The worker writes raw HTML tags into document_versions.normalized_text unchanged.'],
        ['The worker links normalized text to jobs.attempts instead of the source page key.', 'The worker keys document_versions only by browser session and page title.', 'The worker attaches normalized text to a citation label without a connection ID.'],
        ['The worker inserts an empty document_versions row for a page with no text.', 'The worker publishes a title-only chunk when storage HTML has no indexable body.', 'The application server fills an empty normalized text row during the next search.'],
        ['The worker calculates chunk offsets against imported_pages.body_cipher bytes.', 'The worker saves source offsets relative to the original HTML tag positions.', 'The browser computes citation positions after reading a raw Confluence response.'],
        ['A changed page title alone always forces document_chunks rebuilding.', 'The worker rebuilds vectors whenever jobs.attempts increases on a new crawl.', 'The worker skips normalization even when same-version HTML hash has changed.']
      ],
      hard: [
        ['The worker rebuilds all chunks whenever document_versions.title changes alone.', 'The worker compares only page titles and ignores source_hash for content reuse.', 'The application server decides chunk reuse from a browser tab label.'],
        ['The worker activates document_versions before preparing any chunk vectors.', 'The worker commits normalized text while leaving its chunks in a failed transaction.', 'The browser marks document_versions.active after the worker sends a status update.'],
        ['The worker keeps a partial normalized version visible after the batch rolls back.', 'The database advances import_runs.cursor despite a failed normalization insert.', 'The worker deletes the prior active chunks before a failed page transaction ends.'],
        ['The worker measures offsets in encrypted imported_pages.body_cipher bytes.', 'The worker measures citation offsets in rendered browser pixels rather than text.', 'The application server infers source positions from document_chunks.ordinal only.'],
        ['The browser normalizes Confluence HTML before sending questions to the server.', 'The application server rebuilds normalized text for every retrieval request.', 'PostgreSQL calls the Confluence API to normalize page HTML at search time.']
      ]
    },
    'split-normalized-text-into-chunks': {
      basic: [
        ['The indexing worker stores the entire page as one jobs.payload value.', 'The worker writes each passage into imported_pages.body_cipher as plaintext.', 'The application server creates a new chunk only when a viewer asks a question.'],
        ['The worker links each passage directly to jobs.id instead of a version row.', 'The worker stores document_chunks without any version foreign key for flexibility.', 'The browser attaches each passage to a conversation_turns citation row first.'],
        ['The worker orders passages by source page title instead of chunk ordinal.', 'The worker uses jobs.attempts as the ordinal for every passage in a page.', 'The worker gives all passages the same document_chunks.ordinal value.'],
        ['The worker stores each heading only in document_versions.title.', 'The worker omits section context and relies on document_chunks.token_count.', 'The worker replaces heading_path with a browser-generated citation label.'],
        ['The worker stores the complete text only in document_chunks.embedding.', 'The worker discards normalized text after splitting and keeps no version copy.', 'The application server reconstructs full text from imported_pages.body_cipher per query.']
      ],
      medium: [
        ['The worker flushes a chunk only when the HTTP page list ends.', 'The worker ignores headings and token limits until the full crawl completes.', 'The browser chooses chunk boundaries after receiving a search result.'],
        ['The worker stores offsets as byte positions in encrypted storage HTML.', 'The worker records offsets relative to the page title instead of normalized text.', 'The worker uses document_chunks.ordinal as both start and end character offsets.'],
        ['The worker treats token_count as the number of model embedding dimensions.', 'The worker stores the Confluence page version in document_chunks.token_count.', 'The worker counts browser-rendered HTML elements instead of passage words.'],
        ['The worker removes all overlap so adjacent chunks share no context.', 'The worker repeats the full page body in every document_chunks row.', 'The worker copies the preceding version’s chunks instead of overlapping text blocks.'],
        ['The worker inserts an empty document_chunks row to keep the page visible.', 'The worker publishes a document_versions row without chunks when parsing yields none.', 'The application server creates a fallback chunk at question time from raw HTML.']
      ],
      hard: [
        ['The application server must return the full normalized page for each citation.', 'The browser chooses arbitrary text around a match without heading context.', 'The worker stores only document_versions.title and omits passage content.'],
        ['The worker leaves old document_chunks active while publishing mismatched new offsets.', 'The worker changes document_chunks.ordinal but never rebuilds its passage text.', 'The application server repairs chunk boundaries at retrieval time after publication.'],
        ['The worker measures offsets from raw HTML before stripping tags.', 'The worker stores byte offsets inside imported_pages.body_cipher for citation spans.', 'The worker measures offsets from the Confluence page URL instead of normalized text.'],
        ['The worker labels every chunk with the current jobs.attempts instead of chunker_version.', 'The worker omits chunker_version because all versions share the same splitter forever.', 'The browser fills chunker_version when a viewer opens the cited source.'],
        ['The worker commits import_runs.cursor before inserting document_chunks rows.', 'The worker publishes chunks in a separate transaction after marking the run complete.', 'The application server inserts passage rows while reading the completed import.']
      ]
    },
    'compute-a-chunk-embedding': {
      basic: [
        ['The application server calculates every chunk vector when a viewer asks a question.', 'Confluence returns a vector that the worker copies into document_chunks.embedding.', 'PostgreSQL derives document_chunks.embedding from title text after the worker commits.'],
        ['The worker writes a 128-dimensional vector into document_chunks.embedding.', 'The worker writes a 768-dimensional vector into document_chunks.embedding.', 'The worker writes a 1536-dimensional vector into document_chunks.embedding.'],
        ['The worker stores the vector algorithm name in imported_pages.version.', 'The worker stores the algorithm name in document_versions.source_hash.', 'The worker stores the algorithm name in document_chunks.chunker_version.'],
        ['PostgreSQL derives search_vector from document_chunks.embedding coordinates.', 'The browser calculates document_chunks.search_vector from the viewer question.', 'The worker stores a static search_vector copied from the Confluence page title.'],
        ['The application server reuses the page body vector without embedding the question.', 'The browser asks Confluence to embed the question before searching local chunks.', 'The worker precomputes a vector for every possible question during import.']
      ],
      medium: [
        ['The worker assigns vector slots using page order instead of word hashes.', 'The worker sends passage words to an external model to choose vector positions.', 'The worker hashes the entire page once and reuses its slot for every word.'],
        ['The worker multiplies each slot by its L2 norm before saving the vector.', 'The worker divides counts by the page version rather than vector length.', 'The worker skips normalization and stores raw word-count slots unchanged.'],
        ['The worker stores vectors in jobs and passage text in imported_pages only.', 'The worker uses document_chunks.embedding as the sole source of readable citation text.', 'The worker computes lexical matches from source_hash instead of saved passage content.'],
        ['The indexer recomputes every vector whenever the same active hash reappears.', 'The indexer deletes the active chunks and recreates identical embeddings each scan.', 'The application server recalculates all stored vectors when opening the Data tab.'],
        ['The HNSW index searches inactive chunks even when their version is unpublished.', 'The HNSW index searches encrypted imported_pages bodies rather than chunk vectors.', 'The HNSW index searches every historical version regardless of active flags.']
      ],
      hard: [
        ['The worker calls an external embedding API for every document_chunks row.', 'The application server submits page text to a vendor before the worker can index it.', 'Confluence returns the final embedding alongside each page-list response.'],
        ['The vector understands paraphrases and sentence meaning like the answer model.', 'The hashed word counts prove that a retrieved page is currently accessible.', 'The vector replaces citations because it encodes full source provenance.'],
        ['The worker activates document_versions before an embedding insert can fail.', 'The database commits the prior chunks but loses only the final failed vector.', 'The browser repairs the missing vector after the page batch has committed.'],
        ['The application server returns top vectors without checking current page access.', 'The application server trusts document_chunks.active as a viewer permission grant.', 'The browser may inspect any vector match without checking a removed_pages marker.'],
        ['The worker stores vectors without an algorithm label because dimensions are enough.', 'The worker places the model ID only in jobs.payload where retrieval cannot read it.', 'The application server infers the vector scheme from page title and chunk ordinal.']
      ]
    },
    'publish-a-new-document-version': {
      basic: [
        ['The worker marks document_versions active before inserting any new chunk rows.', 'The application server publishes the new page when a viewer first searches for it.', 'The worker stores all new passages as active before their vectors are calculated.'],
        ['The worker leaves version seven active beside version eight indefinitely.', 'The worker deletes every historical version row before version eight is inserted.', 'The worker copies version-eight text into the version-seven row without changing flags.'],
        ['The worker leaves the fully built version inactive until the next import run.', 'The worker marks only document_versions.active and ignores chunk active flags.', 'The worker marks only document_chunks.active and leaves the version row inactive.'],
        ['The worker reads active chunks while answering each viewer question.', 'The browser searches document_chunks directly without the application server.', 'Confluence reads local indexed chunks when a viewer asks a question.'],
        ['The database exposes the new active flags before the last chunk insert commits.', 'The browser sees partially switched flags during the worker transaction.', 'The worker commits each active flag separately so old and new overlap briefly.']
      ],
      medium: [
        ['The worker creates new chunks active so they are visible during embedding.', 'The worker publishes an empty version row before chunk generation finishes.', 'The worker relies on imported_pages.version alone to hide incomplete passages.'],
        ['The application server checks only document_versions.active and ignores chunk flags.', 'The application server checks only document_chunks.active and ignores version flags.', 'The application server checks imported_pages.version without testing either active flag.'],
        ['The indexer deletes all existing chunks despite matching active content hash.', 'The indexer creates a second active version row with the same source hash.', 'The application server recalculates vectors when it reads the unchanged title.'],
        ['The indexer creates duplicate chunks for an inactive version with matching content.', 'The indexer refuses to activate any prior version even when its hash matches.', 'The indexer marks the inactive version active without deactivating current chunks.'],
        ['The worker commits imported_pages before creating import_page_outcomes separately.', 'The worker updates source version but never records the page observation.', 'The browser changes imported_pages.version after publication succeeds.']
      ],
      hard: [
        ['The failed chunk insert leaves the new version active with missing passages.', 'The worker deactivates the prior version before the failed transaction rolls back.', 'The database commits imported_pages.version while dropping only the final chunk.'],
        ['The worker lets the server search a staged document_versions row before all inserts.', 'The worker switches active flags before checking that new vectors were saved.', 'The browser decides when incomplete document_chunks become visible.'],
        ['The application server treats active version flags as permission to show source text.', 'The worker grants viewer access whenever document_versions.active becomes true.', 'The browser bypasses removed_pages because publication already checked the page.'],
        ['The worker deletes all version-seven rows immediately after version eight activates.', 'The application server searches inactive historical versions along with the current one.', 'The worker merges old and new chunk content into one active version row.'],
        ['The worker indexes a delayed older response even when imported_pages holds newer data.', 'The source upsert replaces version eight with version seven before activation checks.', 'The browser chooses whichever page version has the newest title string.']
      ]
    },
    'skip-unchanged-source-content': {
      basic: [
        ['The worker rebuilds every document_chunks row when only the page title changes.', 'The worker keeps the old title in document_versions until a new version number arrives.', 'The browser updates the page title only in its local display state.'],
        ['The indexer compares jobs.attempts to the active chunk ordinal for reuse.', 'The indexer compares only imported_pages.title to decide whether HTML changed.', 'The indexer trusts Confluence modified time without hashing the storage HTML.'],
        ['The worker re-embeds each document_chunks row on every successful page observation.', 'The worker deletes existing chunk vectors while preserving only passage text.', 'The application server recalculates old chunk vectors at the next viewer query.'],
        ['The worker skips import_page_outcomes because no chunk rows changed.', 'The worker marks the page outcome failed when the source hash is unchanged.', 'The worker stores the page observation only in imported_pages.updated_at.'],
        ['The indexer accepts any matching source hash even when source version differs.', 'The indexer returns early from an inactive matching version without publishing it.', 'The indexer compares only the page title and never checks active state.']
      ],
      medium: [
        ['The indexer deletes old chunks and builds identical replacements after a title change.', 'The indexer leaves document_versions.title stale to avoid any database write.', 'The indexer changes source_hash to match the new title despite unchanged HTML.'],
        ['The worker leaves imported_pages.title unchanged whenever the source hash matches.', 'The worker writes the refreshed body into document_chunks.embedding as plaintext.', 'The worker changes only jobs.payload and skips the source row upsert.'],
        ['The indexer returns without reactivating an inactive matching document version.', 'The indexer creates a new source version number for the inactive matching row.', 'The browser activates the old version when a viewer searches for its title.'],
        ['The indexer leaves stale chunk content when same-version HTML changes.', 'The indexer creates only a new title row while ignoring the hash difference.', 'The worker changes imported_pages.version to force reuse of old chunks.'],
        ['The worker clears removed_pages as soon as any HTTP request returns 200.', 'The worker keeps the tombstone even after a valid source page is reobserved.', 'The application server clears removed_pages when a viewer clicks the source URL.']
      ],
      hard: [
        ['The worker recomputes local vectors even though the active source hash matches.', 'The worker deletes document_chunks and recreates them with the same content.', 'The application server rebuilds chunks during search to save worker CPU.'],
        ['The database commits imported_pages.title while rolling back the outcome write.', 'The worker keeps the new document_versions.title after the batch transaction fails.', 'The browser updates the page title even if the database transaction rolls back.'],
        ['The indexer chooses the fast path for any page with a matching title.', 'The indexer ignores source version and compares only the storage HTML hash.', 'The worker increments document_versions.version to avoid processing a changed page.'],
        ['The application server treats matching source_hash as proof of current permission.', 'The application server skips removed_pages if active chunks already exist.', 'The browser reuses an old grant without a live Confluence page-access check.'],
        ['The application server displays only the stale title in imported_pages.', 'The application server recomputes chunks to discover the refreshed source title.', 'The worker stores the updated title only in jobs.last_error for display.']
      ]
    },
    'import-a-newer-page-version': {
      basic: [
        ['The worker inserts a second imported_pages row keyed by source version eight.', 'The worker keeps version seven in imported_pages and stores eight only in jobs.', 'The worker replaces the page ID rather than updating the existing source row.'],
        ['The indexer overwrites version-seven normalized_text instead of creating version eight.', 'The indexer stores normalized text only in imported_pages.body_cipher.', 'The browser writes document_versions after opening the updated page.'],
        ['The indexer reuses version-seven document_chunks without checking new content.', 'The indexer stores version-eight passages in import_page_outcomes.error.', 'The indexer writes all new passages as one jobs.payload value.'],
        ['The indexer leaves version-seven chunks active beside the new version.', 'The indexer deletes the old source row before new chunks are ready.', 'The indexer keeps version seven active and marks only its title changed.'],
        ['The worker records the new page only by changing jobs.attempts.', 'The worker leaves the run outcome failed after a valid version-eight import.', 'The worker stores imported status in removed_pages instead of outcomes.']
      ],
      medium: [
        ['The imported_pages upsert accepts version seven over stored version eight.', 'The worker decides source recency from page title rather than version number.', 'The worker deletes the version-eight source row before saving a delayed response.'],
        ['The worker indexes the HTTP response without reading the saved version back.', 'The worker compares jobs.attempts to the fetched page version before indexing.', 'The worker asks the browser which source version should become searchable.'],
        ['The indexer activates version-eight chunks while some vectors are still missing.', 'The indexer publishes the new version before document_chunks inserts complete.', 'The application server toggles active flags at the first query after import.'],
        ['The worker deactivates version seven before validating version-eight HTML.', 'The worker writes an empty active version-eight row for malformed content.', 'The worker removes old chunks whenever a newer page-list item is malformed.'],
        ['The worker keeps removed_pages even after a valid page has returned.', 'The worker clears all tombstones for the connection after one page succeeds.', 'The application server clears the tombstone only when a viewer opens the page.']
      ],
      hard: [
        ['The database keeps imported_pages at version eight but drops only the chunks.', 'The worker commits the new source body before its index transaction begins.', 'The database leaves version seven inactive after the version-eight insert fails.'],
        ['The application server searches both version-seven and version-eight chunks.', 'The worker deletes every historical version row after publishing the newest one.', 'The browser merges old and new passages into one active search result.'],
        ['The worker indexes the stale fetch even though imported_pages has version eight.', 'The worker uses jobs.available_at instead of stored version to choose the winner.', 'The worker trusts HTTP completion order rather than imported_pages read-back.'],
        ['The application server treats active chunks as a permanent access grant.', 'The application server ignores removed_pages after a newer version publishes.', 'The browser decides page access from its cached Confluence tab state.'],
        ['The worker advances import_runs.cursor before source version and chunks commit.', 'The worker stores cursor progress in jobs.lease_until during page indexing.', 'The worker checkpoints the run even if the new version transaction rolls back.']
      ]
    },
    'remove-a-missing-source-page': {
      basic: [
        ['The worker deletes old pages after one empty Confluence response batch.', 'The worker reconciles missing pages even when the scan has failed outcomes.', 'The application server deletes missing pages when a viewer asks about them.'],
        ['The worker writes the exclusion into jobs.last_error instead of a tombstone.', 'The worker stores removed page IDs only in browser session state.', 'The worker marks document_chunks.active false without recording removed_pages.'],
        ['The worker keeps imported_pages indefinitely after inserting a tombstone.', 'The worker deletes only import_page_outcomes and leaves the source row active.', 'The application server deletes imported_pages at viewer query time.'],
        ['The worker keeps orphaned document_versions after deleting imported_pages.', 'The browser directly deletes document_chunks after source row removal.', 'The application server only hides chunks without database cascade deletion.'],
        ['The application server returns active chunks despite a matching removed_pages row.', 'The application server checks only imported_pages.version and ignores tombstones.', 'The browser decides whether a removed page is excluded from local search.']
      ],
      medium: [
        ['The worker treats failed outcomes as proof that all old pages are missing.', 'The worker deletes pages before checking whether the run has page failures.', 'The worker reconciles missing pages on any partial scan with a final cursor.'],
        ['The worker finds missing pages by comparing only source titles to Confluence names.', 'The worker treats every old page without a new document_chunks row as removed.', 'The worker compares imported_pages against jobs.attempts rather than run outcomes.'],
        ['The worker keeps evaluation_captures because no foreign key points to the page.', 'The worker deletes captures only for the viewer who launched the scan.', 'The application server clears captures only when a model answer is generated.'],
        ['The worker keeps removed_pages permanently even when the source returns.', 'The worker restores imported_pages without rebuilding any searchable chunks.', 'The browser removes the tombstone before a valid page transaction begins.'],
        ['The worker updates sync_schedules before it knows whether cleanup succeeded.', 'The worker advances the next scan time after a failed partial run.', 'The browser sets sync_schedules.next_run_at when the user opens Data.']
      ],
      hard: [
        ['The worker deletes old pages as soon as one page-list response is empty.', 'The worker treats an invalid page response as an empty complete space.', 'The worker reconciles imported_pages before the final selected space finishes.'],
        ['The tombstone persists even though deleting imported_pages failed.', 'The source row disappears while the tombstone insert rolls back.', 'The worker commits the cursor but rolls back only the source deletion.'],
        ['The retry route clears old import_page_outcomes before reconciliation.', 'The worker ignores old outcomes automatically after resetting run cursor.', 'The new scan uses a fresh run ID even when retrying the same import.'],
        ['The worker crawl grants every viewer access to pages it observed.', 'The application server trusts imported_pages presence as viewer authorization.', 'The application server skips live Confluence checks for pages surviving reconciliation.'],
        ['The worker inserts removed_pages tombstones for all unvisited spaces.', 'The worker treats owner cancellation as a clean completed scan.', 'The application server deletes old pages when it marks import_runs cancelled.']
      ]
    },
  };
  function clarifyShortDistractor(option) {
    if (option.trim().split(/\s+/).length >= 10) return option;
    const detail = /document_chunks|document_versions/.test(option)
      ? ' during this page indexing step'
      : /imported_pages|removed_pages|import_page_outcomes/.test(option)
        ? ' for this Confluence source page'
        : /jobs|import_runs/.test(option)
          ? ' during the current import attempt'
          : /browser|viewer/.test(option)
            ? ' for the current viewer request'
            : ' during this Confluence import';
    return `${option.replace(/\.$/, '')}${detail}.`;
  }
  const originalFrames = {
    'normalize-a-page-for-indexing': {
      basic: [
        'The indexing worker turns storage HTML into %s before writing document_versions.',
        'The application server would read %s to retrieve prepared text for version seven.',
        'The worker changes document_versions.source_hash when it sees %s in the fetched source.',
        'The worker retains the original Confluence body %s after page validation.',
        '%s performs normalization before document_versions and chunks are written.'
      ],
      medium: [
        'The worker ties normalized_text to a source version because %s.',
        'The worker uses document_versions.source_hash for %s on a repeat fetch.',
        'The worker prepares readable HTML in memory because %s.',
        'The two source representations are %s in this import pipeline.',
        'With identical HTML, the indexing worker should avoid %s.'
      ],
      hard: [
        'Hashing only normalized_text is insufficient because %s.',
        'Before inserting document_versions, the worker expects this result: %s.',
        'The worker stages a version as inactive because %s.',
        'After a page batch transaction rolls back, %s.',
        'The worker protects newer normalized text with %s.'
      ]
    },
    'split-normalized-text-into-chunks': {
      basic: [
        'The indexing worker stores %s as one document_chunks search unit.',
        'The application server looks for a bounded source passage %s during retrieval.',
        'The worker uses document_chunks.ordinal to record %s during page splitting.',
        'The worker saves document_chunks.heading_path %s during passage splitting.',
        'The worker interprets source_start and source_end as %s for a passage.'
      ],
      medium: [
        'Chunks reference document_versions rather than only connections because %s.',
        'The structure-aware indexing worker handles headings this way: %s.',
        'The worker bounds document_chunks.content because %s.',
        'The document_chunks.token_count helps control %s during later answer generation.',
        'The worker makes newly inserted document_chunks visible to retrieval %s.'
      ],
      hard: [
        'The source-offset contract matters because %s.',
        'After failed publication, the application server should retrieve %s.',
        'Changing document_chunks.chunker_version matters because %s.',
        'The worker stores %s in heading_path for a nested passage.',
        'The worker needs ordinal and offsets because %s.'
      ]
    },
    'compute-a-chunk-embedding': {
      basic: [
        'The indexing worker stores %s in document_chunks for each searchable passage.',
        '%s computes document_chunks.embedding for each prepared passage during page indexing.',
        'The indexing worker embeds %s before inserting its document_chunks row.',
        'The worker persists the calculated vector %s in the indexed page data.',
        'The worker’s document_chunks embedding method has this property: %s.'
      ],
      medium: [
        'The worker stores embedding_model beside the vector because %s.',
        'The worker embeds each document_chunks passage because %s.',
        'When the indexing worker embeds identical passage text twice, %s.',
        'The saved document_chunks.embedding has this effect: %s.',
        'The stored document_chunks vector becomes searchable %s.'
      ],
      hard: [
        'The application server cannot reveal a similarity hit immediately because %s.',
        'When the stored document_chunks.embedding_model changes during a rebuild, %s.',
        'After the page transaction rolls back, the database retains %s.',
        'The local lexical vector has a limited role because %s.',
        'The worker stores passage content with its vector because %s.'
      ]
    },
    'publish-a-new-document-version': {
      basic: [
        'The indexing worker publishes a newly built page by %s.',
        'After the version switch, the previous document_versions row has this result: %s.',
        'The indexing worker publishes the new version %s.',
        'The worker identifies the current revision with %s.',
        'The worker keeps a staged passage out of retrieval using %s.'
      ],
      medium: [
        'The worker switches both version and chunk active flags because %s.',
        'Before activation, the new document_versions row is %s.',
        'The worker changes publication flags in one transaction because %s.',
        'If publication rolls back, the application server sees this state: %s.',
        'Historical document_versions may remain after publication because %s.'
      ],
      hard: [
        'During an atomic publication transaction, a reader sees %s.',
        'If the last new chunk insert fails, the worker should %s.',
        'The application server checks chunk and version activity because %s.',
        'If the grant is revoked before commit, the worker should %s.',
        'The durable difference between publication and source removal is that %s.'
      ]
    },
    'skip-unchanged-source-content': {
      basic: [
        'The worker can reuse existing document_chunks when it finds %s.',
        'On the unchanged-content path, the worker may still update %s.',
        'During the fast path, existing document_chunks have this outcome: %s.',
        'The worker records an unchanged page observation this way: %s.',
        'At the same source version, the worker may refresh %s.'
      ],
      medium: [
        'A title change can avoid chunk rebuilding because %s.',
        'The indexer cannot return early for an inactive matching version because %s.',
        'For different HTML at the same source version, the worker should %s.',
        'The unchanged-content fast path is useful because %s.',
        'After a page reappears, the removed_pages marker has this result: %s.'
      ],
      hard: [
        'Matching the source version alone is insufficient because %s.',
        'For a matching but inactive document_versions row, the worker should %s.',
        'After a title-only transaction fails, readers should still see %s.',
        'Index reuse does not prove viewer access because %s.',
        'The clean-scan comparison still needs an imported outcome because %s.'
      ]
    },
    'import-a-newer-page-version': {
      basic: [
        'When Confluence returns a newer version, the database result is %s.',
        'The first local row to accept source version eight is %s.',
        'For the new Confluence revision, the indexing worker’s result is %s.',
        'After publishing version eight, the earlier active version has this state: %s.',
        'The worker records the accepted version-eight page in this run as %s.'
      ],
      medium: [
        'The worker uses a conditional imported_pages upsert %s.',
        'The worker inserts version-eight document_chunks inactive because %s.',
        'If version eight adds a section, the worker records this outcome: %s.',
        'After a successful version switch, the database retains %s.',
        'The worker advances import_runs.cursor %s.'
      ],
      hard: [
        'After version eight is stored, the handling of a late version-seven fetch is: %s.',
        'If a newer fetched body is malformed, the worker should %s.',
        'If a version-eight chunk insert fails, the database should %s.',
        'The worker reads imported_pages.version back after upsert because %s.',
        'An active new version cannot automatically authorize old citations because %s.'
      ]
    },
    'remove-a-missing-source-page': {
      basic: [
        'The worker may treat a stored source page as absent %s.',
        'The worker blocks stale retrieval of page 98765 with %s.',
        'After clean-scan removal, the matching imported_pages row has this outcome: %s.',
        'The database removes dependent document_versions and chunks through %s.',
        'The worker may purge evaluation_captures because %s.'
      ],
      medium: [
        'The worker treats a stored page as unseen when there is %s.',
        'One empty Confluence batch is insufficient for source removal because %s.',
        'The removed_pages tombstone protects retrieval because %s.',
        'For pages not observed in an incomplete run, the worker should %s.',
        'The worker scopes missing-page comparison to %s.'
      ],
      hard: [
        'When one page failed to parse, the worker should %s.',
        'If the removal transaction fails, the database retains this result: %s.',
        'The worker purges tenant evaluation_captures because %s.',
        'If a removed page returns in a valid scan, the worker should %s.',
        'Surviving imported_pages still need a viewer check because %s.'
      ]
    }
  };
  function framedChoice(frame, choice) {
    const fragment = choice.replace(/[.!?]$/, '');
    const filled = frame.replace('%s', frame.startsWith('%s') || fragment.startsWith('HTML')
      ? fragment
      : fragment[0].toLowerCase() + fragment.slice(1));
    return filled.endsWith('.') ? filled : `${filled}.`;
  }
  const manuallyFramedOptions = {
    'compute-a-chunk-embedding': {
      basic: {
        1: [
          'The import indexing worker computes document_chunks.embedding from prepared passage text during indexing.',
          'The application server computes document_chunks.embedding from stored passages during retrieval.',
          'The answer provider computes document_chunks.embedding while generating a chat answer.',
          'Confluence returns a vector during fetch, and the worker copies it into document_chunks.embedding.'
        ],
        4: [
          'The indexing worker computes each vector locally from hashed passage terms; no hosted model is called.',
          'The indexing worker sends each chunk to the hosted answer provider and stores its vector response.',
          'The import worker copies a vector supplied by Confluence alongside each fetched source page.',
          'The browser computes every chunk vector at query time and inserts it into document_chunks.'
        ]
      }
    },
    'skip-unchanged-source-content': {
      basic: {
        3: [
          'The import worker writes an imported import_page_outcomes row because this run observed the page.',
          'The import worker skips import_page_outcomes because no document_chunks rows were rebuilt.',
          'The worker writes a failed import_page_outcomes row because the source hash matched.',
          'The worker updates imported_pages only and does not record this run’s page observation.'
        ]
      }
    }
  };
  for (const [flowId, levels] of Object.entries(bank)) {
    const [actor, tables, operation] = contexts[flowId];
    for (const [level, originalQuestions] of Object.entries(levels)) {
      const expanded = originalQuestions.map(([prompt, correct, wrong1, wrong2, wrong3, explanation], index) => [
        prompt,
        ...(manuallyFramedOptions[flowId]?.[level]?.[index] || [correct, wrong1, wrong2, wrong3].map(choice => originalFrames[flowId]
          ? framedChoice(originalFrames[flowId][level][index], choice)
          : completeChoice(choice, prompt, actor, tables, operation))),
        explanation
      ]);
      const additional = additionalFacts[flowId][level].map(([prompt, correct]) => {
        const [wrong1, wrong2, wrong3] = authoredDistractors[flowId][level][additionalFacts[flowId][level].findIndex(item => item[0] === prompt)].map(clarifyShortDistractor);
        return [
          prompt,
          correct, wrong1, wrong2, wrong3,
          `${correct} The other operations concern a different field, actor, or stage of this flow.`
        ];
      });
      bank[flowId][level] = [...expanded, ...additional];
    }
  }

  function randomFor(key) {
    let state = 2166136261;
    for (const char of key) state = Math.imul(state ^ char.charCodeAt(0), 16777619) >>> 0;
    return () => {
      state ^= state << 13; state ^= state >>> 17; state ^= state << 5;
      return (state >>> 0) / 4294967296;
    };
  }
  const quizzes = {};
  for (const [flowId, levels] of Object.entries(bank)) {
    quizzes[flowId] = {};
    for (const [level, questions] of Object.entries(levels)) {
      quizzes[flowId][level] = questions.map(([prompt, correct, wrong1, wrong2, wrong3, explanation], index) => {
        const sourceOptions = [correct, wrong1, wrong2, wrong3];
        const order = [0, 1, 2, 3];
        const random = randomFor(`${flowId}:${level}:${index}`);
        for (let slot = order.length - 1; slot > 0; slot--) {
          const other = Math.floor(random() * (slot + 1));
          [order[slot], order[other]] = [order[other], order[slot]];
        }
        return {prompt, options: order.map(position => sourceOptions[position]), answer: order.indexOf(0), explanation};
      });
    }
  }
  window.schemaFlowQuizzes = Object.assign(window.schemaFlowQuizzes || {}, quizzes);
})();
