// Practice questions for page restoration, retrieval, chat, evaluation, and queue operations.
// Each row is [prompt, correct answer, three plausible distractors, explanation].
(() => {
  const data = {
    'restore-a-page-that-returns': {
      basic: [
        ['A previously removed Confluence page appears in a later import. What first gives the worker a local source row again?', 'Upsert the fetched page into imported_pages', ['Update the prior import_page_outcomes row', 'Clear the tombstone before storing source', 'Reactivate the old document_versions row'], 'A valid fetched page is upserted under its tenant, connection, and page key before its index is republished.'],
        ['Which local record stops a removed page from being returned until restoration succeeds?', 'The matching removed_pages tombstone', ['The prior import run cursor', 'The previous page outcome status', 'The imported page update timestamp'], 'Retrieval excludes a page with a matching tombstone even if an index row remains temporarily.'],
        ['What happens to the matching tombstone after the returning page is processed successfully?', 'The worker deletes that tombstone', ['The worker updates its removed_at time', 'The worker keeps it until the next full scan', 'The worker marks it inactive for retrieval'], 'The successful page transaction removes the matching removed_pages row so the page can become eligible again.'],
        ['Which actor fetches the returning page and rebuilds its local index?', 'The import worker using the connection grant', ['The scheduler while queuing the next run', 'The viewer while asking a chat question', 'The database trigger after tombstone deletion'], 'The claimed import worker fetches Confluence data, stores the source, and calls indexing.'],
        ['What does a restored page need before its text can be shown to a particular viewer?', 'An active index plus that viewer’s current source access', ['A completed run plus the worker’s grant', 'An imported outcome plus the source grant', 'A recent chat citation plus an active chunk'], 'Local restoration makes the page searchable, while viewer-specific grant and live permission checks still control disclosure.']
      ],
      medium: [
        ['Why does the worker read back the stored source version after upserting a returning page?', 'To avoid indexing a fetched version older than the retained row', ['To replace the Confluence version with the run number', 'To decide whether a viewer owns the page', 'To assign a new workspace to the source'], 'The conditional upsert can retain a newer version; indexing proceeds only when the retained version matches the fetched one.'],
        ['What is persisted from the returned storage HTML?', 'Encrypted source HTML and derived searchable text', ['Plain HTML only in document_chunks', 'A browser token and an import cursor', 'Only the source title and page ID'], 'The source body is encrypted in imported_pages, while normalized text and chunks are stored in index tables.'],
        ['When can the returned page become a retrieval candidate?', 'After active version and chunk flags are published and the tombstone is absent', ['As soon as the Confluence response reaches worker memory', 'After an outcome row is written even if indexing failed', 'When the old import run is changed to completed'], 'Search gates require active indexed rows and no local removal marker; an HTTP response alone is not enough.'],
        ['How is the restored page recorded for the current import run?', 'An imported import_page_outcomes row keyed by run and page', ['A new conversation_turns row keyed by page', 'A new sessions row keyed by connection', 'An updated schema_migrations row keyed by run'], 'The per-page outcome records what the current crawl observed, separate from source and index rows.'],
        ['Which changes commit together in a successful returned-page batch?', 'Source, index, tombstone removal, outcome, and checkpoint', ['Only source, with the cursor committed before indexing', 'Only outcome, with source saved by a later scheduler', 'Only tombstone removal, with the source fetched next run'], 'The batch transaction couples page mutations with its run checkpoint so a retry does not skip a page.']
      ],
      hard: [
        ['A worker loses its lease while fetching the returning page. What prevents its old response from replacing newer progress?', 'The current jobs attempt is checked before batch commit', ['The removed_pages timestamp blocks every write', 'The browser session expires before any worker write', 'The schedule row owns the page transaction'], 'The claimed attempt fences stale workers; an older attempt cannot commit after a newer worker takes ownership.'],
        ['The returning page is malformed. Which state best describes the successful restoration path?', 'It records a failed outcome without clearing the tombstone', ['It clears the tombstone but leaves chunks inactive', 'It publishes the old version without a source row', 'It advances viewer access and retries indexing later'], 'Malformed page handling is a per-page failure and does not run the successful source/index/tombstone path.'],
        ['A database error occurs while indexing a returned page. What should a later claim see?', 'The old cursor and tombstone remain for replay', ['The new cursor and active chunks remain without source', 'The tombstone is deleted but the source is rolled back', 'The run is automatically completed without the page'], 'The batch transaction rolls back source, index, tombstone, outcome, and checkpoint together.'],
        ['A viewer lacks an active grant to the restored page’s cloud site. What is the result?', 'The page is omitted for that viewer despite its active local index', ['The worker grant authorizes the viewer automatically', 'The page is shown because its tombstone was deleted', 'The page is returned but citations are dropped'], 'Retrieval requires a viewer-owned active connection and a live Atlassian permission check after local indexing.'],
        ['The same page version and digest return again. Which outcome avoids unnecessary work?', 'Reuse the matching active index and refresh metadata as needed', ['Always duplicate all chunks under a new version ID', 'Delete the source row before re-encrypting it', 'Skip the import outcome because the page is known'], 'index_page can keep matching active chunks; the current run still records that it observed the page.']
      ]
    },
    'complete-a-successful-full-scan': {
      basic: [
        ['When is an import run eligible for successful full-scan completion?', 'Every selected space is exhausted and failed outcomes total zero', ['The first selected space returns one valid page', 'The job has held its lease for sixty seconds', 'A schedule exists for the same connection'], 'Completion requires pagination through all selected spaces, and success requires zero failed page outcomes.'],
        ['Where do the final imported and failed page counts come from?', 'The run’s import_page_outcomes rows', ['The run’s previously stored progress counters', 'The number of active search chunks', 'The number of pages in selected spaces'], 'The worker recomputes counts from per-page outcomes in the final batch.'],
        ['What recurring work record is updated after a clean full scan?', 'sync_schedules with spaces and a later due time', ['import_runs with a new pending cursor', 'jobs with a fresh claim and lease', 'import_page_outcomes with a due time'], 'A fully successful scan upserts the schedule so another crawl can be queued later.'],
        ['What status does the paired queue job receive after successful completion?', 'done with its lease cleared', ['pending with its lease extended', 'failed with its attempt reset', 'running with a new cursor'], 'The final transaction closes the jobs row while the import_runs row becomes completed.'],
        ['Which stored pages may be treated as missing during final reconciliation?', 'Pages in selected spaces absent from this run’s outcomes', ['Every page without a current search hit', 'Every page whose title changed since the last run', 'Pages outside the selected spaces of this run'], 'Only a complete clean observation of selected spaces supports a missing-page inference.']
      ],
      medium: [
        ['Why does a partial scan skip missing-page deletion?', 'Failed observations make absence unreliable evidence', ['A partial run cannot contain imported pages', 'The scheduler always owns page deletion', 'A partial run has no connection identifier'], 'A malformed or missed page could appear absent, so the worker does not infer deletion from partial coverage.'],
        ['What is the relationship between run completion and search visibility?', 'Earlier committed active pages may already be searchable', ['No page is searchable until run status completed', 'Completion publishes every historical version', 'The status flag is queried for each search result'], 'Retrieval reads active index and grant state, not a completed run flag.'],
        ['Which rows are coupled in the final success transaction?', 'Reconciliation, schedule, run progress, and job close', ['Only run progress and browser session', 'Only schedule and source HTTP response', 'Only job close and conversation history'], 'The final batch transaction saves reconciliation and durable completion together.'],
        ['What happens if the final page outcomes include a failure?', 'The run becomes partial and missing-page reconciliation is skipped', ['The run becomes completed and missing pages are deleted', 'The job remains running until an owner opens Data', 'The schedule is advanced as in the clean branch'], 'A failed per-page outcome prevents the successful completion branch and its deletion inference.'],
        ['What is the role of next_run_at when the clean scan finishes?', 'It records when a later scheduled crawl becomes due', ['It grants a worker ownership of the current batch', 'It stores the next Confluence page cursor', 'It determines current viewer permission'], 'The schedule timestamp is future intent, separate from the current run cursor and job lease.']
      ],
      hard: [
        ['A stale worker tries to finalize after another attempt reclaimed the job. What guards the commit?', 'The jobs attempt and running-state predicate', ['The page title unique constraint', 'The browser’s latest session cookie', 'The schedule’s next_run_at value'], 'The current attempt check fences completion writes from a worker that lost its lease.'],
        ['A final transaction fails after identifying missing pages but before commit. What durable state should remain?', 'Prior checkpoint and source state remain for retry', ['Tombstones remain while source deletes roll back', 'The run is completed but the job stays running', 'The schedule advances without a completed run'], 'Reconciliation, schedule, run, and job writes share the transaction and roll back together.'],
        ['Why can a clean scan purge evaluation captures when it deletes a missing source page?', 'Captures may contain copied text from that source', ['Captures control the import run cursor', 'Captures are the only page version records', 'Captures are automatically required by each job'], 'The workspace-wide purge avoids retaining source-derived text in older trace payloads after a source deletion.'],
        ['The final batch has another cursor. What should the worker do instead of completing?', 'Save the cursor and return the run and job to pending', ['Delete pages absent from this single batch', 'Mark the run partial and close the job', 'Advance the recurring schedule immediately'], 'A next cursor means coverage is incomplete, so the worker checkpoints and continues later.'],
        ['Why do run status and job status both change at completion?', 'They track business progress and queue ownership separately', ['They duplicate the same field for query speed', 'One is a Confluence version and one is local time', 'The job row stores the selected page text'], 'import_runs describes crawl outcome; jobs describes whether any worker work remains claimable.']
      ]
    },
    'run-lexical-search': {
      basic: [
        ['What makes a chunk eligible for a lexical term match?', 'Its generated search_vector matches the question terms', ['Its embedding has a close cosine distance', 'Its source title alone matches the question', 'Its import outcome lists the same terms'], 'Lexical search uses PostgreSQL full-text matching over the generated chunk search vector.'],
        ['Does a lexical search update document_chunks?', 'No; it reads indexed chunks and ranks candidates', ['Yes; it refreshes search_vector for each match', 'Yes; it marks matching chunks as active', 'Yes; it stores a rank beside each chunk'], 'The search SQL is a read; vectors and full-text columns were prepared when chunks were written.'],
        ['Which lexical result is selected first within the SQL branch?', 'A higher-ranked full-text match, with chunk ID tie break', ['The newest imported page with any term match', 'The shortest matching passage, then page ID', 'The closest chunk vector, then source title'], 'The branch orders by ts_rank_cd and then chunk ID before taking its candidate limit.'],
        ['What local state excludes a page even when its chunk text matches?', 'An inactive version or matching removal tombstone', ['A partial run for the same connection', 'A viewer grant for another cloud site', 'A pending schedule for the same spaces'], 'The candidate query requires active index state and rejects removed_pages matches.'],
        ['What must happen after a lexical candidate is found before its text is shown?', 'The viewer’s own grant and live page access are checked', ['The source connection’s grant is accepted for the viewer', 'The candidate’s rank is stored before it is shown', 'The candidate is added to the prompt on rank alone'], 'Lexical SQL supplies candidates; viewer-specific authorization happens before results or answer context.']
      ],
      medium: [
        ['Why can one chunk gain from both lexical and vector retrieval?', 'Fusion adds rank contributions for the same chunk ID', ['The database doubles its stored search_vector weight', 'The worker inserts a duplicate chunk for each method', 'A schedule marks it active twice'], 'Reciprocal rank fusion combines branch positions in memory by chunk ID.'],
        ['Which joined metadata helps construct a precise citation later?', 'Page, version, title, heading, and source offsets', ['Only job attempts and lease_until', 'Only session token hash and expiry', 'Only schedule due time and retry count'], 'The candidate row carries source identity and offsets needed to cite an authorized passage.'],
        ['What is the limit of the lexical SQL branch before hybrid fusion?', 'At most 50 ranked candidates', ['At most 5 completed import runs', 'Every matching row without a cap', 'Exactly 100 source pages per space'], 'The lexical branch takes up to fifty candidates; later fusion and permission checks can reduce them.'],
        ['Why does the connection joined in SQL not settle viewer access?', 'It may be the importer’s grant, not the viewer’s grant', ['It is always a browser cookie rather than a grant', 'It exists only after an answer is stored', 'It contains no cloud site identifier'], 'The indexed source connection can belong to another user; live viewer access requires a separate viewer-owned grant.'],
        ['What happens to the lexical fusion score after the request?', 'It remains in process memory, not a database column', ['It replaces document_chunks.token_count', 'It becomes import_runs.pages_imported', 'It is stored in removed_pages.removed_at'], 'Fusion scores are transient ranking data; searching does not rewrite source or index rows.']
      ],
      hard: [
        ['A chunk ranks first lexically but the viewer gets HTTP 403 for its page. What happens?', 'The candidate is discarded before its text is returned', ['Its rank overrides the permission failure', 'The worker grant is substituted for this viewer', 'Its text is returned with citations hidden'], 'Live viewer permission is a hard gate after candidate ranking.'],
        ['A matching chunk belongs to a superseded version. How is it handled?', 'The active-version condition excludes it', ['The highest lexical rank restores it', 'The query rewrites it as current', 'The browser session chooses that version'], 'Both chunk and version must be active; lexical relevance cannot revive historical content.'],
        ['Why does a tombstone check occur in candidate SQL?', 'It blocks locally removed pages before authorization work', ['It converts a result into a new import outcome', 'It refreshes the source body from Confluence', 'It proves the viewer owns the conversation'], 'The anti-join excludes removed sources even if stale index rows still exist.'],
        ['An expired viewer grant refreshes successfully during search. What can change?', 'Viewer connection tokens may rotate as a side path', ['Every matching chunk vector is recomputed', 'The import run cursor is advanced', 'The stored lexical rank is replaced'], 'Token refresh may update the viewer-owned connections row; the lexical candidate SQL itself remains read-only.'],
        ['Atlassian is temporarily unavailable for a candidate page. What is the safe result?', 'Withhold that candidate until access can be checked later', ['Return it because the local grant is active', 'Return it with an unverified citation', 'Store it in a new chat turn automatically'], 'The live permission check fails closed rather than treating local relevance as authorization.']
      ]
    },
    'run-semantic-vector-search': {
      basic: [
        ['What is computed from the viewer question for semantic retrieval?', 'A local 384-dimensional query vector', ['A refreshed vector for each stored chunk', 'A full-text search_vector for the question', 'A permanent distance score on each chunk'], 'The application embeds the question in memory using its local deterministic vector function.'],
        ['Which stored rows does the vector branch compare against the query vector?', 'Active chunks using the current embedding model', ['All chunks including superseded page versions', 'Active chunks from every embedding model', 'Only chunks from the most recent import run'], 'The vector SQL filters active document_chunks by the matching embedding_model.'],
        ['What does the vector search SQL do to stored embeddings?', 'It reads them without rewriting their values', ['It refreshes them on every request', 'It replaces them with the question vector', 'It stores a distance score beside each chunk'], 'Stored chunk vectors are created during import, while the query vector is transient.'],
        ['Which database feature orders nearby stored vectors?', 'The pgvector cosine-distance operator', ['The full-text ts_rank_cd score', 'The source version’s update timestamp', 'The chunk’s stored token_count value'], 'The semantic branch orders by cosine distance and then chunk ID.'],
        ['What must happen before a vector candidate is displayed?', 'It passes source gates and the viewer’s live access check', ['It appears among the top 50 vector matches', 'Its source connection has an active grant', 'Its indexed page version remains active'], 'A nearest-neighbor match is provisional until local source and viewer permission checks pass.']
      ],
      medium: [
        ['Why is embedding_model included in the vector query filter?', 'To avoid comparing vectors produced by incompatible models', ['To identify which user owns a workspace', 'To select the latest Confluence cursor', 'To decide when a browser session expires'], 'A model label prevents a future embedding representation from mixing with vectors from the current one.'],
        ['Where is the query vector stored after a semantic search?', 'Nowhere persistently; it remains request-local', ['In document_chunks for later questions', 'In the current import_runs cursor', 'In the user’s sessions row'], 'The question vector is computed in process memory for this request.'],
        ['How does semantic retrieval interact with lexical retrieval?', 'Their ranked chunk IDs are fused before authorization and reranking', ['Vector search replaces the lexical branch entirely', 'Both write a permanent score onto each chunk', 'Lexical search runs only after an answer fails'], 'The candidate lists contribute to reciprocal rank fusion, then viewers’ source permissions are checked.'],
        ['Why can a nearby vector still be omitted from the result?', 'Its page can be tombstoned or denied to the viewer', ['Only exact term matches may be returned', 'A vector match always requires a completed run', 'The query vector is stored after response'], 'Local active/tombstone gates and live viewer authorization remain mandatory.'],
        ['What does the active_chunks_vector index support?', 'Nearest-neighbor lookup over active chunk vectors', ['OAuth token rotation for active connections', 'Full-text ranking over chunk search_vector', 'Import scheduling by next_run_at'], 'The HNSW index serves the active-row vector branch, not unrelated queue or OAuth paths.']
      ],
      hard: [
        ['A page has version 8 active while version 7 has a closer vector. Which version can be returned?', 'Version 8, if its chunk passes the remaining checks', ['Version 7 because vector distance wins', 'Both versions to preserve historical context', 'Neither version until a new import run completes'], 'The active-version gate excludes superseded version 7 regardless of its distance.'],
        ['An indexed connection is active, but this viewer has no grant to its cloud site. What follows?', 'The candidate is removed before text is exposed', ['The indexed owner’s grant authorizes the viewer', 'The candidate is returned with a lower score', 'The vector branch writes a viewer grant'], 'The SQL source grant and viewer-owned grant serve distinct purposes.'],
        ['Why should the shipped embedding be described cautiously?', 'It is a local hashed-word vector, not a remote neural model', ['It downloads a new model for every request', 'It stores unbounded conversation context', 'It infers live Confluence permissions itself'], 'The local deterministic representation can find related word patterns but should not be portrayed as general semantic understanding.'],
        ['A page is locally active but Atlassian returns a noncurrent version. What does retrieval do?', 'Skip that page for this request', ['Return its chunks with an old-version label', 'Reactivate its prior version automatically', 'Update the import cursor to the new version'], 'The live page check must confirm current visibility before candidate text is returned.'],
        ['An expired viewer token refreshes during vector search. Which part may write to the database?', 'The separate connection token-refresh path', ['The cosine-distance comparison itself', 'The rank-fusion calculation itself', 'The local query embedding calculation'], 'Token maintenance can update connections; the vector query, fusion, and query embedding remain read or in-memory work.']
      ]
    },
    'suppress-a-removed-page': {
      basic: [
        ['What does a matching removed_pages row mean during retrieval?', 'Do not return chunks from that source page', ['Create a replacement chunk immediately', 'Show the page with a removal warning', 'Reopen the old import run'], 'A tombstone is a read-time exclusion for the tenant, connection, and page identity.'],
        ['Does suppressing a removed page update its chunk during the search?', 'No; the query filters candidates without a chunk write', ['Yes; it clears content on every matching result', 'Yes; it marks the old version active', 'Yes; it creates a page outcome row'], 'The anti-join is a read predicate; source cleanup happens in import transactions.'],
        ['Which identifiers make a tombstone match a candidate?', 'Tenant, connection, and page ID', ['Cloud site, page ID, and version number', 'Tenant, page ID, and chunk ordinal', 'Run ID, connection, and page ID'], 'The removal marker is keyed to the source page under the connection and tenant.'],
        ['Can a high lexical score override a matching tombstone?', 'No; the source is excluded before ranking can expose it', ['Yes; relevance takes priority over source state', 'Yes; if the chunk vector is also close', 'Yes; when the last run completed'], 'Search relevance does not override a local removal exclusion.'],
        ['Why might a tombstone matter if source rows are normally deleted?', 'It also guards against stale indexed rows during cleanup', ['It preserves the last fetched source body for retries', 'It substitutes for version active flags in search', 'It records every page seen in the current batch'], 'The explicit removal check protects retrieval independently of cascade timing.']
      ],
      medium: [
        ['At what point does the removal marker affect a search?', 'During the candidate SQL anti-join', ['Only after the model writes an answer', 'Only when the owner opens the import page', 'Only when the scheduler queues another run'], 'The retrieval query rejects matching removed_pages rows before evidence reaches the answer path.'],
        ['Which source state can coexist with a tombstone during cleanup?', 'An old active chunk that must still be excluded', ['A new browser session for the page', 'A pending OAuth attempt that proves removal', 'An export file controlling index visibility'], 'Even if stale chunk state exists briefly, the tombstone ensures the page is not exposed.'],
        ['What does the tombstone timestamp determine for search exclusion?', 'Nothing; only a matching tombstone row matters', ['Whether the chunk is semantically close', 'Which viewer owns the conversation', 'Whether the model cited the page'], 'The exclusion uses identity match, not the age of removed_at.'],
        ['If a page returns in a later valid import, how is the exclusion lifted?', 'A valid import deletes the matching tombstone', ['A viewer refreshes the chat page', 'The query ignores tombstones after a day', 'The old chunk gets a higher lexical rank'], 'Successful reimport clears the marker in its page transaction; search itself does not.'],
        ['What is the relationship between tombstones and active flags?', 'Both independently gate a candidate’s eligibility', ['Tombstones replace all active-flag checks', 'Active flags erase tombstones at query time', 'Either one alone grants viewer access'], 'The query requires active chunk/version state and no matching removal marker.']
      ],
      hard: [
        ['A deleted page’s old chunk remains active briefly. What should retrieval return?', 'No evidence from that page because of the tombstone', ['The chunk until the database cascade completes', 'The chunk if it has a current title', 'The chunk if a job remains pending'], 'The anti-join suppresses the source even when stale index state remains.'],
        ['A tombstone exists for page 98765 on connection A, but the same page ID appears on connection B. Which source is excluded?', 'Only the matching tenant and connection source', ['Both sources because page ID alone is global', 'Neither source unless both titles match', 'Only the source with the newest chunk'], 'Removal identity includes tenant and connection; page ID alone is insufficient.'],
        ['Why is a partial import not allowed to create missing-page tombstones?', 'An incomplete observation cannot establish page absence', ['The partial status automatically restores all pages', 'The scheduler forbids every source write', 'A failed outcome grants temporary viewer access'], 'Missing-page reconciliation requires a clean complete scan to avoid false removal.'],
        ['A viewer has live Atlassian access but the local page is tombstoned. What happens?', 'Local exclusion still prevents evidence from that page', ['Live access bypasses the tombstone', 'The query deletes the tombstone automatically', 'The browser receives the old chunk but no title'], 'Current permission is necessary but not sufficient; local removal state also gates results.'],
        ['What durable change does a search request make to removed_pages?', 'None; it only tests for a matching row', ['It advances removed_at on every match', 'It inserts a second row for the viewer', 'It deletes old markers after ranking'], 'Suppression is a read-time safeguard; page restoration and reconciliation own tombstone writes.']
      ]
    },
    'check-viewer-source-access': {
      basic: [
        ['Whose Confluence grant must authorize a retrieved page for this request?', 'The current viewer’s active grant to the same cloud site', ['Any worker’s active grant in the tenant', 'The importer’s active grant to the same site', 'The conversation owner’s earlier grant'], 'The indexed source grant alone does not prove the current viewer can see a page.'],
        ['Why does the server call Atlassian before returning source text?', 'To confirm current page visibility for the viewer', ['To increase a chunk’s stored rank', 'To confirm the importer’s prior page access', 'To save a new outcome for the current run'], 'Live access can change independently of local index state.'],
        ['Which local version is allowed to support a candidate?', 'The currently active version matching the source page', ['Any historical version cited by a past answer', 'The earliest imported version for the connection', 'The version selected by the browser query'], 'The candidate must resolve to the active current indexed version.'],
        ['What happens when a candidate has a matching removal tombstone?', 'It is rejected before its text is exposed', ['It is shown if its embedding is close', 'It is shown with a stale-source label', 'It becomes a new import outcome'], 'The local removed_pages check vetoes a source independently of live API access.'],
        ['Does checking viewer access normally change the candidate chunk?', 'No; it filters readable evidence for this request', ['Yes; it rewrites its text after each check', 'Yes; it updates its source offsets', 'Yes; it marks every candidate active'], 'Access checking is a read and external validation path; the indexed content is not rewritten by it.']
      ],
      medium: [
        ['An indexed page belongs to an owner’s connection. A member asks about it. What must the member have?', 'Their own usable grant and live page permission', ['The owner role in the same workspace only', 'The owner’s raw access token in their session', 'A matching question in chat history'], 'Tenant membership and an importer’s grant do not substitute for viewer-specific source authorization.'],
        ['What can happen if the viewer token has expired but its refresh token remains usable?', 'The server refreshes the viewer connection before checking the page', ['The old indexed chunk is deleted immediately', 'The worker starts a new full import first', 'The browser receives source text without checking'], 'The server may rotate the viewer’s tokens as a side path, then perform the live page check.'],
        ['How does the server avoid repeating the same live check within one request?', 'It caches the result by cloud site and page', ['It writes a permanent permission flag on every chunk', 'It assumes all pages share one result', 'It reuses the last import run status'], 'Request-local caching avoids duplicate page calls without treating access as permanent.'],
        ['What response from the live page check makes a candidate eligible?', 'A current page with HTTP 200 and matching page ID', ['Any redirect to a Confluence login page', 'Any HTTP response with the same title', 'A cached rank from an earlier viewer'], 'The check requires a successful current page response with the expected identity.'],
        ['What is the role of the viewer connection’s cloud ID?', 'It must match the candidate’s source cloud site', ['It determines the chunk token count', 'It replaces the page version number', 'It stores the model provider name'], 'A viewer grant to a different Atlassian cloud site does not authorize this source.']
      ],
      hard: [
        ['Atlassian returns an error after local source gates pass. What should the application do?', 'Fail closed for that page in this request', ['Return the chunk because local flags passed', 'Use the worker’s token as fallback', 'Cache the error as permanent access'], 'A transient live error cannot be interpreted as affirmative viewer permission.'],
        ['The viewer has an active grant, but document_versions is inactive. Can live access rescue the chunk?', 'No; the candidate fails the local current-version gate', ['Yes; live permission overrides index state', 'Yes; if the last run was completed', 'Yes; if a previous answer cited it'], 'Both current local source state and live viewer permission are required.'],
        ['What can be written during viewer authorization without changing the search result rows?', 'Rotated tokens on the viewer-owned connection', ['Recomputed vectors on every candidate chunk', 'A new imported_pages row for each page', 'A new conversation_turns row for every candidate'], 'An expired grant can refresh connections, but access checking does not rewrite candidate chunks.'],
        ['A viewer loses permission after a candidate was ranked but before it enters a prompt. What check catches that?', 'The live page request using that viewer’s grant', ['The original import job’s attempt count', 'The stored chunk rank from SQL', 'The sync schedule’s next due time'], 'The external viewer-specific check is designed to catch permission changes after indexing.'],
        ['Why is a worker grant insufficient even if it fetched the exact page?', 'It proves source ingestion access, not this viewer’s access', ['It never contains a cloud site ID', 'It is stored only in conversation history', 'It is automatically revoked after each batch'], 'Source ingestion and user disclosure are separate authorization decisions.']
      ]
    },
    'answer-a-first-chat-question': {
      basic: [
        ['What new ownership record is made when a viewer asks the first question without a conversation ID?', 'A conversations row for that viewer and workspace', ['A new turn without a conversation owner', 'A shared conversation row for every member', 'A reused thread from another viewer'], 'The server creates a viewer-owned thread before saving its first turn.'],
        ['The thread already exists. Where does the service persist its first question, answer, and status?', 'In a new conversation_turns row', ['In the existing conversations row', 'In the prior conversation_turns row', 'In a new conversations row for each turn'], 'The thread row anchors ownership; the turn row stores question, answer, status, and citations.'],
        ['What source may the chat service use for factual answers?', 'Selected currently authorized Confluence evidence', ['Any model knowledge without citations', 'Every indexed chunk in the workspace', 'A prior answer without checking its source'], 'The answer policy grounds factual claims in selected evidence that survives viewer access checks.'],
        ['What must a provider answer such as “Tuesday [S1]” satisfy?', 'S1 was supplied and its page remains visible', ['S1 appeared in an older conversation', 'S1 was a candidate but not selected', 'S1 matched a different viewer’s grant'], 'Citation labels are checked against this request’s supplied sources and revalidated before saving.'],
        ['What happens if no usable evidence is available?', 'A safe turn is saved with an insufficient-evidence status', ['A general-memory answer is saved as grounded', 'The conversation is deleted before a response', 'No turn is stored because retrieval was empty'], 'The chat path records a safe fallback rather than presenting unsupported factual text.']
      ],
      medium: [
        ['Why does creating a conversation not by itself prove an answer was saved?', 'The conversation and turn are separate writes', ['The turn always predates the conversation', 'The conversation holds all model text', 'The provider writes directly to the database'], 'The thread can exist before retrieval and provider work; the final turn is persisted later.'],
        ['What does hybrid retrieval contribute to the first answer?', 'Ranked candidate chunks that still need viewer access checks', ['A final answer with citations already validated', 'A permanent update to every candidate chunk', 'A replacement for the viewer’s active grant'], 'Retrieval produces candidates; local and live authorization determine usable evidence.'],
        ['Why are citation markers checked against selected source labels?', 'To reject labels absent from this request’s evidence', ['To select a new conversation owner', 'To decide the next scheduled import time', 'To refresh the model provider key'], 'Only labels placed in this request’s bounded prompt can support the answer.'],
        ['What does a successful first-turn insert retain for later history?', 'Question, answer, status, and citation metadata', ['The entire Atlassian access token', 'All transient candidate ranking scores', 'The raw model provider request socket'], 'The durable turn stores the user-facing outcome and source references, not every transient step.'],
        ['Why is a database search hit insufficient to include a chunk in the prompt?', 'The viewer may lack current Confluence permission', ['The chunk must belong to a completed chat thread', 'The search rank must be persisted first', 'The schedule must be due before reading'], 'The service checks a viewer-owned grant and live page access before exposing indexed text.']
      ],
      hard: [
        ['The model cites [S9], but only [S1] and [S2] were supplied. What should be saved?', 'An invalid-citation result, not a grounded answer', ['The answer with S9 added to citations', 'The answer after choosing the closest stored page', 'A new import run to discover S9'], 'A citation to an unsupplied label cannot support the factual answer.'],
        ['A cited page becomes inaccessible after generation but before turn persistence. What protects the response?', 'A final access check on the cited page', ['The model’s citation syntax alone', 'The old import run’s completed status', 'The cached vector score alone'], 'Final source validation prevents a once-eligible page from backing a newly saved answer after access changes.'],
        ['An unexpected provider error occurs after the thread is created. Which state is possible?', 'A conversation exists without a completed first turn', ['A grounded answer is automatically inserted', 'The source chunks are deleted with the thread', 'The conversation ownership changes to the worker'], 'Conversation creation and answer persistence are separate transactions, so a later unexpected failure can leave an empty thread.'],
        ['Why does the service bound the evidence placed in the model prompt?', 'To keep context limited to selected authorized passages', ['To hide page titles from the viewer after answering', 'To force every page into one import batch', 'To make citations unnecessary for short answers'], 'The prompt has a controlled evidence budget; more indexed content is not automatically passed to the model.'],
        ['A provider returns an answer with valid label syntax but no current viewer grant. What happens?', 'The answer cannot be accepted as grounded', ['The importer’s grant is used to authorize it', 'The label alone permits the source text', 'The conversation row grants source access'], 'Citation syntax does not override the viewer-specific grant and live page check.']
      ]
    },
    'answer-a-follow-up-question': {
      basic: [
        ['What must be checked before appending to an existing conversation?', 'The conversation belongs to this viewer and workspace', ['The conversation has exactly one previous turn', 'The prior answer cited an active page', 'The workspace contains an active source grant'], 'The server queries conversation ownership using ID, tenant, and user.'],
        ['What does a follow-up normally add to the database?', 'One new conversation_turns row', ['A second conversations row for the thread', 'An update to the previous answer row', 'A replacement of every earlier turn row'], 'The existing thread remains the ownership anchor while a new turn stores the new result.'],
        ['How does the service use earlier turns for a follow-up?', 'It loads a bounded set of recent questions as context', ['It copies the old answer as fresh evidence', 'It marks every old citation active again', 'It rewrites all earlier questions before retrieval'], 'Earlier questions help interpret the follow-up, but current evidence must be retrieved separately.'],
        ['What kind of source evidence supports the follow-up answer?', 'Freshly retrieved and authorized passages', ['The prior answer text without rechecking', 'Every chunk from the original conversation', 'Any page seen by an importer last week'], 'A follow-up re-runs retrieval and current viewer permission checks.'],
        ['What happens to the existing conversations row during a normal follow-up?', 'It is read for ownership and normally unchanged', ['It is replaced with a new viewer ID', 'It stores the complete new model prompt', 'It receives the new answer and citations'], 'The new turn carries the follow-up; the thread record is an ownership check.']
      ],
      medium: [
        ['Why can an old cited page disappear from the next answer?', 'Its grant, version, or live permission may have changed', ['A follow-up always excludes earlier cloud sites', 'The old conversation row is deleted each time', 'The new question must share the old chunk ID'], 'Each request checks current source state rather than inheriting old authorization.'],
        ['What happens if another workspace member guesses a conversation ID?', 'Ownership lookup rejects the append', ['Membership alone permits a new turn', 'The thread is copied to that member', 'The model decides whether to allow it'], 'The query binds conversation ID to both workspace and current viewer.'],
        ['What purpose does a bounded history window serve?', 'It supplies useful context without unbounded prompt growth', ['It permanently deletes older turns from storage', 'It replaces current source access checks', 'It ensures all old answers stay authorized'], 'The service limits recent question context and does not rewrite or authorize past source text.'],
        ['Where does a summary of omitted older questions live, if formed?', 'In memory for the current request', ['In a new imported_pages row', 'In the previous turn’s citation JSON', 'In the connection grant status'], 'A compact history prefix is request-local context, not a separate persisted record.'],
        ['What does the new turn’s citation set describe?', 'Evidence selected and validated for this follow-up', ['All citations from the first turn', 'The worker’s last imported page list', 'Every citation stored in the thread'], 'The new response has its own source selection and validation.']
      ],
      hard: [
        ['A prior answer remains stored, but its page is now inaccessible. What should the follow-up use?', 'Fresh authorized evidence or a safe failure status', ['The old answer as verified source text', 'The old page because its citation JSON exists', 'The importer’s grant to bypass viewer denial'], 'Stored history can guide context but cannot authorize an inaccessible source for a new answer.'],
        ['The conversation belongs to the right workspace but a different viewer. What is the result?', 'The ownership check rejects reuse', ['The workspace match is sufficient', 'The thread owner is silently changed', 'The new turn is inserted without citations'], 'Conversation IDs are scoped to both tenant and viewer, not tenant alone.'],
        ['A follow-up question is answered using a newly imported version. How should its citations be treated?', 'Cite the current selected version, not the old turn’s version', ['Retain the old version to preserve history', 'Remove all versions from citation metadata', 'Use the first page version for the thread'], 'Each answer cites the evidence that actually supported this request.'],
        ['Why is reading a recent conversation turn not itself an authorization event for its citation?', 'Saved history and current source permission are separate', ['Turns never contain any citation metadata', 'Only the worker may read conversation rows', 'A newer question deletes all past citations'], 'History can be loaded for context, but source text must pass current grant and page checks.'],
        ['If current retrieval finds no accessible source, what should the new turn reflect?', 'A safe non-answered status for this request', ['A copy of the prior grounded answer', 'A completed import status in place of answer', 'An automatic grant to the old cloud site'], 'The new request cannot claim an answer merely because earlier turns once had evidence.']
      ]
    },
    'recheck-chat-history-citations': {
      basic: [
        ['Why are citations checked when a viewer opens stored chat history?', 'Source access may have changed since the answer was saved', ['Saved citations need a fresh relevance ranking', 'Every saved answer is generated again', 'Stored answers must be reranked against new chunks'], 'Saved answer text can outlive the grant, version, or page permission that supported it.'],
        ['What ownership condition precedes reading a conversation’s turns?', 'The thread matches the current workspace and viewer', ['The thread has at least one successful citation', 'The thread matches the current workspace only', 'The cited page is in an active indexed version'], 'The server checks thread ID, tenant, and user before returning history.'],
        ['What happens when a cited source is unavailable?', 'That turn’s response is redacted and citations are emptied', ['The stored turn row is permanently overwritten', 'The whole conversation is deleted', 'The old answer is shown without its title'], 'The API response substitutes a fixed access-unavailable message without changing the stored row.'],
        ['Does opening history create a new chat turn?', 'No; it reads stored turns and validates their citations', ['Yes; one turn is inserted per cited page', 'Yes; the old answer becomes a new question', 'Yes; a turn records each permission check'], 'History is a read path, apart from possible token refresh as a side path.'],
        ['Which page version must a historical citation resolve to?', 'The exact version recorded in that citation', ['Any newer version from the same page', 'The latest version visible to the viewer', 'The version active when the thread was opened'], 'A new version cannot silently authorize text cited from an older one.']
      ],
      medium: [
        ['If one turn has two citations and only one remains accessible, what is returned for that turn?', 'A redacted answer with no citations', ['The original answer with one citation removed', 'The original answer because one source remains', 'A newly generated answer from the available page'], 'Every cited source for that saved turn must pass revalidation to expose its source-derived answer.'],
        ['What tables are read to validate citation source state locally?', 'Active versions and grants with no removal marker', ['Only conversation_turns and jobs', 'Only imported_pages and sync_schedules', 'Only sessions and oauth_attempts'], 'The visible_pages local query checks exact active versions, active grants, and no tombstone.'],
        ['Why is a live Atlassian page request still needed?', 'Local index state can lag behind current viewer permission', ['It updates the stored conversation answer', 'It calculates the original model prompt', 'It turns old citations into new chunks'], 'A viewer may lose page access without the local index changing immediately.'],
        ['What changes in the database when response redaction is applied?', 'No conversation_turns update occurs', ['The answer field becomes the redaction text', 'The citations JSON becomes empty permanently', 'The conversation owner is cleared'], 'Redaction is applied to the response object; stored history remains unchanged.'],
        ['What can happen on a later history request after temporary access failure?', 'The original answer may be shown if exact access is restored', ['The row is gone because the earlier response was redacted', 'The new request automatically reinserts every citation', 'The old version is treated as current without checking'], 'Every history read repeats checks; response-only redaction is reversible when conditions again hold.']
      ],
      hard: [
        ['Version 8 is active, but the saved citation references version 7. Is that citation visible?', 'No; exact-version matching rejects the stale citation', ['Yes; the active page ID is enough', 'Yes; if version 8 has the same title', 'Yes; if the old turn status was answered'], 'The local check intersects with the precise cloud, page, and version triple.'],
        ['A cited page passes local checks, but the live API times out. What is returned?', 'A redacted response for the affected turn', ['The stored answer because local checks passed', 'The answer with a warning but all citations', 'A rewritten turn using the importer’s grant'], 'Live viewer access fails closed when it cannot be confirmed.'],
        ['What can change as a side path during history validation?', 'An expired viewer connection’s encrypted tokens may refresh', ['The cited document chunk content is rewritten', 'The saved conversation answer is regenerated', 'The import run cursor moves forward'], 'Token maintenance can update a viewer-owned connection; the history read does not mutate the old answer.'],
        ['A turn has no citations and contains a safe fallback answer. What does history do?', 'Return it as stored without a source visibility call', ['Redact it because every turn needs a source', 'Generate a citation from the latest page', 'Delete it because status is not answered'], 'The citation revalidation path applies to turns that cite source pages; citation-free fallbacks carry no quoted source.'],
        ['Why can a former answer be withheld even though conversation_turns still contains its text?', 'Current disclosure depends on present source authorization', ['The table cannot read rows older than one day', 'A model provider owns the stored row', 'The page title changed its punctuation'], 'Historical storage records a past response; current viewer access controls what the API may reveal now.']
      ]
    },
    'capture-an-answer-trace': {
      basic: [
        ['What is an answer trace used for?', 'Offline evaluation of a chat answer path', ['Choosing evidence for future chat retrieval', 'Granting access to earlier cited pages', 'Replacing the saved conversation turn'], 'An optional capture preserves request observations for later quality analysis.'],
        ['Which row is committed before an evaluation capture is attempted?', 'The normal conversation_turns result', ['The evaluation_captures row itself', 'The selected source snapshot in memory', 'The final model context in memory'], 'Chat saves its user-facing turn first, then capture.finish attempts to persist a trace.'],
        ['Where can an offline evaluator read the request-time evidence and model context?', 'evaluation_captures.payload', ['conversation_turns.citations', 'document_versions.normalized_text', 'import_page_outcomes.error'], 'The evaluation_captures row stores JSON payload and a retention deadline.'],
        ['What limits whether capture runs for a chat request?', 'The feature must be enabled and the tenant enrolled', ['Every answered turn is captured by default', 'Feature enablement alone, for any tenant', 'Tenant enrollment alone, with capture disabled'], 'Capture is opt-in through configuration and a tenant enrollment list.'],
        ['What does a capture contain beyond a normal turn?', 'Selected evidence, context, timings, and model details', ['Only a duplicate question and answer string', 'Only final citations without the source snapshot', 'Only stage timings without selected evidence'], 'The trace records pipeline observations that are more detailed than stored citations.']
      ],
      medium: [
        ['Why does capture check selected versions again before inserting?', 'To avoid retaining evidence that became locally stale', ['To rerun the model against every version', 'To create a new connection for each page', 'To extend the conversation session'], 'finish checks exact active source versions and active grants at capture time.'],
        ['What does the shared row lock protect during capture?', 'Source version and grant state through commit', ['The browser cookie until the next request', 'Every worker job in the tenant', 'The model provider’s network socket'], 'The transaction locks source rows while it verifies and records the trace.'],
        ['How does a capture failure affect the already saved chat turn?', 'The turn remains committed and the failure is logged', ['The turn is always rolled back with the capture', 'The answer status changes to import_failed', 'The viewer loses access to the conversation'], 'Evaluation capture is best effort and follows the normal answer commit.'],
        ['What does expires_at control for a capture?', 'When the trace becomes ineligible for export and purgeable', ['When the chat answer itself disappears', 'When a Confluence page version is refreshed', 'When the viewer’s membership is revoked'], 'Capture retention is independent of conversation and source row lifetime.'],
        ['Which source permission was checked earlier in the answer path rather than by the capture lock query?', 'Live Atlassian access for the viewer', ['Whether a version row is locally active', 'Whether the connection grant is active', 'Whether the source identity matches the trace'], 'The capture validates local source state; live viewer permission occurred during retrieval and answer validation.']
      ],
      hard: [
        ['A selected page is deleted between answering and capture insertion. What is expected?', 'Capture skips or fails while the saved answer remains', ['Capture inserts the stale page text regardless', 'The turn is deleted with the source page', 'A new page version is inferred from the trace'], 'The post-answer local source check avoids a stale trace; best-effort capture does not roll back the chat turn.'],
        ['Why can disconnect purge captures across an entire workspace?', 'A payload may mix text from several source results', ['Captures own every connection in the workspace', 'The disconnect cannot identify its connection ID', 'Every captured turn has the same page version'], 'The conservative tenant-wide purge avoids retaining removed source text inside mixed model context.'],
        ['A fallback answer has no selected source snapshots. Can its trace still be useful?', 'Yes; it can record status and pipeline timing without source quotes', ['No; every capture requires one active document version', 'No; fallback answers are deleted before capture', 'Yes; it grants the viewer access to a source'], 'The trace can describe a failed or insufficient-evidence path even without selected pages.'],
        ['Why does capture use both a trace ID and a conversation ID?', 'They connect one observed request to its durable thread', ['They are interchangeable primary keys for chunks', 'They store two different Confluence cloud sites', 'They split the model prompt into two tables'], 'The IDs associate request-level diagnostics with the chat context while serving different identities.'],
        ['An active version is replaced concurrently while a capture checks it. What prevents a stale committed trace?', 'Exact active-source checks held under row locks', ['The browser’s last known page title', 'The lexical ranking score alone', 'The previous import run status alone'], 'The capture transaction holds selected source rows stable through its insert or skips if they are no longer active.']
      ]
    },
    'export-captures-for-evaluation': {
      basic: [
        ['Who initiates evaluation capture export?', 'An operator using the evaluation CLI', ['A browser opening chat history', 'The worker during retention maintenance', 'The chat service after saving each answer'], 'Export is an operator command, outside the normal viewer and worker request paths.'],
        ['What database operation does the export perform?', 'A filtered SELECT over evaluation_captures.payload', ['An UPDATE extending every capture expiry', 'A DELETE of all already exported traces', 'An INSERT of new chat turns'], 'The export reads unexpired tenant captures without changing their rows.'],
        ['How does the export serialize payloads for streaming offline analysis?', 'One JSON payload per line in a new file', ['One JSON document for the entire batch', 'One CSV record for each capture payload', 'One JSON file per conversation trace'], 'The CLI writes an exclusive JSONL artifact for offline analysis.'],
        ['Which capture rows qualify for a tenant export?', 'Matching tenant, creation cutoff, and future expiry', ['Unexpired captures across all tenants', 'All tenant captures regardless of expiry', 'Tenant captures created before the cutoff'], 'The query scopes by tenant and since time and excludes expired rows.'],
        ['Does export rerun retrieval for each saved trace?', 'No; it serializes captured request-time payloads', ['Yes; it refreshes every source page', 'Yes; it regenerates each model answer', 'Yes; it rebuilds all chunk vectors'], 'A capture is a snapshot of what the answer path observed; export reads that snapshot.']
      ],
      medium: [
        ['Why does the export query request one row beyond the limit?', 'To detect overflow instead of truncating', ['To provide a checksum row in the file', 'To reserve one row for the next tenant', 'To refresh one expired capture'], 'The extra row proves the selected set exceeds the requested cap.'],
        ['What happens if the destination file already exists?', 'The command refuses to overwrite it', ['The command appends duplicate payloads', 'The command replaces it after a backup', 'The command deletes matching database rows'], 'Exclusive file creation protects an earlier evaluation artifact.'],
        ['What does an empty eligible result produce?', 'A newly created empty JSONL output file', ['An automatic cross-tenant export', 'A new capture with a failure status', 'A deletion of the selected conversation'], 'The query can return zero rows; the CLI still creates the requested artifact.'],
        ['Why is a tenant predicate necessary with administrative credentials?', 'It keeps the output scoped to the requested workspace', ['It makes the query update row-level policies', 'It ensures every capture has one citation', 'It chooses the model provider for export'], 'The CLI can read across tenants, so its SQL explicitly filters the requested tenant.'],
        ['What happens if writing the JSONL file fails partway through?', 'The partial file is removed and the error is raised', ['The partial file is kept as complete', 'The database rows are deleted to match the file', 'The limit is raised and writing resumes'], 'The CLI unlinks a partial artifact rather than leaving an ambiguous export.']
      ],
      hard: [
        ['An export exceeds its row limit. What is the safe next step?', 'Split the time window and rerun without altering rows', ['Accept the first rows as a complete sample', 'Raise the limit by changing capture expiry', 'Delete older turns until it fits'], 'Overflow is reported before a truncated file is presented; smaller scoped runs can cover the data.'],
        ['A capture is absent from a later export. What can be concluded?', 'It may have failed current filters or been purged', ['No answer was saved for that request', 'Its model output failed validation', 'Its source page was never imported'], 'Expiry, disconnect, page deletion, tenant, and cutoff can all affect eligibility.'],
        ['Does the CLI recheck present Atlassian permission for captured source text?', 'No; it exports retained request-time snapshots', ['Yes; every payload is reauthorized live', 'Yes; it rewrites stale citations first', 'No; it instead grants new viewer access'], 'Export is an administrative read of saved traces, not a current viewer retrieval path.'],
        ['What protects file confidentiality at creation?', 'Exclusive creation with mode 0600', ['A public browser cache header', 'The source page’s lexical score', 'The import run’s lease timeout'], 'The CLI creates a new file in restrictive mode because payloads can contain source-derived text.'],
        ['What does retrying the same export interval guarantee?', 'A fresh read of still-retained matching captures', ['Byte-identical results regardless of expiry', 'An incremented capture exported_at field', 'A replacement of the prior destination file'], 'The database is unchanged by export, but expiry or source cleanup can reduce later results.']
      ]
    },
    'purge-expired-captures': {
      basic: [
        ['Which rows does the expiry purge delete?', 'evaluation_captures with expires_at at or before now', ['Captures older than a fixed creation cutoff', 'Captures linked to a disconnected source', 'Only captures from answered chat turns'], 'The SQL delete compares capture expiry to PostgreSQL now().'],
        ['Does purging an expired capture delete its conversation?', 'No; capture retention is separate from chat history', ['Yes; the conversation is a child of the capture', 'Yes; all turns are deleted by cascade', 'No; it instead extends the chat session'], 'Deleting a capture removes its trace payload, not its parent conversation or turns.'],
        ['Where can expiry purge be initiated?', 'By worker maintenance or the operator CLI', ['Only through worker maintenance', 'Only through an operator CLI command', 'By an export request after writing a file'], 'Both the worker loop and the CLI call the same purge function.'],
        ['Which timestamp is authoritative for capture retention?', 'The stored evaluation_captures.expires_at', ['The capture’s created_at plus a fixed interval', 'The conversation’s created_at plus retention', 'The operator’s export since cutoff'], 'The database predicate uses the stored deadline and PostgreSQL current time.'],
        ['What happens to an unexpired capture during expiry purge?', 'It stays until expiry or another privacy purge', ['It is deleted with all older captures', 'Its expiry is extended automatically', 'It is removed after its answer is viewed'], 'The delete predicate targets only captures whose deadlines have passed.']
      ],
      medium: [
        ['Is daily capture purge represented as a jobs queue row?', 'No; the worker loop runs it as periodic maintenance', ['Yes; every purge creates an import_run', 'Yes; each capture is a separate probe job', 'No; it runs only when a viewer logs in'], 'The worker checks its maintenance clock separately from claiming normal jobs.'],
        ['Why can an expired row be absent from export before physical deletion?', 'The export query filters for expires_at later than now', ['The worker changes its tenant ID at expiry', 'The model provider deletes its citation', 'The browser hides all old conversations'], 'Export eligibility has its own expiry predicate even if the purge has not yet removed the row.'],
        ['What does repeating purge immediately after a successful run do?', 'It finds no already-deleted expired rows', ['It deletes the same payload a second time', 'It extends every unexpired deadline', 'It reopens the last export artifact'], 'The SQL delete is idempotent for rows already removed.'],
        ['How is a source-disconnect purge different from expiry purge?', 'It can remove workspace captures before their deadline', ['It only changes capture expiry timestamps', 'It keeps source text until the next daily cycle', 'It is limited to one expired trace ID'], 'Privacy cleanup on disconnect is tenant-scoped and can precede normal retention expiry.'],
        ['What does the worker do after a successful maintenance delete?', 'Continue normal queue polling and claims', ['Stop all imports until an operator approves', 'Create a new Confluence grant', 'Reset every job attempt number'], 'Capture cleanup is periodic housekeeping, not a replacement for queue work.']
      ],
      hard: [
        ['A purge transaction fails in the worker loop. What state is expected?', 'Rows remain for a later retry while queue work continues', ['Rows are half deleted and the queue stops', 'All conversations are rolled back', 'The worker marks every capture exported'], 'A failed delete does not commit; the worker logs it and keeps processing jobs.'],
        ['After a worker purge failure, when is its next automatic attempt in that process?', 'Roughly a day later unless it restarts', ['Immediately before every claimed job', 'Only after a successful import', 'Exactly when the oldest chat turn expires'], 'The loop advances its monotonic maintenance checkpoint even on an exception.'],
        ['Why can a manual purge be useful after a long worker outage?', 'It removes accumulated rows whose deadlines passed', ['It reconstructs missing model prompts', 'It refreshes expired Confluence grants', 'It restores a deleted conversation'], 'The CLI invokes the same expiry delete without waiting for the worker’s next cycle.'],
        ['Can expiry purge require a live Atlassian page check?', 'No; it only removes rows past their stored deadline', ['Yes; permission defines the retention timestamp', 'Yes; every payload must be reindexed first', 'No; it instead updates all source pages'], 'Deletion follows the database deadline and cannot expose source content to a viewer.'],
        ['What can still cause an unexpired capture to disappear?', 'Workspace privacy cleanup after disconnect or source removal', ['A lexical search with no matching terms', 'A viewer opening a different conversation', 'A new query vector with lower similarity'], 'Source-related cleanup can purge captures before expires_at because they may retain removed text.']
      ]
    },
    'run-a-queue-probe': {
      basic: [
        ['What does a queue probe test?', 'Durable enqueue, worker claim, and completion', ['Confluence page parsing and embedding', 'Chat citation validation under load', 'Atlassian OAuth site selection'], 'A probe exercises the queue path without importing source data.'],
        ['An operator enqueues a probe. What durable work item can a worker claim?', 'A durable jobs row identified by kind probe', ['An import_runs row with status pending', 'A document_chunks row with active false', 'A sync_schedules row with next_run_at due'], 'The lightweight work item is a jobs row of the probe kind.'],
        ['Does a probe require a paired import_runs row?', 'No; it is a queue job without an import run', ['Yes; every job has a run with the same ID', 'Yes; it stores the cursor in import_runs', 'No; it instead creates a source page'], 'The probe tests queue mechanics independently of Confluence import state.'],
        ['What should the worker do after claiming a probe?', 'Mark its jobs row done and clear the lease', ['Return it to pending for another claim', 'Leave it running until the lease expires', 'Mark it failed after a successful claim'], 'The probe handler completes quickly without source processing.'],
        ['What can an operator infer from a completed probe?', 'The queue accepted and a worker completed the job', ['All Confluence permissions are valid', 'Every indexed vector is current', 'All chat citations are authorized'], 'Probe success validates queue plumbing, not external source or answer behavior.']
      ],
      medium: [
        ['Why does a probe use the normal claim path?', 'To exercise row locking, attempts, and leases', ['To reuse a page body from an import', 'To verify viewer-owned chat history', 'To regenerate expired OAuth tokens'], 'The same jobs claim mechanism handles probe and import kinds.'],
        ['What does a stable probe job key support?', 'Idempotent enqueue behavior for repeated checks', ['A permanent viewer access grant', 'A replacement Confluence page version', 'A ranking tie break between chunks'], 'The unique job key avoids accidental duplicate work for the same probe request.'],
        ['Which jobs fields change on a successful probe claim?', 'status, attempts, lease_until, and updated_at', ['page_id, version, title, and body_cipher', 'tenant_id, cursor, space_index, and counters', 'answer, citations, status, and conversation_id'], 'The worker claims the jobs row through the ordinary lease and attempt update.'],
        ['What is the probe’s final queue state?', 'done with no active lease', ['running with an extended lease', 'pending with the same attempt', 'failed with a new import cursor'], 'The probe handler closes the queue item and releases its lease.'],
        ['What happens to source and index tables after a probe succeeds?', 'They remain unchanged', ['A page version is published', 'A tombstone is cleared', 'Every chunk embedding is refreshed'], 'The probe has no Confluence fetch, import run, or indexing stage.']
      ],
      hard: [
        ['A probe is pending but no worker claims it. What does this prove?', 'Enqueue worked, but processing is unproven', ['The Confluence grant is revoked', 'The probe answer lacks citations', 'The import cursor is invalid'], 'A pending row confirms queue insertion only; completion requires a worker claim and handler.'],
        ['Two workers poll the queue concurrently. What prevents both claiming the same probe row?', 'FOR UPDATE SKIP LOCKED in the claim query', ['The probe key alone after insertion', 'The browser’s session cookie', 'The schedule’s next_run_at timestamp'], 'Row locking makes one worker claim a job while another skips the locked row.'],
        ['A worker dies after claiming a probe. How can it be processed later?', 'Its expired lease makes it claimable again with a new attempt', ['The browser must create a new import run', 'The old attempt is accepted forever without a lease', 'The model provider retries the probe'], 'The normal queue lease and attempt mechanics cover probe recovery.'],
        ['Why does a completed probe not prove Confluence ingestion health?', 'It does not call Confluence or parse and index pages', ['It always uses a different database', 'It bypasses the jobs claim path', 'It deletes every import run before completion'], 'A probe isolates queue execution from the many external and indexing stages of imports.'],
        ['What separates the probe’s result from an import run result?', 'Probe completion updates jobs but has no import_runs checkpoint', ['Probe completion writes a page outcome and no job', 'Probe completion publishes an active document version', 'Probe completion sets a Confluence cursor in sessions'], 'The probe is only a jobs row, so it has no crawl progress or page counts.']
      ]
    }
  };

  // Basic options are written as complete hypotheses about the actor and rows.
  // Their order is [correct, distractor 1, distractor 2, distractor 3].
  const basicOptions = {
    'restore-a-page-that-returns': [
      [
        'The import worker upserts the fetched source into imported_pages before rebuilding its searchable index.',
        'The import worker updates an earlier import_page_outcomes row instead of persisting this run’s fetched source.',
        'The import worker deletes removed_pages first, before it has stored or indexed the returning source.',
        'The import worker reactivates an old document_versions row instead of indexing the newly fetched source.'
      ],
      [
        'Retrieval checks removed_pages for the source tombstone and withholds its chunks until restoration clears that row.',
        'Retrieval treats the previous import_runs cursor as the marker that suppresses this source page.',
        'Retrieval uses an older import_page_outcomes status as the permanent exclusion for this page.',
        'Retrieval treats imported_pages.updated_at as a removal marker rather than checking removed_pages.'
      ],
      [
        'After source and index writes succeed, the import worker deletes the matching removed_pages tombstone.',
        'After reimport, the import worker only changes removed_pages.removed_at and leaves retrieval exclusion in place.',
        'After reimport, the import worker keeps removed_pages until another complete scan confirms the page.',
        'After reimport, the import worker adds an inactive flag to removed_pages instead of deleting the row.'
      ],
      [
        'The claimed import worker uses the connection grant to fetch Confluence and rebuild imported_pages and index rows.',
        'The scheduler fetches page content while creating the next sync_schedules entry and rebuilds the index itself.',
        'The viewer’s browser fetches Confluence content during chat and writes the restored imported_pages row.',
        'A database trigger fetches Confluence after removed_pages changes and publishes the replacement document_versions row.'
      ],
      [
        'Retrieval requires an active indexed version and a current page-access check using that viewer’s own grant.',
        'Retrieval accepts a completed import_runs row and the worker’s grant as authorization for every viewer.',
        'Retrieval accepts an imported outcome and the source owner’s connection grant without checking this viewer.',
        'Retrieval accepts a recent citation and active chunk even when the current viewer cannot access the page.'
      ]
    ],
    'complete-a-successful-full-scan': [
      [
        'The import worker completes import_runs only after every selected space is exhausted and no page outcome failed.',
        'The import worker completes import_runs as soon as one selected space yields its first valid page.',
        'The import worker completes import_runs once the jobs lease has lasted sixty seconds, regardless of coverage.',
        'The import worker completes import_runs whenever sync_schedules has a row for that connection.'
      ],
      [
        'The import worker recounts imported and failed pages from this run’s import_page_outcomes rows at finalization.',
        'The import worker trusts import_runs progress counters without recounting per-page outcomes before finalization.',
        'The import worker counts active document_chunks and treats that as the number of imported pages.',
        'The import worker asks Confluence for the selected spaces’ total page count instead of reading outcomes.'
      ],
      [
        'A clean scan updates sync_schedules with selected spaces and a future next_run_at for recurring work.',
        'A clean scan resets import_runs to pending with a fresh cursor rather than closing this run.',
        'A clean scan claims a new jobs lease immediately rather than recording the next scheduled due time.',
        'A clean scan stores the next due time on import_page_outcomes rows for each page.'
      ],
      [
        'The worker marks the paired jobs row done and clears its lease when import_runs completes successfully.',
        'The worker returns jobs to pending and extends its lease after the full scan completes.',
        'The worker marks jobs failed and resets attempts even though the scan completed without failed pages.',
        'The worker leaves jobs running with a new cursor after all selected spaces are exhausted.'
      ],
      [
        'The worker reconciles imported_pages in selected spaces that lack an import_page_outcomes observation in this clean run.',
        'The worker removes every imported_pages row whose chunks did not appear in the current search result.',
        'The worker removes every imported_pages row whose title differs from an earlier import result.',
        'The worker reconciles imported_pages outside the selected spaces even though this scan never observed them.'
      ]
    ],
    'run-lexical-search': [
      [
        'The application server matches question terms against each active document_chunks.search_vector in the lexical SQL branch.',
        'The application server uses cosine distance between embeddings as the lexical match test for document_chunks.',
        'The application server matches only imported_pages titles and ignores the document_chunks search vector.',
        'The application server reads import_page_outcomes for matching terms instead of searching indexed chunk text.'
      ],
      [
        'The application server reads document_chunks and ranks matches; this search does not update chunk rows.',
        'The application server rewrites document_chunks.search_vector for every chunk matching the viewer’s question.',
        'The application server marks matching document_chunks active as part of the read-time lexical search.',
        'The application server stores a new rank column value on each document_chunks row it returns.'
      ],
      [
        'The lexical SQL branch orders document_chunks by full-text rank and uses chunk ID to break ties.',
        'The lexical SQL branch chooses the newest imported_pages row before comparing any matching chunk rank.',
        'The lexical SQL branch chooses the shortest document_chunks passage and then breaks ties by page ID.',
        'The lexical SQL branch orders document_chunks by vector distance and uses source title to break ties.'
      ],
      [
        'The query excludes chunks whose document_versions row is inactive or whose source has a removed_pages tombstone.',
        'The query excludes every chunk from a connection whose latest import_runs row is partial.',
        'The query excludes chunks when another cloud site has a viewer-owned connections grant.',
        'The query excludes chunks whenever sync_schedules contains a pending future crawl for their space.'
      ],
      [
        'Before display, the application server checks a viewer-owned connections grant and live permission for the page.',
        'Before display, the application server accepts the importer’s connections grant as permission for this viewer.',
        'Before display, the application server writes the candidate rank to document_chunks as proof of authorization.',
        'Before display, the application server puts the ranked chunk in the prompt without a viewer access check.'
      ]
    ],
    'run-semantic-vector-search': [
      [
        'The application server embeds the viewer question into a transient 384-dimensional vector before querying document_chunks.',
        'The application server recomputes every stored document_chunks embedding before comparing it with the question.',
        'The application server persists a full-text search_vector for the viewer question as a new chunk row.',
        'The application server stores a permanent cosine-distance score beside each document_chunks embedding.'
      ],
      [
        'The vector SQL compares the query against active document_chunks written with the current embedding model.',
        'The vector SQL also compares superseded document_versions chunks because their vectors might be closer.',
        'The vector SQL combines document_chunks embeddings from every model without checking embedding_model.',
        'The vector SQL restricts document_chunks to pages seen in the most recent import_runs row.'
      ],
      [
        'The application server reads stored document_chunks embeddings and leaves their vector values unchanged.',
        'The application server refreshes each stored document_chunks vector on every viewer search request.',
        'The application server replaces document_chunks embeddings with the current question vector during comparison.',
        'The application server writes the query-to-chunk distance onto every document_chunks row it evaluates.'
      ],
      [
        'The pgvector cosine-distance operator orders document_chunks embeddings by closeness to the query vector.',
        'The PostgreSQL full-text ts_rank_cd score orders document_chunks by semantic vector distance.',
        'The imported_pages update timestamp determines which document_chunks embedding is closest to the question.',
        'The document_chunks.token_count field determines semantic distance without reading the stored vector.'
      ],
      [
        'The application server applies active-source gates and live viewer access checks before exposing a vector candidate.',
        'The application server exposes any document_chunks row appearing in the first fifty vector matches.',
        'The application server trusts the importer’s active connections grant as access for the current viewer.',
        'The application server shows a vector candidate as soon as document_versions is active, without live access.'
      ]
    ],
    'suppress-a-removed-page': [
      [
        'Retrieval sees a matching removed_pages row and withholds every chunk from that source page.',
        'Retrieval treats removed_pages as a request to create a replacement document_chunks row immediately.',
        'Retrieval shows the removed page with a warning while still returning its old document_chunks text.',
        'Retrieval reopens the previous import_runs row when removed_pages identifies a missing source.'
      ],
      [
        'The application server filters document_chunks through removed_pages without writing to either table during search.',
        'The application server clears document_chunks content for each removed_pages match during the search request.',
        'The application server marks an old document_versions row active whenever its page has a tombstone.',
        'The application server inserts import_page_outcomes rows for tombstoned candidates during retrieval.'
      ],
      [
        'The application server matches removed_pages to a candidate by tenant, connection, and page ID.',
        'The application server matches removed_pages by cloud site, page ID, and source version alone.',
        'The application server matches removed_pages by tenant, page ID, and document_chunks ordinal.',
        'The application server matches removed_pages by import run, connection, and page ID.'
      ],
      [
        'A removed_pages match excludes the source before lexical rank can make its chunks visible.',
        'A high lexical score overrides removed_pages and returns a source despite its removal marker.',
        'A close embedding lets document_chunks bypass removed_pages after lexical and vector scores agree.',
        'A completed import_runs row lets retrieval ignore removed_pages for its formerly selected spaces.'
      ],
      [
        'A removed_pages tombstone also blocks stale document_chunks that remain visible during cleanup.',
        'A removed_pages tombstone keeps the last source HTML so retries can skip Confluence fetches.',
        'A removed_pages tombstone replaces every document_versions active flag in the search query.',
        'A removed_pages tombstone records each page observed during the current worker batch.'
      ]
    ],
    'check-viewer-source-access': [
      [
        'The application server uses the current viewer’s active connections grant for the same Atlassian cloud site.',
        'The application server accepts any worker’s connections grant in the tenant for this viewer.',
        'The application server uses the importer’s connections grant even when the viewer lacks one.',
        'The application server relies on a conversation owner’s earlier grant instead of the current viewer’s.'
      ],
      [
        'The application server calls Atlassian with the viewer grant to confirm the page is visible now.',
        'The application server calls Atlassian to increase a stored document_chunks ranking score before disclosure.',
        'The application server calls Atlassian to confirm only the importer’s historical page access.',
        'The application server calls Atlassian to append import_page_outcomes to the current worker run.'
      ],
      [
        'The application server accepts only an active document_versions row for the currently indexed source page.',
        'The application server accepts any document_versions row cited by an earlier answer, even if inactive.',
        'The application server always chooses the earliest document_versions row for the source connection.',
        'The application server lets the browser select which document_versions row authorizes the candidate.'
      ],
      [
        'The application server rejects a candidate with a matching removed_pages row before returning its text.',
        'The application server returns a tombstoned candidate when its document_chunks embedding is sufficiently close.',
        'The application server returns a tombstoned candidate with a stale-source warning and its old text.',
        'The application server inserts a new import_page_outcomes row when retrieval meets a tombstone.'
      ],
      [
        'The application server filters readable evidence for this request without changing document_chunks text.',
        'The application server rewrites document_chunks text after each live viewer permission check.',
        'The application server updates document_chunks source offsets after each live Atlassian response.',
        'The application server marks every checked document_chunks row active regardless of permission result.'
      ]
    ],
    'answer-a-first-chat-question': [
      [
        'The chat server creates a conversations row owned by this viewer within the current workspace.',
        'The chat server inserts conversation_turns without a parent conversations row or viewer ownership.',
        'The chat server creates one shared conversations row for all members of the workspace.',
        'The chat server reuses a conversations row owned by another viewer in the workspace.'
      ],
      [
        'The chat server inserts question, answer, status, and citations into a new conversation_turns row.',
        'The chat server writes the first question and answer directly into the conversations owner row.',
        'The chat server overwrites a previous conversation_turns row when storing the first answer.',
        'The chat server creates another conversations row for every turn instead of appending to the thread.'
      ],
      [
        'The chat server grounds factual claims in selected Confluence passages authorized for this viewer now.',
        'The chat server relies on uncited model memory when the workspace has indexed Confluence pages.',
        'The chat server may use every indexed document_chunks row regardless of current page permission.',
        'The chat server treats an earlier answer as fresh evidence without rechecking its source page.'
      ],
      [
        'The chat server accepts S1 only if that label was supplied and its page remains visible.',
        'The chat server accepts S1 whenever the same label appeared in an older conversation turn.',
        'The chat server accepts S1 if retrieval ranked its page, even though it was not selected.',
        'The chat server accepts S1 when another viewer’s connections grant allows that page.'
      ],
      [
        'The chat server saves a safe conversation_turns fallback with an insufficient-evidence status.',
        'The chat server saves an uncited model-memory answer as grounded in conversation_turns.',
        'The chat server deletes conversations before responding because retrieval returned no passages.',
        'The chat server skips conversation_turns persistence whenever authorized retrieval returns no evidence.'
      ]
    ],
    'answer-a-follow-up-question': [
      [
        'The chat server verifies conversations belongs to this viewer and workspace before appending another turn.',
        'The chat server appends only when conversations contains exactly one earlier turn for that thread.',
        'The chat server appends only when the previous conversation_turns row cited an active page.',
        'The chat server treats a workspace connections grant as sufficient proof of conversation ownership.'
      ],
      [
        'The chat server inserts one new conversation_turns row under the existing viewer-owned conversations row.',
        'The chat server creates a second conversations row for the follow-up instead of adding a turn.',
        'The chat server overwrites the previous conversation_turns answer with the new follow-up result.',
        'The chat server replaces every earlier conversation_turns row when it receives a follow-up.'
      ],
      [
        'The chat server reads a bounded set of recent conversation_turns questions to interpret the follow-up.',
        'The chat server copies an earlier conversation_turns answer into the prompt as fresh source evidence.',
        'The chat server marks old conversation_turns citations active without rechecking source permissions.',
        'The chat server rewrites all earlier conversation_turns questions before running retrieval again.'
      ],
      [
        'The chat server retrieves new passages and checks the viewer’s current grant and page access.',
        'The chat server reuses the prior conversation_turns answer without checking its cited page again.',
        'The chat server includes every document_chunks row once mentioned in the original conversation.',
        'The chat server accepts any page the import worker observed in a recent run.'
      ],
      [
        'The chat server reads conversations for ownership and normally leaves that thread row unchanged.',
        'The chat server changes conversations.user_id to the current viewer when processing the follow-up.',
        'The chat server stores the complete model prompt inside conversations instead of a new turn.',
        'The chat server writes the new answer and citations into conversations rather than conversation_turns.'
      ]
    ],
    'recheck-chat-history-citations': [
      [
        'The chat server rechecks citations because source grants and page visibility may have changed since saving.',
        'The chat server reranks saved citations by relevance before returning the same old answer text.',
        'The chat server generates a fresh model answer for every stored conversation_turns row opened in history.',
        'The chat server compares every old answer with new document_chunks rankings before showing history.'
      ],
      [
        'The chat server reads conversation_turns only after conversations matches this workspace and current viewer.',
        'The chat server reads conversation_turns whenever the thread contains one successful historical citation.',
        'The chat server reads conversation_turns when conversations matches the workspace, regardless of viewer.',
        'The chat server checks active document_versions as a substitute for verifying conversations ownership.'
      ],
      [
        'The chat server redacts that turn in the response and returns no citations, leaving conversation_turns unchanged.',
        'The chat server permanently overwrites conversation_turns.answer whenever a citation cannot be reopened.',
        'The chat server deletes the whole conversations thread after one cited source becomes unavailable.',
        'The chat server returns the historical answer text but hides only the source title in the response.'
      ],
      [
        'Opening history reads conversation_turns and validates cited pages without inserting a new chat turn.',
        'Opening history inserts one conversation_turns row for every citation in the old answer.',
        'Opening history turns the old answer into a new question and saves another conversation_turns row.',
        'Opening history saves every page permission check as a separate conversation_turns row.'
      ],
      [
        'The chat server requires the exact document_versions version recorded in the saved citation.',
        'The chat server lets a newer document_versions row authorize a citation to an older page version.',
        'The chat server picks any currently visible document_versions row for the page, regardless of citation version.',
        'The chat server substitutes whichever document_versions row was active when the thread was opened.'
      ]
    ],
    'capture-an-answer-trace': [
      [
        'The chat server stores evaluation_captures to inspect the evidence and model path of an answer offline.',
        'The chat server reads evaluation_captures to choose source passages for future ordinary chat retrieval.',
        'The chat server writes evaluation_captures as a grant that restores access to earlier cited pages.',
        'The chat server uses evaluation_captures instead of saving a normal conversation_turns result.'
      ],
      [
        'The chat server commits the conversation_turns result before attempting the optional evaluation_captures insert.',
        'The chat server commits evaluation_captures before saving the conversation_turns answer shown to the viewer.',
        'The chat server treats its in-memory selected-source snapshot as a committed database row.',
        'The chat server treats its in-memory model context as the committed conversation_turns result.'
      ],
      [
        'The offline evaluator reads evaluation_captures.payload for request-time evidence, context, timing, and model details.',
        'The offline evaluator reads only conversation_turns.citations to reconstruct the complete model context.',
        'The offline evaluator reads document_versions text as the exact trace captured for that answer.',
        'The offline evaluator reads import_page_outcomes.error as the saved prompt and source snapshot.'
      ],
      [
        'The chat server attempts evaluation_captures only when capture is enabled and this tenant is enrolled.',
        'The chat server captures every answered conversation_turns row without checking feature configuration.',
        'The chat server captures all tenants when the feature is enabled, even without enrollment.',
        'The chat server captures an enrolled tenant even when capture is disabled globally.'
      ],
      [
        'The evaluation_captures payload includes selected evidence, prompt context, timings, and model identifiers.',
        'The evaluation_captures payload duplicates only the final conversation_turns question and answer strings.',
        'The evaluation_captures payload stores only final citations without selected source snapshots.',
        'The evaluation_captures payload records only stage durations and omits the evidence used by the answer.'
      ]
    ],
    'export-captures-for-evaluation': [
      [
        'An operator invokes the evaluation CLI to export evaluation_captures for one explicit tenant.',
        'A browser history request automatically exports evaluation_captures for the current viewer.',
        'The queue worker exports evaluation_captures payloads while running its daily expiry maintenance.',
        'The chat server exports evaluation_captures after every saved conversation_turns answer.'
      ],
      [
        'The operator CLI runs a tenant and time filtered SELECT of evaluation_captures.payload.',
        'The operator CLI updates evaluation_captures.expires_at to extend retention during export.',
        'The operator CLI deletes each evaluation_captures row after writing it to disk.',
        'The operator CLI inserts a new conversation_turns row for every exported capture.'
      ],
      [
        'The operator CLI writes one evaluation_captures JSON payload per line in a new local file.',
        'The operator CLI writes all evaluation_captures payloads into one large JSON document.',
        'The operator CLI converts each evaluation_captures payload to a CSV record before writing.',
        'The operator CLI creates a separate JSON file for each conversation trace in the export.'
      ],
      [
        'The SELECT keeps evaluation_captures matching tenant, creation cutoff, and a future expires_at.',
        'The SELECT includes every unexpired evaluation_captures row from all workspaces.',
        'The SELECT includes all tenant evaluation_captures rows even after their expiry.',
        'The SELECT includes tenant evaluation_captures created before the requested since cutoff.'
      ],
      [
        'The operator CLI serializes stored evaluation_captures snapshots without rerunning retrieval or generation.',
        'The operator CLI refetches every cited Confluence page before exporting the saved capture.',
        'The operator CLI asks the model to regenerate each answer before writing its capture.',
        'The operator CLI recomputes all document_chunks vectors before exporting any capture payload.'
      ]
    ],
    'purge-expired-captures': [
      [
        'The queue worker deletes evaluation_captures rows whose stored expires_at is at or before database now().',
        'The queue worker deletes evaluation_captures solely because their created_at passed a fixed global cutoff.',
        'The queue worker uses the expiry purge to delete only captures linked to disconnected sources.',
        'The queue worker deletes only evaluation_captures associated with answered conversation_turns rows.'
      ],
      [
        'The purge deletes evaluation_captures rows but leaves their parent conversations and conversation_turns intact.',
        'The purge deletes conversations because each conversation is a child of evaluation_captures.',
        'The purge cascades from evaluation_captures into every related conversation_turns answer row.',
        'The purge leaves captures untouched and instead extends the viewer’s sessions expiry.'
      ],
      [
        'The queue worker runs periodic evaluation_captures cleanup; an operator can invoke the same CLI purge.',
        'Only the queue worker can delete expired evaluation_captures; there is no manual CLI path.',
        'Only an operator CLI can delete expired evaluation_captures; the worker never performs maintenance.',
        'An export command purges evaluation_captures automatically after writing its output file.'
      ],
      [
        'PostgreSQL compares evaluation_captures.expires_at with now() to decide which trace rows have expired.',
        'PostgreSQL adds a fixed interval to evaluation_captures.created_at for every purge decision.',
        'PostgreSQL uses conversations.created_at plus retention to decide when captures should disappear.',
        'PostgreSQL treats the operator’s export since cutoff as the capture deletion deadline.'
      ],
      [
        'An unexpired evaluation_captures row remains until its deadline or a separate privacy cleanup removes it.',
        'The purge deletes unexpired evaluation_captures whenever any older capture has already expired.',
        'The purge automatically extends evaluation_captures.expires_at instead of leaving the row in place.',
        'The purge removes an unexpired evaluation_captures row as soon as its answer is viewed.'
      ]
    ],
    'run-a-queue-probe': [
      [
        'A queue probe verifies that jobs can be enqueued, claimed by a worker, and completed.',
        'A queue probe fetches Confluence pages and writes document_chunks embeddings for a workspace.',
        'A queue probe validates every stored chat citation against current source permissions under load.',
        'A queue probe performs Atlassian OAuth site selection before creating a connections row.'
      ],
      [
        'The operator enqueues a durable jobs row with kind probe for a worker to claim.',
        'The operator enqueues an import_runs row with pending status to represent the probe.',
        'The operator inserts a document_chunks row with active false as the probe work item.',
        'The operator creates a sync_schedules row due immediately instead of a queue job.'
      ],
      [
        'A probe is a jobs row with no paired import_runs row or Confluence crawl state.',
        'Every probe jobs row must share an ID with a pending import_runs row.',
        'A probe stores a page cursor in import_runs even though it fetches no pages.',
        'A probe creates imported_pages directly rather than creating an import run.'
      ],
      [
        'After claiming a probe, the worker marks jobs done and clears its lease.',
        'After claiming a probe, the worker returns jobs to pending for another claim.',
        'After claiming a probe, the worker leaves jobs running until its lease expires.',
        'After claiming a probe, the worker marks jobs failed despite processing it successfully.'
      ],
      [
        'A completed jobs probe proves durable enqueue and worker completion in the queue path.',
        'A completed jobs probe proves every Confluence permission and connection token remains valid.',
        'A completed jobs probe proves every document_chunks embedding uses the current model.',
        'A completed jobs probe proves all prior conversation_turns citations remain authorized.'
      ]
    ]
  };

  // Each advanced row supplies its own sentence frame. The four short source
  // concepts become competing statements about the same concrete checkpoint.
  const advancedFrames = {
    'restore-a-page-that-returns': {
      medium: [
        ['The worker rereads imported_pages ', ' before indexing the returned source'],
        ['From the returned HTML, the worker persists ', ' in source or index storage'],
        ['The restored page enters retrieval ', ' under the active-source checks'],
        ['For this import run, the worker records ', ' as the page observation'],
        ['The successful page batch commits ', ' in one database transaction']
      ],
      hard: [
        ['Before a stale worker can commit, ', ' in the jobs and page transaction'],
        ['For a malformed returned page, ', ' before any successful restoration commits'],
        ['After an indexing database error rolls back, ', ' for the next claimed worker'],
        ['For the viewer without a cloud-site grant, ', ' at the retrieval gate'],
        ['With the same source version and digest, the worker should ', ' during indexing']
      ]
    },
    'complete-a-successful-full-scan': {
      medium: [
        ['The worker skips missing-page deletion because ', ' while evaluating incomplete outcomes'],
        ['While import_runs is still active, ', ' under the search visibility rules'],
        ['The final transaction commits ', ' before closing import_runs and jobs'],
        ['If any page outcome failed, ', ' during full-scan finalization'],
        ['The sync_schedules.next_run_at field matters because ', ' after a clean scan']
      ],
      hard: [
        ['A stale finalization is blocked by ', ' on the current jobs claim'],
        ['If finalization rolls back, ', ' in durable source and run state'],
        ['The worker may purge evaluation_captures because ', ' after removing a source'],
        ['When another import cursor exists, the worker should ', ' instead of finalizing'],
        ['Import_runs and jobs both change because ', ' at completion']
      ]
    },
    'run-lexical-search': {
      medium: [
        ['A chunk can benefit from both retrieval branches because ', ' during rank fusion'],
        ['For a later citation, the candidate SQL carries ', ' with each document_chunks hit'],
        ['Before fusion, the lexical SQL branch selects ', ' from document_chunks'],
        ['A joined source connection does not authorize the viewer because ', ' during retrieval'],
        ['After retrieval, the fusion score ', ' in memory, outside document_chunks', 'stripIt']
      ],
      hard: [
        ['After the viewer receives HTTP 403 for a ranked page, ', ''],
        ['For a superseded document_versions row, ', ' before lexical ranking can expose text'],
        ['The removed_pages anti-join matters because ', ' in candidate SQL'],
        ['When a viewer grant refresh succeeds, ', ' alongside the read-only lexical query'],
        ['When Atlassian cannot verify page access, the server should ', ' for that candidate']
      ]
    },
    'run-semantic-vector-search': {
      medium: [
        ['The SQL filters document_chunks.embedding_model ', ' when comparing query and stored vectors'],
        ['After semantic search, the query vector lives ', ' rather than becoming an index row'],
        ['After lexical and vector branches run, ', ' before source authorization'],
        ['A nearby document_chunks vector can still be omitted because ', ' during evidence filtering'],
        ['The active_chunks_vector index supports ', ' for current chunk embeddings']
      ],
      hard: [
        ['When version eight is active and seven is closer, retrieval may return ', ' after source gates'],
        ['Without a viewer-owned site grant, ', ' before candidate text is exposed'],
        ['The shipped query embedding should be described cautiously because ', ' in this application'],
        ['If Atlassian reports a noncurrent page, retrieval should ', ' despite a local active row'],
        ['During vector search, only ', ' may update connection rows']
      ]
    },
    'suppress-a-removed-page': {
      medium: [
        ['The removed_pages marker affects retrieval ', ' for each SQL candidate'],
        ['During cleanup, removed_pages may coexist with ', ' but still suppresses retrieval'],
        ['For search exclusion, removed_pages.removed_at determines ', ' about candidate eligibility'],
        ['To lift retrieval exclusion, ', ' in removed_pages'],
        ['Removed_pages and active flags relate this way: ', ' for a candidate']
      ],
      hard: [
        ['When an old chunk is still active but tombstoned, retrieval returns ', ' to the viewer'],
        ['With the same page ID on two connections, removed_pages excludes ', ' by full source identity'],
        ['A partial import cannot tombstone missing pages because ', ' about source absence'],
        ['Even with live Atlassian access, ', ' when removed_pages still matches'],
        ['When search checks removed_pages, ', ' during candidate filtering']
      ]
    },
    'check-viewer-source-access': {
      medium: [
        ['For a member viewing an owner-imported page, the member needs ', ' for that cloud site'],
        ['If the viewer token expires, ', ' before the live page check'],
        ['Within one request, the server avoids duplicate live checks by ', ' for each page', 'gerundIt'],
        ['To authorize the candidate, Atlassian must return ', ' to the viewer grant'],
        ['For the viewer connection, its cloud ID ', ' before this source can be shown', 'stripIt']
      ],
      hard: [
        ['If Atlassian errors after local checks, the application should ', ' for this page'],
        ['With document_versions inactive, ', ' even if the viewer has live access'],
        ['During viewer authorization, the optional database write is ', ' rather than a chunk rewrite'],
        ['After ranking but before the prompt, permission loss is caught by ', ' for this viewer'],
        ['The import worker grant cannot authorize this viewer because ', ' for source disclosure']
      ]
    },
    'answer-a-first-chat-question': {
      medium: [
        ['Creating conversations does not prove an answer was saved because ', ' before the turn insert'],
        ['Hybrid retrieval contributes ', ' before the chat server selects prompt evidence'],
        ['The chat server validates citation labels ', ' before saving conversation_turns'],
        ['The first conversation_turns insert retains ', ' for later history'],
        ['A database search hit is insufficient for the prompt because ', ' at disclosure time']
      ],
      hard: [
        ['When the model cites unsupplied S9, conversation_turns should store ', ' for that request'],
        ['Before persisting an answer, the chat server protects cited text with ', ' after generation'],
        ['After an unexpected provider error, ', ' because thread and turn writes are separate'],
        ['The chat server bounds model evidence ', ' when building the answer prompt'],
        ['With no current viewer grant, ', ' despite valid citation syntax']
      ]
    },
    'answer-a-follow-up-question': {
      medium: [
        ['An older cited page can disappear from the next answer because ', ' before fresh retrieval'],
        ['If another member guesses the thread ID, ', ' before a turn insert'],
        ['The bounded history window matters because ', ' when building the follow-up prompt'],
        ['A summary of omitted older questions lives ', ' while this request runs'],
        ['The new conversation_turns citations describe ', ' for this follow-up']
      ],
      hard: [
        ['When the old page is inaccessible, the follow-up should use ', ' instead of old answer text'],
        ['If conversations belongs to another viewer, ', ' even within the same workspace'],
        ['When a newer source version supports the follow-up, the new turn should ', ' in its citations'],
        ['Reading recent conversation_turns is not enough to authorize citations because ', ' now'],
        ['With no current source evidence, the new conversation_turns status should reflect ', ' for this request']
      ]
    },
    'recheck-chat-history-citations': {
      medium: [
        ['When one of two citations fails access, history returns ', ' for that turn'],
        ['The local citation-state lookup requires ', ' before live access'],
        ['The server still calls Atlassian because ', ' after local checks'],
        ['When history redacts a turn, ', ' in conversation_turns'],
        ['After temporary access returns, ', ' on a later history request']
      ],
      hard: [
        ['With saved version seven but active version eight, ', ' for that citation'],
        ['If the live page API times out, history returns ', ' for the affected turn'],
        ['During history validation, ', ' for the viewer connection'],
        ['For a citation-free fallback turn, history will ', ' without source checks'],
        ['The saved answer may be withheld because ', ' despite conversation_turns retaining text']
      ]
    },
    'capture-an-answer-trace': {
      medium: [
        ['Capture rechecks selected versions ', ' before inserting evaluation_captures'],
        ['The shared source-row lock protects ', ' while the capture commits'],
        ['If evaluation_captures insertion fails, ', ' for the already saved chat result'],
        ['Evaluation_captures.expires_at controls ', ' for later export and cleanup'],
        ['The earlier answer path, rather than the capture lock, checked ', ' before source text was used']
      ],
      hard: [
        ['If a selected page disappears before capture, ', ' during the optional trace save'],
        ['A disconnect may purge workspace captures because ', ' in older trace payloads'],
        ['For a source-free fallback trace, ', ' in evaluation_captures'],
        ['The trace ID and conversation ID are both stored because ', ' for the observed request'],
        ['A concurrent source replacement is fenced by ', ' before capture commits']
      ]
    },
    'export-captures-for-evaluation': {
      medium: [
        ['The operator CLI requests limit plus one ', ' before writing the JSONL file'],
        ['If the destination already exists, ', ' before creating an export'],
        ['With no qualifying captures, export produces ', ' at the requested path'],
        ['Even with admin credentials, the tenant predicate ', ' in the SELECT', 'stripIt'],
        ['If JSONL writing fails partway, ', ' instead of keeping a partial artifact']
      ],
      hard: [
        ['If the export exceeds its limit, the operator should ', ' before retrying'],
        ['If a capture is absent later, ', ' about the earlier chat request'],
        ['For live permission rechecks during export, ', ' for captured source text'],
        ['At file creation, confidentiality comes from ', ' on the destination'],
        ['Retrying a time interval gives ', ' from the retained matching captures']
      ]
    },
    'purge-expired-captures': {
      medium: [
        ['For expiry cleanup through the jobs queue, ', ' rather than worker maintenance'],
        ['Before deletion, export omits expired captures because ', ' in its SELECT'],
        ['Repeating purge immediately ', ' because prior deletes already committed', 'stripIt'],
        ['Unlike expiry cleanup, source-disconnect cleanup ', ' for privacy', 'stripIt'],
        ['After maintenance deletion, the worker will ', ' in its loop']
      ],
      hard: [
        ['If the purge transaction fails, ', ' in the database and worker loop'],
        ['After that failure, the next automatic attempt is ', ' in the same process'],
        ['After a long outage, a manual purge helps because ', ' across tenants'],
        ['For live Atlassian checks during expiry cleanup, ', ' in evaluation_captures'],
        ['An unexpired capture may still disappear due to ', ' before its deadline']
      ]
    },
    'run-a-queue-probe': {
      medium: [
        ['The probe uses the normal jobs claim path ', ' under worker polling'],
        ['A stable jobs key supplies ', ' when checks repeat'],
        ['Claiming a probe updates these jobs fields: ', ' under the worker lease'],
        ['After the handler, the jobs status is ', ' for this probe'],
        ['After a probe succeeds, ', ' because no crawl ran']
      ],
      hard: [
        ['If jobs stays pending without a claim, ', ' about processing health'],
        ['Concurrent workers avoid duplicate probe claims through ', ' in the jobs query'],
        ['After a worker dies, ', ' for the same jobs row'],
        ['A completed probe does not prove ingestion health because ', ' in that handler'],
        ['Unlike an import result, ', ' after probe completion']
      ]
    }
  };

  const advancedOptionOverrides = {
    'restore-a-page-that-returns': {
      medium: {
        1: [
          'The worker encrypts the returned HTML in imported_pages and writes derived searchable text into the active index.',
          'The worker places plain returned HTML only in document_chunks and leaves imported_pages without encrypted source.',
          'The worker stores a browser token and import cursor as substitutes for the returned page body.',
          'The worker stores only the page title and ID, leaving source text unavailable for later indexing.'
        ]
      },
      hard: {
        1: [
          'The worker records a failed import_page_outcomes row and keeps the removed_pages tombstone for the malformed page.',
          'The worker clears removed_pages for the malformed page but leaves its document_chunks inactive afterward.',
          'The worker republishes an old document_versions row despite lacking a valid returning source row.',
          'The worker updates viewer access and defers indexing the malformed page to a later request.'
        ]
      }
    },
    'suppress-a-removed-page': {hard: {
      4: [
        'The application server only reads removed_pages during search; it does not mutate a tombstone row.',
        'The application server advances removed_pages.removed_at each time a matching candidate is ranked.',
        'The application server inserts a second removed_pages row for the viewer who asked the question.',
        'The application server deletes old removed_pages markers after ranking matching document_chunks.'
      ]
    }},
    'check-viewer-source-access': {hard: {
      1: [
        'Live permission cannot rescue an inactive document_versions row; the application server excludes its chunk.',
        'Live permission overrides an inactive document_versions row and makes its old chunk eligible.',
        'A completed import_runs row overrides inactive document_versions when the viewer has live access.',
        'An earlier conversation_turns citation overrides inactive document_versions when live access succeeds.'
      ],
      2: [
        'Token refresh may update encrypted fields on the viewer-owned connections row without rewriting candidates.',
        'Viewer authorization recomputes every candidate document_chunks vector and saves the new embeddings.',
        'Viewer authorization inserts a fresh imported_pages row for every candidate inspected during retrieval.',
        'Viewer authorization inserts a conversation_turns row for each page before building an answer.'
      ]
    }},
    'recheck-chat-history-citations': {
      medium: {3: [
        'The server redacts only the HTTP response; the saved conversation_turns row receives no update.',
        'The server overwrites conversation_turns.answer with the redaction text before returning history.',
        'The server permanently empties conversation_turns.citations for the affected historical answer.',
        'The server clears conversations.user_id when one saved citation becomes inaccessible.'
      ]},
      hard: {0: [
        'The server rejects the version-seven citation because the exact cited document_versions row is inactive.',
        'The server accepts version seven because an active row for the same page ID exists.',
        'The server accepts version seven when the newer document_versions title matches the old title.',
        'The server accepts version seven because its saved conversation_turns status is answered.'
      ]}
    },
    'capture-an-answer-trace': {hard: {2: [
      'The chat server can save evaluation_captures with fallback status and timings even without source quotes.',
      'The chat server requires an active document_versions row before saving any fallback trace.',
      'The chat server deletes fallback conversation_turns before attempting an evaluation capture.',
      'The chat server treats a source-free capture as a new grant for the viewer.'
    ]}},
    'export-captures-for-evaluation': {hard: {2: [
      'The operator CLI exports retained request-time payloads without rechecking present Atlassian page permission.',
      'The operator CLI reauthorizes every captured source through Atlassian before writing its JSONL row.',
      'The operator CLI rewrites stored citation metadata whenever a captured page is now stale.',
      'The operator CLI creates a new viewer grant instead of checking current page permission.'
    ]}},
    'purge-expired-captures': {
      medium: {0: [
        'The worker loop runs expiry cleanup as periodic maintenance, without inserting a jobs row.',
        'The worker inserts an import_runs row for each expiry cleanup before deleting traces.',
        'The worker inserts a separate probe jobs row for every expired evaluation_captures row.',
        'The worker performs expiry cleanup only when a viewer logs in to the application.'
      ]},
      hard: {3: [
        'The worker deletes evaluation_captures by expires_at and needs no live Atlassian page request.',
        'The worker asks Atlassian for permission before deciding each capture’s retention deadline.',
        'The worker reindexes every captured source before deleting its expired evaluation_captures row.',
        'The worker updates all source pages instead of deleting expired evaluation_captures rows.'
      ]}
    },
    'run-a-queue-probe': {medium: {4: [
      'The probe leaves imported_pages, document_versions, and document_chunks unchanged because it fetches no source.',
      'The probe publishes a new document_versions row after claiming its jobs work item.',
      'The probe clears a removed_pages tombstone as proof that the queue handler ran.',
      'The probe refreshes every document_chunks embedding after its jobs row becomes done.'
    ]}}
  };



  // The second set of five checks whether two adjacent decisions remain
  // consistent. Their answer combinations differ from the first five choices.
  const contexts = {
    'restore-a-page-that-returns': ['import worker', 'restoring a returning Confluence page', 'imported_pages'],
    'complete-a-successful-full-scan': ['import worker', 'finalizing a complete Confluence scan', 'import_runs'],
    'run-lexical-search': ['application server', 'ranking lexical evidence for a chat request', 'document_chunks'],
    'run-semantic-vector-search': ['application server', 'ranking semantic evidence for a chat request', 'document_chunks'],
    'suppress-a-removed-page': ['application server', 'filtering a removed source from search', 'removed_pages'],
    'check-viewer-source-access': ['application server', 'checking the current viewer’s Confluence permission', 'connections'],
    'answer-a-first-chat-question': ['chat application server', 'answering the first question in a viewer-owned thread', 'conversation_turns'],
    'answer-a-follow-up-question': ['chat application server', 'answering a follow-up in an existing thread', 'conversation_turns'],
    'recheck-chat-history-citations': ['chat application server', 'rechecking a saved answer’s citations', 'conversation_turns'],
    'capture-an-answer-trace': ['chat application server', 'capturing an opt-in answer trace', 'evaluation_captures'],
    'export-captures-for-evaluation': ['operator CLI', 'exporting tenant-scoped answer traces', 'evaluation_captures'],
    'purge-expired-captures': ['queue worker', 'purging answer traces past their retention deadline', 'evaluation_captures'],
    'run-a-queue-probe': ['queue worker', 'processing a lightweight queue health probe', 'jobs']
  };
  const trimPunctuation = phrase => phrase.replace(/[.!?]+$/, '');
  const lowerFirst = phrase => /^[A-Z]{2,}\b/.test(phrase) ? phrase : phrase.charAt(0).toLowerCase() + phrase.slice(1);
  const frameOption = (option, [prefix, suffix, mode]) => {
    let choice = trimPunctuation(option);
    if (mode === 'stripIt') choice = choice.replace(/^(It|They)\s+/i, '');
    if (mode === 'gerundIt') {
      const gerunds = {caches: 'caching', writes: 'writing', assumes: 'assuming', reuses: 'reusing'};
      choice = choice.replace(/^It (caches|writes|assumes|reuses)\b/i, (_, verb) => gerunds[verb.toLowerCase()]);
    }
    const statement = `${prefix}${lowerFirst(choice)}`;
    return `${statement}${statement.trim().split(/\s+/).length < 10 ? suffix : ''}.`;
  };
  const pairedRows = (rows, context, difficulty, preparedOptions) => rows.map((first, index) => {
    const second = rows[(index + 1) % rows.length];
    const [actor, operation, table] = context;
    const focus = {
      basic: 'observable state and immediate operations',
      medium: 'read and write boundaries across stages',
      hard: 'failure handling, ordering, and authorization boundaries'
    }[difficulty];
    const frames = [
      'A diagnostic trace follows one request across two decisions.',
      'An implementation review checks the order of two adjacent stages.',
      'An operator compares the visible result with the stored state.',
      'A failure analysis asks which two observations can coexist.',
      'A data-flow review connects one checkpoint to the next.'
    ];
    const firstChoices = preparedOptions[index];
    const secondChoices = preparedOptions[(index + 1) % rows.length];
    const combine = (left, right) => `${left} Also, ${lowerFirst(right)}`;
    const correct = combine(firstChoices[0], secondChoices[0]);
    const distractors = [
      combine(firstChoices[1], secondChoices[0]),
      combine(firstChoices[0], secondChoices[1]),
      combine(firstChoices[2], secondChoices[2])
    ];
    return [
      `${frames[index]} The ${actor} is ${operation} around ${table}, with attention to ${focus}. Which pair of statements can both hold in this flow?`,
      correct,
      distractors,
      `${first[3]} ${second[3]} Both statements must respect their own operation or authorization condition.`
    ];
  });

  // Build stored options with varied answer positions. The UI applies its own per-page shuffle.
  const hash = value => [...value].reduce((number, character) => ((number * 33) ^ character.charCodeAt(0)) >>> 0, 5381);
  const difficulties = ['basic', 'medium', 'hard'];
  const result = {};
  for (const [flowId, groups] of Object.entries(data)) {
    const context = contexts[flowId];
    result[flowId] = {};
    for (const difficulty of difficulties) {
      const preparedOptions = difficulty === 'basic' ? basicOptions[flowId]
        : groups[difficulty].map((row, index) => advancedOptionOverrides[flowId]?.[difficulty]?.[index]
          || [row[1], ...row[2]].map(option => frameOption(option, advancedFrames[flowId][difficulty][index])));
      const rows = [
        ...groups[difficulty].map(([prompt, correct, distractors, explanation], index) => [
          prompt,
          preparedOptions[index][0],
          preparedOptions[index].slice(1),
          explanation
        ]),
        ...pairedRows(groups[difficulty], context, difficulty, preparedOptions)
      ];
      let seed = hash(`${flowId}:${difficulty}:positions`);
      const positions = [0, 1, 2, 3, seed % 4, 0, 1, 2, 3, (seed >>> 2) % 4];
      for (let index = positions.length - 1; index > 0; index--) {
        seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
        const choice = (seed >>> 0) % (index + 1);
        [positions[index], positions[choice]] = [positions[choice], positions[index]];
      }
      result[flowId][difficulty] = rows.map((row, index) => {
        const [prompt, correct, distractors, explanation] = row;
        const target = positions[index];
        const options = distractors.slice();
        options.splice(target, 0, correct);
        return {prompt, options, answer: target, explanation};
      });
    }
  }
  window.schemaFlowQuizzes = Object.assign(window.schemaFlowQuizzes || {}, result);
})();
