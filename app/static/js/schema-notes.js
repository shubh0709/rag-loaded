// Runtime behavior documented from the application, worker, and migrations.
window.schemaNotes = {
  schema_migrations: {summary: 'Bootstrap ledger recording which SQL migration version the database has reached.', fields: {
    version: ['Applied migration number and primary key.', 'Migration bootstrap writes a row after each SQL migration succeeds.', 'Startup readiness reads the highest version and compares it with the application schema version.']
  }},
  jobs: {summary: 'Durable queue for import work. The worker claims jobs with a lease and retries them.', fields: {
    id: ['Job identity; import jobs use the import run ID.', 'Application server creates the job when an import starts.', 'Worker claims, finishes, and correlates it with the run.'],
    tenant_id: ['Workspace boundary for row level security.', 'Application server writes it when queuing.', 'Worker sets tenant context and queries this workspace’s jobs.'],
    kind: ['Worker task type, currently the import task.', 'Application server sets it at enqueue time.', 'Worker dispatches probe or Confluence import work by kind.'],
    job_key: ['Idempotency key within a workspace.', 'Application server sets it when queuing.', 'Queue insertion uses the unique key to avoid duplicates.'],
    status: ['Pending, running, done, or failed queue state.', 'Worker changes it on claim, retry, or completion; server can cancel via import flows.', 'Worker uses it to find claimable work; server reads completion.'],
    attempts: ['Number of claims, also a fencing token for stale workers.', 'Worker increments it on claim.', 'Worker checks it before writes so an expired claimant cannot finish a newer attempt.'],
    available_at: ['Earliest time a pending job may run.', 'Application server sets the initial time; worker moves it forward for retry or rate limiting.', 'Worker scans due jobs using the claim index.'],
    lease_until: ['Deadline of the current worker claim.', 'Worker sets it on claim and clears it when finished or requeued.', 'Worker can reclaim work after a lease expires.'],
    created_at: ['Queue insertion time and tie breaker.', 'Database sets it when the server inserts the job.', 'Worker orders claim candidates by creation time.'],
    updated_at: ['Latest job state change.', 'Worker updates it when claiming or completing.', 'Operations and debugging inspect job progress.']
  }},
  users: {summary: 'Local account identities used by sessions, memberships, connection ownership, and chat ownership.', fields: {
    id: ['Stable user identity.', 'Application server creates it at registration or development bootstrap.', 'Identity, connections, chat, and evaluation joins use it.'],
    email: ['Login name and displayed account identifier.', 'Application server sets it when creating the account.', 'Authentication and owner display read it.'],
    password_hash: ['Stored password verifier.', 'Application server hashes and writes it during account creation.', 'Authentication checks it at login; the raw password is never stored.'],
    created_at: ['Account creation time.', 'Database sets it at insertion.', 'Administrators can inspect account age.']
  }},
  workspaces: {summary: 'Tenant roots. Tenant scoped rows refer to a workspace and use row level security.', fields: {
    id: ['Stable tenant identity.', 'Application server creates it with an account.', 'Sessions, memberships, tenant policies, and all workspace data refer to it.'],
    name: ['Human readable workspace label.', 'Application server sets it at creation.', 'Identity display and import worker context read it.'],
    created_at: ['Workspace creation time.', 'Database sets it at insertion.', 'Administrators can inspect workspace age.']
  }},
  memberships: {summary: 'Connects users to workspaces and gives each a role.', fields: {
    workspace_id: ['Workspace half of the membership key.', 'Application server writes it when granting membership.', 'Session identity joins it to verify workspace access.'],
    user_id: ['User half of the membership key.', 'Application server writes it when granting membership.', 'Session identity joins it to verify user access.'],
    role: ['Owner or member authorization level.', 'Application server sets it when granting membership.', 'Server checks it before owner only connection and import actions.']
  }},
  sessions: {summary: 'Server issued login sessions scoped to one user and workspace.', fields: {
    token_hash: ['Hash of the browser session token; the raw token stays in the cookie.', 'Application server inserts it at login or development bootstrap.', 'Identity lookup hashes the cookie and matches this key.'],
    user_id: ['Authenticated account.', 'Application server records it when issuing the session.', 'Identity lookup joins the user.'],
    workspace_id: ['Workspace selected for the session.', 'Application server records it when issuing the session.', 'Identity lookup joins workspace and membership.'],
    expires_at: ['Session validity deadline.', 'Application server sets it when issuing the session.', 'Identity lookup rejects expired sessions.']
  }},
  notes: {summary: 'Simple tenant scoped notes used by the local demonstration API.', fields: {
    id: ['Database generated note identity.', 'Database assigns it on server insertion.', 'Note detail and delete routes address this ID.'],
    tenant_id: ['Owning workspace and row level security boundary.', 'Application server supplies it at creation.', 'Tenant policy restricts list, detail, and delete.'],
    title: ['Note heading.', 'Application server writes it from the create request.', 'Note list and detail responses display it.'],
    body: ['Note text.', 'Application server writes it from the create request.', 'Note list and detail responses display it.'],
    created_at: ['Creation time.', 'Database sets it on insert.', 'Note list orders by it.']
  }},
  oauth_attempts: {summary: 'Short lived OAuth handshake and site selection state before a permanent Atlassian connection exists.', fields: {
    state_hash: ['Hashed OAuth state token and primary lookup key.', 'Application server creates it on OAuth start.', 'Callback verifies it before accepting the authorization result.'],
    selection_hash: ['Hashed token for the site selection step.', 'Application server sets it after OAuth callback.', 'Site selection lookup and completion use it once.'],
    tenant_id: ['Workspace requesting the connection.', 'Application server sets it on OAuth start.', 'Tenant policy limits the handshake.'],
    user_id: ['User authorizing Atlassian access.', 'Application server sets it on OAuth start.', 'Callback and site selection confirm ownership.'],
    product: ['Confluence or Jira authorization target.', 'Application server sets it on OAuth start.', 'Callback and connection creation choose the correct product.'],
    consumed_at: ['Time the state was consumed.', 'Application server sets it during callback.', 'Callback rejects replayed state.'],
    expires_at: ['Handshake expiration deadline.', 'Application server sets it on start.', 'Callback rejects expired state; cleanup deletes stale attempts.'],
    access_cipher: ['Encrypted temporary access token.', 'Application server stores it after token exchange.', 'Site selection uses it to create the connection.'],
    refresh_cipher: ['Encrypted temporary refresh token.', 'Application server stores it after token exchange.', 'Site selection transfers it to the connection.'],
    access_expires_at: ['Temporary access token expiry.', 'Application server writes it after token exchange.', 'Connection creation carries the expiry forward.'],
    resources: ['Available Atlassian sites returned by OAuth.', 'Application server stores it after callback.', 'Site selection displays and validates the chosen site.']
  }},
  connections: {summary: 'Encrypted Atlassian grants and selected sites owned by a user.', fields: {
    id: ['Stable connection identity.', 'Application server creates it after site selection.', 'Imports, pages, schedules, and retrieval join through it.'],
    tenant_id: ['Owning workspace and security boundary.', 'Application server writes it when creating the connection.', 'Tenant policy and workspace queries filter by it.'],
    user_id: ['Grant owner whose Atlassian permissions apply.', 'Application server writes it after site selection.', 'Connection list, import authorization, and retrieval permission checks read it.'],
    product: ['Confluence or Jira site type.', 'Application server writes it at connection creation.', 'Connection UI and token refresh choose the product.'],
    cloud_id: ['Atlassian cloud site identifier.', 'Application server writes it after site selection.', 'API calls and permission checks target the site.'],
    site_name: ['Human readable Atlassian site name.', 'Application server writes it after site selection.', 'Connection list displays it.'],
    site_url: ['Base URL of the selected site.', 'Application server writes it after site selection.', 'Connection display and source links use it.'],
    access_cipher: ['Encrypted current access token.', 'Application server writes it at creation and refresh.', 'Import worker and retrieval decrypt it for Atlassian calls.'],
    refresh_cipher: ['Encrypted refresh token.', 'Application server writes it at creation and rotation.', 'Refresh flow decrypts it when access expires.'],
    access_expires_at: ['Current access token expiry.', 'Application server writes it at creation and refresh.', 'Import and retrieval check whether refresh is needed.'],
    grant_status: ['Active or invalid grant state.', 'Refresh flow marks invalid after unrecoverable auth failure.', 'Imports and retrieval suppress invalid grants.'],
    created_at: ['Connection creation time.', 'Database sets it at insertion.', 'Connection display and administration inspect it.']
  }},
  import_runs: {summary: 'One crawl attempt over selected Confluence spaces, with resumable cursor and progress.', fields: {
    id: ['Run identity; also the paired job identity.', 'Application server creates it for manual or scheduled imports.', 'Worker and UI use it for progress and cancellation.'],
    tenant_id: ['Owning workspace.', 'Application server writes it when starting a run.', 'Tenant policy and worker context use it.'],
    connection_id: ['Connection whose grant performs the crawl.', 'Application server writes it when starting a run.', 'Worker loads its token; UI groups runs by connection.'],
    space_ids: ['Selected Confluence spaces for this crawl.', 'Application server writes selected IDs; scheduler copies saved IDs.', 'Worker iterates these spaces.'],
    space_index: ['Position in the selected space list.', 'Worker updates it after progressing.', 'Worker resumes at the right space after retry.'],
    cursor: ['Pagination cursor inside the current space.', 'Worker saves it after a page batch.', 'Worker resumes the crawl without restarting.'],
    status: ['Pending, running, rate limited, completed, partial, failed, or cancelled.', 'Server starts or cancels; worker changes it during crawl and completion.', 'UI shows progress; scheduler avoids overlapping active runs.'],
    pages_imported: ['Successful page count.', 'Worker updates it after page processing.', 'UI and operations report progress.'],
    pages_failed: ['Failed page count.', 'Worker updates it after page processing.', 'UI and operations distinguish partial completion.'],
    retry_count: ['Consecutive processing retry count.', 'Worker increases it on recoverable failure.', 'Worker decides whether to retry or fail.'],
    last_error: ['Latest failure detail.', 'Worker writes it on error and clears it on restart.', 'UI and operations diagnose a run.'],
    created_at: ['Run start time.', 'Database sets it on insertion.', 'UI orders recent runs by it.'],
    updated_at: ['Latest run state or progress change.', 'Server and worker update it.', 'UI and operations inspect freshness.']
  }},
  imported_pages: {summary: 'Latest imported source page per connection. Encrypted body is the source for indexing.', fields: {
    tenant_id: ['Owning workspace.', 'Worker writes it with the imported page.', 'Tenant policy and indexing use it.'],
    connection_id: ['Connection that fetched the page.', 'Worker writes it during import.', 'Indexing and source permission checks join through it.'],
    page_id: ['Atlassian page identifier.', 'Worker writes it from the source API.', 'Upsert, versions, removal reconciliation, and citations use it.'],
    space_id: ['Source Confluence space identifier.', 'Worker writes it from the source API.', 'Reconciliation determines which selected space contains the page.'],
    version: ['Source page version number.', 'Worker updates it when a newer source version arrives.', 'Indexing and source permission checks identify the version.'],
    title: ['Latest source page title.', 'Worker updates it on import.', 'Indexing and retrieval display it.'],
    body_cipher: ['Encrypted source page body.', 'Worker writes it on import.', 'The import stores it for encrypted source retention; indexing currently uses the plaintext fetched in the same run, so normal retrieval does not read this column.'],
    updated_at: ['Local import update time.', 'Worker updates it on upsert.', 'Operations inspect ingestion freshness.'],
    source_modified_at: ['Source system modification time.', 'Worker writes it when supplied by Confluence.', 'Retrieval includes it as source freshness metadata; the current import path does not compare it to decide whether to skip a page.']
  }},
  import_page_outcomes: {summary: 'Per page success or failure ledger for one import run and deletion reconciliation.', fields: {
    run_id: ['Import run that attempted this page.', 'Worker writes it while processing.', 'Worker counts outcomes and reconciles only pages observed in this run.'],
    tenant_id: ['Owning workspace.', 'Worker writes it with the outcome.', 'Tenant policy limits access.'],
    page_id: ['Source page attempted.', 'Worker writes it for each page.', 'Worker matches it against imported pages during reconciliation.'],
    status: ['Imported or failed result.', 'Worker records the result after processing.', 'Worker counts successes and failures and avoids deleting uncertain pages.'],
    error: ['Failure explanation when processing failed.', 'Worker writes it on failure.', 'Operations and troubleshooting inspect the cause.']
  }},
  document_versions: {summary: 'Immutable source versions after normalization; one active version per page feeds retrieval.', fields: {
    id: ['Internal indexed version identity.', 'Indexing worker creates it.', 'Chunks reference it; retrieval joins the active version.'],
    tenant_id: ['Owning workspace.', 'Indexing worker writes it.', 'Tenant policy and retrieval filter it.'],
    connection_id: ['Source grant and site.', 'Indexing worker copies it from the imported page.', 'Retrieval and live permission checks join the connection.'],
    page_id: ['Source page represented by this version.', 'Indexing worker writes it.', 'Active version selection and citation source mapping use it.'],
    version: ['Source page version number.', 'Indexing worker writes it.', 'Unique source version lookup and live permission checks use it.'],
    title: ['Title for this indexed version.', 'Indexing worker writes or refreshes it.', 'Retrieval displays it in citations.'],
    source_hash: ['Digest of normalized source content.', 'Indexing worker writes it after normalization.', 'Indexing skips unchanged content or rebuilds changed chunks.'],
    normalized_text: ['Plain normalized document text.', 'Indexing worker writes it.', 'The current request path does not read it; it retains normalized text for inspection and future reindexing.'],
    active: ['Whether this version is the searchable current version.', 'Indexing worker flips it when a version is published; grant invalidation clears it.', 'Retrieval only accepts active versions.'],
    created_at: ['Indexed version creation time.', 'Database sets it on insertion.', 'Operations inspect indexing history.']
  }},
  document_chunks: {summary: 'Search units containing content, full text index terms, and vector embeddings.', fields: {
    id: ['Stable chunk identity.', 'Indexing worker creates it.', 'Retrieval, citations, and evaluation traces identify a chunk.'],
    tenant_id: ['Owning workspace.', 'Indexing worker writes it.', 'Tenant policy and search filters enforce isolation.'],
    document_version_id: ['Parent indexed document version.', 'Indexing worker writes it.', 'Retrieval joins title, page, and connection.'],
    ordinal: ['Chunk order within the version.', 'Indexing worker assigns it while splitting text.', 'Reconstruction, citation ordering, and uniqueness use it.'],
    heading_path: ['Document headings above this chunk.', 'Indexing worker records it while chunking.', 'Retrieval presents source context.'],
    source_start: ['Start offset in normalized source text.', 'Indexing worker records it while chunking.', 'Citations and debugging locate the excerpt.'],
    source_end: ['End offset in normalized source text.', 'Indexing worker records it while chunking.', 'Citations and debugging locate the excerpt.'],
    token_count: ['Estimated chunk size for model budgets.', 'Indexing worker calculates it.', 'The current retrieval query does not read this column; it records indexing output for inspection and future budgeting.'],
    chunker_version: ['Chunk algorithm version.', 'Indexing worker writes it.', 'The current retrieval query does not read this column; it identifies stored chunk provenance for inspection and reindexing.'],
    embedding_model: ['Embedding model identifier.', 'Indexing worker writes it.', 'Search and debugging identify vector compatibility.'],
    content: ['Plain searchable chunk text.', 'Indexing worker writes it.', 'Full text search, answer context, and citations read it.'],
    embedding: ['384 dimensional semantic vector.', 'Indexing worker computes it.', 'Vector similarity search reads it through the HNSW index.'],
    search_vector: ['Database generated English full text terms.', 'Postgres recomputes it when content changes.', 'Lexical search reads it through the GIN index.'],
    active: ['Whether the chunk belongs to the searchable current version.', 'Indexing worker publishes or deactivates it; grant invalidation clears it.', 'Search indexes and retrieval select active chunks only.']
  }},
  removed_pages: {summary: 'Tombstones for pages removed from a completed source scan; suppresses stale search results.', fields: {
    tenant_id: ['Owning workspace.', 'Worker writes it during reconciliation.', 'Tenant policy and retrieval filter by it.'],
    connection_id: ['Source connection of the removed page.', 'Worker writes it during reconciliation.', 'Retrieval matches it to candidate results.'],
    page_id: ['Removed source page identifier.', 'Worker writes it when a full scan no longer sees the page; deletes it if page returns.', 'Retrieval excludes tombstoned pages.'],
    removed_at: ['Time the page was tombstoned.', 'Database sets it on insertion.', 'Operations inspect removal history.']
  }},
  sync_schedules: {summary: 'Next automatic import time and selected spaces per connection.', fields: {
    tenant_id: ['Owning workspace.', 'Worker writes it after a completed import.', 'Tenant policy limits schedule visibility.'],
    connection_id: ['Connection to sync; one schedule per connection.', 'Worker writes or updates it after a run.', 'Scheduler joins the grant and queues the next import.'],
    space_ids: ['Spaces to revisit automatically.', 'Worker saves the run selection.', 'Scheduler copies them into the next run.'],
    next_run_at: ['Next eligible automatic import time.', 'Worker sets it after a run; scheduler advances it when queuing.', 'Scheduler scans due rows using its index.']
  }},
  conversations: {summary: 'Viewer owned chat threads within a workspace.', fields: {
    id: ['Conversation identity.', 'Application server creates it on first turn.', 'Turn storage, history list, and evaluation captures reference it.'],
    tenant_id: ['Owning workspace.', 'Application server writes it at creation.', 'Tenant policy and chat queries filter by it.'],
    user_id: ['Viewer who owns the thread.', 'Application server writes it at creation.', 'Chat endpoints verify ownership before reading or adding turns.'],
    created_at: ['Thread creation time.', 'Database sets it on insertion.', 'Conversation list orders by it.']
  }},
  conversation_turns: {summary: 'Persisted question, generated answer, status, and citations for a conversation.', fields: {
    id: ['Turn identity.', 'Application server creates it after answering.', 'History and traces identify the turn.'],
    tenant_id: ['Owning workspace.', 'Application server writes it with the turn.', 'Tenant policy and history queries filter by it.'],
    conversation_id: ['Parent chat thread.', 'Application server writes it after owner verification.', 'History groups turns and recent context lookup uses it.'],
    question: ['Viewer question.', 'Application server writes it from the request.', 'Recent history supplies bounded model context and UI display.'],
    answer: ['Generated response.', 'Application server writes it after retrieval and generation.', 'Chat history displays it.'],
    status: ['Outcome of answer generation.', 'Application server writes it with the response.', 'UI and evaluation distinguish grounded answers from fallback states.'],
    citations: ['Structured source references in the answer.', 'Application server writes it after generation.', 'Chat history displays sources and evaluation inspects grounding.'],
    created_at: ['Turn completion time.', 'Database sets it on insertion.', 'History orders turns by it.']
  }},
  evaluation_captures: {summary: 'Time limited evidence of production chat behavior for offline evaluation.', fields: {
    id: ['Capture identity.', 'Application server creates it when recording an answer trace.', 'Evaluation export identifies records.'],
    tenant_id: ['Owning workspace.', 'Application server writes it with the capture.', 'Tenant policy and export scope records.'],
    viewer_id: ['Viewer whose request produced the trace.', 'Application server writes it after chat authorization.', 'Export and audit tie evidence to the requester.'],
    conversation_id: ['Chat thread associated with the trace.', 'Application server writes it after answering.', 'Capture integrity and investigation join the thread.'],
    trace_id: ['External or local trace correlation key.', 'Application server writes it on capture.', 'Evaluation joins a capture to the answer trace.'],
    contract_version: ['Version of the structured capture payload.', 'Application server writes the supported version.', 'Evaluation parser validates payload compatibility.'],
    payload: ['Structured retrieval, answer, and source evidence.', 'Application server builds and writes it after an answer.', 'Evaluation export and offline metrics read it.'],
    created_at: ['Capture creation time.', 'Database sets it on insertion.', 'Export orders and filters captures by time.'],
    expires_at: ['Retention deadline.', 'Application server sets it at capture time.', 'Cleanup deletes expired records.']
  }}
};
