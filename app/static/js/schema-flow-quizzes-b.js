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
