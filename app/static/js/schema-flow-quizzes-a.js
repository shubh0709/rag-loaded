// Practice questions for identity, authorization, and import orchestration.
(() => {
  const quiz = {};
  const rows = text => text.trim().split('\n').map(line => line.split('|').map(part => part.trim()));
  const add = (id, basic, medium, hard) => {
    const offset = [...id].reduce((sum, char) => sum + char.charCodeAt(0), 0) % 4;
    quiz[id] = {};
    for (const [level, source] of Object.entries({basic, medium, hard})) {
      const positions = [2, 0, 3, 1, 2].map(position => (position + offset + (level === 'medium' ? 1 : level === 'hard' ? 2 : 0)) % 4);
      quiz[id][level] = rows(source).map((parts, index) => {
        if (parts.length !== 6) throw new Error(`Invalid quiz row: ${id} ${level} ${index}`);
        const [prompt, correct, d1, d2, d3, explanation] = parts;
        const answer = positions[index];
        const options = [d1, d2, d3];
        options.splice(answer, 0, correct);
        return {prompt, options, answer, explanation};
      });
    }
  };

  add('create-a-local-account', `
  A person registers a new account. Which process owns the database transaction?|The application server|The browser client|A database trigger|The session cookie helper|Registration is handled by the server, which inserts the identity, workspace, membership, and session.
  Later notes need a tenant ID after registration. Which newly created row supplies it?|A workspaces row|A memberships row|A sessions row|A users row|The workspace ID becomes the tenant key used by membership and tenant-scoped data.
  A developer inspects users after registration. Which credential form should appear there?|A salted scrypt hash|The browser's raw password|A reversible password cipher|A session cookie digest|The server hashes the password before storing it; the plaintext is transient request data.
  The creator immediately queues a privileged import. Which new membership role allows that?|Owner of the new workspace|Member of the new workspace|Owner of every workspace|Member of every workspace|The first membership pairs the user with the new workspace and grants its owner role.
  The browser receives a random session cookie. Which representation is persisted?|A SHA-256 token digest|The cookie's raw token|An encrypted cookie token|The account password hash|The raw random token goes to the browser cookie; sessions stores only its digest.
  `, `
  Why are user and workspace UUIDs generated separately?|They identify different durable rows|They encode different Confluence scopes|They split one cookie into two tokens|They select different worker leases|The user is an identity; the workspace is its tenant, linked later by membership.
  After inserting the workspace, what makes the creator its owner?|An owner membership row|A role on the session row|A flag on the users row|A grant on the connection row|The membership row links the two UUIDs and carries the owner role.
  What does a later authenticated request use to recover the account?|The stored session digest and joins|The original registration password|The workspace name alone|The Confluence refresh token|Authentication hashes the cookie and joins session, user, workspace, and membership rows.
  Where is the seven-day session expiry recorded?|In sessions.expires_at|In users.created_at|In workspaces.created_at|In memberships.role|The session expiry controls cookie-backed identity lookup, separate from the account rows.
  Which event happens before a registration response is returned?|The four-row transaction succeeds|The worker claims an import job|Confluence confirms page access|The first question is answered|The server responds after the identity, workspace, owner membership, and session writes succeed.
  `, `
  If the email collides with an existing account, what remains from this attempt?|No new linked rows commit|A workspace without a user|A session without membership|An owner membership without workspace|The inserts share one transaction; the uniqueness failure rolls back the attempted registration.
  Why can a later role check trust the workspace in the session?|Membership is joined during authentication|The browser supplies an owner flag|A worker signs the workspace name|The email domain implies ownership|Session lookup also requires the user's membership in that selected workspace.
  What is the security effect of storing only the cookie digest?|A database read alone lacks the raw cookie|The cookie never reaches the browser|The user need not authenticate later|The password can be recovered from it|The random bearer token is sent to the browser; its database representation is one-way.
  If password validation fails, when do registration rows appear?|They never reach the insert path|After a workspace is inserted|After a session is inserted|After a worker retries the request|Request validation rejects malformed credentials before the transactional registration writes.
  Which action is outside this registration transaction?|Fetching Confluence source pages|Creating the owner membership|Inserting the local user|Inserting a browser session|Registration establishes local identity; page fetching belongs to later worker import flows.
  `);

  add('authenticate-a-request', `
  A request presents a cookie but no user ID. What is hashed for the identity lookup?|The presented session cookie|The user ID from the cookie|The workspace ID from the cookie|The email address from the cookie|The cookie digest is compared with sessions.token_hash during identity resolution.
  A cookie identifies a user who belongs to two workspaces. Which row decides the current workspace?|The sessions row|The memberships row|The users row|The workspaces row|The session row links a user to the workspace selected when the cookie was issued.
  The selected workspace is known, but an endpoint needs the user's role. Which row supplies it?|The memberships row|The users row|The sessions row|The workspaces row|The membership join returns owner or member for the selected workspace.
  What is the persistent effect of ordinary authentication?|No table row is updated|The session expiry extends|The role is copied to sessions|The workspace name is refreshed|Identity lookup reads rows and builds an in-memory identity without renewing the session.
  A stored cookie digest matches, but the session is old. Which condition still decides usability?|Its expiry is still in the future|Its creation time was recent|Its workspace was created recently|Its role was assigned recently|The lookup requires sessions.expires_at to be later than database now().
  `, `
  Why does identity resolution join memberships?|To confirm current workspace access|To create a new owner role|To refresh the session cookie|To load a Confluence page|A surviving session is insufficient if membership in its selected workspace was removed.
  What does tenant_context change for an endpoint query?|A transaction-local tenant setting|The workspaces primary key|The user's email domain|The session cookie digest|It sets app.tenant_id for row-level policies without changing a durable table column.
  What happens if the cookie digest matches but membership is gone?|Identity resolution rejects the session|The request becomes a guest import|The role falls back to owner|The browser chooses another workspace|The join returns no valid identity when the selected workspace membership is missing.
  Which data is returned in the in-memory Identity object?|User, workspace, role, and labels|Only the raw cookie token|Only the workspace name|Only the password hash|The joined rows supply IDs, role, email, and workspace name for later endpoint checks.
  When does authentication grant permission to start an import?|Only after the endpoint checks owner role|Whenever the cookie has not expired|Whenever a workspace exists|Whenever the user has an email|Authentication identifies the viewer; privileged actions still enforce their own role requirements.
  `, `
  A client submits another workspace ID with a valid cookie. What controls access?|The cookie's workspace and membership|The submitted workspace ID alone|The latest workspace created|The first matching email domain|A browser-supplied tenant ID is not proof of authority; the server uses joined identity rows.
  What if the cookie hash is unknown although a user row exists?|The request is unauthorized|A replacement session is inserted|The user is assigned member role|The workspace is deleted|The session lookup requires a matching unexpired digest, not merely an existing account.
  Why can a removed user invalidate an otherwise unexpired session?|The identity query joins users|The cookie stores the whole user row|The worker revokes every cookie|The workspace name is missing|The join requires the linked user row to exist at request time.
  What does a successful read do to sessions.expires_at?|It leaves the timestamp unchanged|It advances it by seven days|It changes it to the current time|It copies the workspace expiry|Ordinary authentication does not implement sliding expiry or a last-seen update.
  Which path is separate from normal cookie authentication?|Development-only guest provisioning|A membership join for the cookie|Checking the session expiry|Hashing the presented bearer token|The development browser can create a guest workspace after a 401, but that is distinct from ordinary identity lookup.
  `);

  add('create-a-tenant-note', `
  Alex posts a note with a forged workspace ID. Which source decides the inserted tenant?|The authenticated server identity|The browser's supplied workspace ID|The note's generated primary key|The last selected workspace name|The note's tenant_id comes from the verified session identity, not an arbitrary browser value.
  Alex saves a workspace note. Where does its title and body become durable?|A row in the notes table|A row in conversations|A row in conversation_turns|A row in document_versions|The application server inserts title and body into the tenant-scoped notes table.
  What does the note endpoint do to the session row?|Reads identity without updating it|Extends its expiry by a week|Changes its selected workspace|Adds the note ID to its row|Authentication precedes the note insert, but the note flow does not modify sessions.
  A note insert crosses a tenant boundary. Which column does the RLS policy compare?|notes.tenant_id|notes.created_at|notes.title|notes.id|The tenant ID is checked against the transaction-local workspace setting by row-level security.
  What is returned after a successful note insert?|The created note with generated metadata|Only a success flag without the row|The submitted note without its ID|The prior note list without the new row|INSERT RETURNING provides the note ID and timestamp along with submitted content.
  `, `
  Why does the server set app.tenant_id before the insert?|To activate the notes RLS check|To assign a worker claim|To refresh OAuth credentials|To reset the session expiry|The policy compares notes.tenant_id to that transaction-local tenant setting.
  If the browser submits a different tenant ID, what should prevail?|The authenticated workspace ID|The submitted tenant ID|The last accessed workspace name|The note's generated ID|The server derives tenant ownership from CurrentIdentity rather than trusting request-controlled fields.
  Which database values are generated rather than supplied in the payload?|Note ID and creation timestamp|Note title and body|Workspace ID and role|Session digest and expiry|The INSERT returns defaults for id and created_at; title and body are the request content.
  What happens when another workspace lists notes?|The tenant policy hides this note|The note changes tenant automatically|The browser receives its body only|The worker copies a summary instead|Tenant-scoped reads use the authenticated workspace context and row-level policy.
  What happens to a note if its insert transaction fails?|No partial note is committed|Its title remains without a body|Its body moves to the jobs table|Its tenant becomes a guest workspace|The context-managed transaction rolls back an unsuccessful note write.
  `, `
  Which check blocks a valid cookie whose membership was removed?|The session membership join|The note body's first word|The Confluence site selection|The worker's page checkpoint|The session join requires current membership before store.create_note is called.
  A developer bypasses tenant_context but supplies tenant_id. What enforces isolation?|The RLS tenant setting check|The generated note ID|The note title constraint|The session cookie's text|The policy's WITH CHECK compares the row tenant to app.tenant_id; a missing setting cannot authorize it.
  Why is creating a note not an import step?|It writes notes without queuing a worker|It always writes imported_pages first|It requires an active Confluence grant|It updates document embeddings|The note endpoint has a direct tenant-scoped insert and no job or Confluence work.
  If the note title violates validation, what should be committed?|No note row from that request|A row with an empty title|A worker retry record|A new owner membership|Invalid input or a database constraint prevents the insert from committing.
  Why is the session read shown before the notes write?|It identifies the authorized tenant|It calculates a semantic vector|It creates the note's body text|It purges older imported pages|The current workspace must be resolved before the server can set tenant context and insert.
  `);

  add('start-atlassian-authorization', `
  A signed-in member begins OAuth before becoming an owner. Who may initiate this route?|An authenticated user|Only a workspace owner|Only a site administrator|Only a connection owner|The start route allows an authenticated user; the import start route has a separate owner gate.
  The redirect carries raw OAuth state. Which representation may appear in the database?|Its SHA-256 digest|The raw random state|Its reversible ciphertext|The authorization code digest|The browser redirect carries raw state while oauth_attempts stores only state_hash.
  Alex returns from Atlassian 11 minutes after starting. Which deadline has passed?|Ten minutes|Thirty minutes|Seven days|One worker lease|oauth_attempts.expires_at is set ten minutes after state creation.
  The browser leaves before selecting a site. Where is the short-lived request recorded?|oauth_attempts|connections|sessions|memberships|Starting the handshake inserts a temporary attempt, not a selected permanent grant.
  The user clicks Connect Confluence. What should the browser receive now?|An Atlassian authorization redirect|A local site-selection token|A completed local connection|A list of accessible spaces|The server constructs an authorization URL with scopes, client details, and raw state.
  `, `
  Why does the attempt keep tenant_id and user_id?|To bind the callback to its initiator|To assign source page ownership|To calculate an embedding vector|To identify a worker lease|The later callback must match the pending state to the current user and workspace.
  Which value remains absent when OAuth has only started?|A connections row for the site|An oauth_attempts state hash|A ten-minute attempt expiry|A product on the attempt|No permanent site is selected until the callback and selection steps complete.
  Why request offline_access in the authorization URL?|To obtain renewable credentials|To let the worker bypass sessions|To skip current page access checks|To make the state valid indefinitely|A refresh token lets the app renew access rather than requiring a fresh user grant for each expiry.
  What does a later start remove for the same user?|Expired oauth_attempts rows|All active connections|Completed import runs|All browser sessions|The start function cleans up expired attempts before inserting a new one.
  What stops an unsupported product before redirect?|The start route's product check|A page-list cursor mismatch|A vector index lookup|A worker attempt fence|Only supported products have configured OAuth scopes and a valid start route.
  `, `
  Why is a guessed callback state ineffective?|Only a matching live digest is accepted|The state is derived from the email|The worker signs every callback|The browser supplies an owner role|The server hashes the returned state and looks for the matching unexpired attempt.
  If the user never returns from Atlassian, what remains?|A temporary attempt until expiry|An active connection with no site|A completed import run|A permanent session replacement|Starting OAuth stores only a short-lived attempt; the callback and selection never occur.
  What prevents a missing OAuth secret from yielding a usable attempt?|Configuration checks before the start|A later chunk validation pass|A scheduled import scan|A citation checker on the callback|The server validates OAuth configuration and application key suitability before starting authorization.
  What does the raw state in the redirect protect?|Association of callback with initiated flow|Encryption of every source page body|Ownership of the worker queue claim|Visibility of old chat citations|State ties the browser's later callback to the stored temporary attempt.
  Which later action is required before a connection exists?|Selecting an authorized site|Claiming a page batch|Exporting an evaluation trace|Changing the account password|The start route alone neither proves site access nor inserts connections.
  `);

  add('exchange-oauth-callback', `
  Atlassian sends a code and state back to the browser. What locates the pending attempt?|The returned state value|The returned authorization code|The browser's selected site ID|The user's session cookie|The server hashes callback state and matches it to a pending oauth_attempts row.
  Two callback requests race with the same state. Which write makes it one-time?|oauth_attempts.consumed_at is set|oauth_attempts.expires_at is extended|oauth_attempts.state_hash is rotated|connections.grant_status becomes active|The state is consumed before the outbound token exchange begins.
  Which service exchanges the authorization code for tokens?|The application server|The frontend browser|The import worker|The database trigger|The server posts the code to Atlassian and validates the returned credentials.
  Tokens arrive, but the user has not chosen a site. Where are they kept?|Encrypted fields on oauth_attempts|Encrypted fields on connections|Plain fields on oauth_attempts|Raw values in browser storage|The callback encrypts credentials on the attempt pending site selection.
  What does the browser receive for later site selection?|A separate random selection handle|The original OAuth state value|The selected connection ID|The encrypted refresh token|The selection handle is returned while only its hash is saved.
  `, `
  Why is the attempt marked consumed before calling Atlassian?|To prevent callback replay|To renew the browser session|To publish document versions|To claim the selected site|A second callback cannot reuse the state while the first exchange is in progress.
  What is filtered when available resources are returned?|Site URLs and product scopes|Workspace note titles|Worker attempt numbers|Chat citation labels|Only suitable HTTPS Atlassian sites with required product scopes are offered for selection.
  What does selection_hash identify after the callback?|A later site-selection request|The original browser password|A Confluence page cursor|A worker lease generation|A new handle separates site choice from the consumed callback state.
  Which row is still temporary after credentials arrive?|The oauth_attempts row|The conversations row|The sync_schedules row|The document_versions row|Credentials and resource choices remain on the attempt until a site is selected.
  What happens if the token response lacks renewable credentials?|The callback rejects it|A connection is saved with no refresh token|The worker claims a grant|The state expiry is extended|The server requires a valid access/refresh pair and positive expiry before recording selection state.
  `, `
  If Atlassian fails after state consumption, can the same state be replayed?|No, a fresh authorization start is needed|Yes, until the original expiry|Yes, after a worker lease ends|Yes, by choosing another site|Consumed state is a one-use guard; an exchange failure does not reset it.
  How is a callback from a different logged-in user handled?|It cannot consume the other's attempt|It inherits the attempt's workspace|It becomes an anonymous connection|It transfers the browser session|The update matches state, current user, unconsumed status, and unexpired deadline.
  Why does fetching resources not yet create a connection?|The user must choose one eligible site|The worker must embed a page first|The session must expire first|A note must be created first|The callback stores eligible choices and encrypted tokens temporarily for explicit site selection.
  Which token value should not appear in a permanent plaintext column?|The Atlassian access token|The resource's display name|The product identifier|The attempt expiry timestamp|Credential fields are encrypted before persistence; visible site labels are metadata.
  What guards a second callback racing the same state?|Conditional consumption of consumed_at|A random page ordinal|A chat history citation check|A daily schedule timestamp|Only the first valid conditional update can mark an unconsumed attempt consumed.
  `);

  add('select-an-atlassian-site', `
  The browser sends its site choice after the callback. What identifies that pending choice?|The selection handle|The original state handle|The access token value|The chosen cloud ID|The server hashes the browser's handle and finds the matching oauth_attempts row.
  A site choice succeeds and will support later imports. Where is its durable grant stored?|connections|oauth_attempts|sessions|import_runs|Site selection inserts or updates the durable connection for the selected cloud site.
  What happens to the selection attempt after success?|Its oauth_attempts row is deleted|Its consumed_at is reset|Its selection_hash is rotated|Its expiry is extended|Selection consumes and removes the one-time temporary attempt.
  A later import must target the selected Atlassian site. Which connection field supplies that key?|The cloud_id field|The site_name field|The product field|The connection ID field|The cloud ID is the durable site key for the selected grant.
  Who performs this site selection persistence?|The application server|The frontend browser|The import worker|The OAuth provider|The authenticated browser request is handled by the server, not by a background crawl.
  `, `
  Why does the server recheck eligible resources?|To prevent choosing an unavailable site|To regenerate the browser password|To extend every worker lease|To alter the workspace role|A stale or forged cloud ID must not be accepted merely because it appears in a browser request.
  What must match when updating an existing connection?|Tenant, user, product, and cloud site|Page ordinal and chunk offset|Job attempt and lease expiry|Conversation ID and citation label|The uniqueness boundary prevents unrelated grants from being overwritten.
  What becomes of encrypted credentials from the attempt?|They move into the connection row|They become plain browser storage|They are copied into every chunk|They are discarded before site choice|The durable selected connection stores encrypted access and refresh tokens.
  Does site selection immediately crawl Confluence pages?|No, import work is queued separately|Yes, all spaces are scanned first|Yes, the callback embeds every page|No, pages are stored in sessions|Selecting a site creates the grant; a later import request starts page processing.
  What does a successful response need to identify?|The selected durable connection|A completed source page batch|A new account password|An evaluation capture file|The connection is the persisted resource needed for later space listing and imports.
  `, `
  What should happen if a selection handle is reused?|The attempt is gone, so selection fails|A duplicate worker claim starts|The same state is unconsumed|An old page version is republished|Deleting the attempt makes the one-time handle unusable after success.
  If the selected cloud ID is absent from authorized resources, what happens?|No connection is committed|A connection is marked active anyway|The nearest site is chosen|A worker decides later|Selection validates the requested site against eligible resources before writing the grant.
  Why are site selection and OAuth callback separate?|A user may choose among authorized sites|A worker must own the browser cookie|A page scan must precede token exchange|A note must hold the token temporarily|The callback acquires credentials and candidate sites; selection chooses the durable connection.
  If the connection write fails, what happens to attempt deletion?|The transaction rolls back both changes|The attempt is deleted regardless|A job replaces the connection|The browser stores the grant instead|The selection writes and one-time attempt cleanup are committed together.
  Can another user select this attempt using its cloud ID?|No, the attempt is bound to its user|Yes, if they share a workspace|Yes, if the cloud ID is known|Only if a worker leases the job|The selection handle and attempt ownership must match the authenticated initiator.
  `);

  add('refresh-an-expired-grant', `
  A page check finds an expired access token. Which credential enables renewal?|The encrypted refresh token|The expired access token|The browser session token|The original OAuth state|The refresh token is decrypted in memory and exchanged with Atlassian for new credentials.
  Refresh succeeds for an existing site. Which row receives the rotated credentials?|connections|oauth_attempts|sessions|import_runs|An existing connection is updated with new encrypted tokens and access expiry.
  Who can trigger token refresh when needed?|Application server or worker|Only the application server|Only the import worker|Only the browser client|Both request-time access checks and background imports may need a current token.
  New Atlassian credentials have a new lifetime. Which timestamp tracks it?|connections.access_expires_at|sessions.expires_at|oauth_attempts.expires_at|jobs.lease_until|The new token lifetime is stored on the connection, separate from local session expiry.
  Does a successful refresh create a new connection?|No, it rotates the existing grant|Yes, one per page request|Yes, one per worker attempt|No, it deletes the grant|Refresh updates encrypted credentials on the selected existing site connection.
  `, `
  Why check access_expires_at before using the token?|To avoid sending an expired credential|To order import page results|To set chunk source offsets|To select an owner membership|The server or worker refreshes a grant before an operation requiring a usable Atlassian token.
  Where is the refresh token plaintext used?|In memory during token exchange|In the browser schema table|In a document_chunks row|In a job_key string|Encrypted credentials are decrypted only while constructing the outbound refresh request.
  After a successful token rotation, which grant state lets later requests continue?|An active grant|An invalid grant|A cancelled grant|A partial grant|A successful token exchange keeps the selected connection usable.
  Does refresh update indexed chunk text?|No, it changes connection credentials|Yes, it recomputes every vector|Yes, it deletes all page versions|No, it reassigns chunk ordinals|Credential rotation is separate from page crawling and indexing.
  Why write both access and refresh ciphertext?|The provider may rotate either credential|The workspace name changed|The job ID must match the run ID|The page title may be stale|The application persists the returned credential pair rather than relying on an old refresh token.
  `, `
  If refresh is rejected by Atlassian, what protects search results?|The grant can be quarantined|The old expiry is ignored|Chunks are copied to a new tenant|The browser invents a new token|A failed grant can be marked invalid and its indexed evidence deactivated.
  Why must concurrent refreshes coordinate on the connection?|To avoid overwriting newer rotated tokens|To rebalance page chunk sizes|To hide duplicate chat turns|To reset all import cursors|A stale refresh response should not replace a newer credential state on the same grant.
  A worker sees an expired token mid-import. What is the safe sequence?|Refresh, then use the current grant|Use the expired token, then commit|Create another connection, then crawl|Advance the cursor before refresh|The worker needs a valid current access token before fetching and committing the next batch.
  Why does a refresh not extend the browser session?|OAuth and local sessions have distinct expiries|Both always share one expiry field|The browser session is a worker lease|Refreshing deletes all sessions|connections.access_expires_at controls Atlassian access; sessions.expires_at controls local identity.
  What should remain unchanged after a credential-only refresh?|Imported page and chunk content|Connection token ciphertext|Connection access expiry|Connection grant status|The refresh path changes credentials, not the indexed source data.
  `);

  add('invalidate-a-revoked-grant', `
  Confluence rejects the stored grant. Which response suggests authorization was revoked?|Confluence 401 or 403|Confluence 429 with retry delay|Confluence 500 during outage|Confluence 200 with empty list|Unauthorized or forbidden source responses indicate the grant cannot be trusted for access.
  A revoked grant must stop search immediately. Which connection change does that?|grant_status becomes invalid|access_expires_at is shortened|site_name becomes unavailable|refresh_cipher is replaced|Quarantine marks the grant invalid before retrieval can consider it usable.
  What happens to chunks tied to the grant?|Their active flags become false|Their active flags stay true|Their version numbers advance|Their connection IDs are reassigned|Deactivation prevents indexed passages from being served as current evidence.
  What happens to source rows during quarantine?|They remain stored but inaccessible|They are immediately cascade-deleted|They become failed outcome rows|They are copied to another grant|Invalidation is a visibility change, unlike disconnect, which deletes the connection.
  Which caller may quarantine a revoked grant?|Application server or worker|Only the application server|Only the import worker|Only the connection owner|Either a request-time permission check or a worker import can discover revocation.
  `, `
  Why deactivate document_versions as well as chunks?|Both are searchable-state gates|Version titles hold OAuth secrets|Chunks cannot have active flags|The worker must change page IDs|Retrieval requires active versions and active chunks, so both are closed on revocation.
  What does a 429 rate limit imply for this path?|Delay retry without invalidating grant|Permanently delete the connection|Deactivate all versions as revoked|Create a new workspace owner|Rate limiting is a temporary quota condition, distinct from lost authorization.
  How does retrieval treat an invalid connection?|It excludes its indexed evidence|It uses the last cached token|It copies chunks to another site|It marks them active again|An active chunk alone is not sufficient; the grant must also be active.
  If no matching connection row exists, what does quarantine do?|Return without creating a grant|Insert a replacement invalid grant|Delete every tenant page|Start a new OAuth callback|The routine targets an existing connection and has no row to lock or update otherwise.
  What remains necessary after an owner repairs the grant?|Reimport or republish source content|Merely reread old active flags|Only rename the workspace|Only refresh a browser session|Quarantine leaves versions and chunks inactive until a later import restores visibility.
  `, `
  Why do the grant and active-flag changes share a transaction?|To avoid a partially visible commit|To assign a new cloud ID|To create an owner membership|To shorten page text before indexing|The intended committed state invalidates the grant and deactivates its evidence together.
  If a temporary network timeout occurs, should it imply revocation?|No, use retry or failure handling|Yes, mark all grants invalid|Yes, delete every source row|No, publish old chunks as current|A transport error does not establish that Atlassian rejected the grant.
  What is the difference between invalidation and disconnect?|Invalidation retains source rows; disconnect deletes them|Invalidation deletes source rows; disconnect only hides them|Both retain source rows but clear their active flags|Both replace the grant while preserving source rows|Quarantine preserves rows but blocks use, while disconnect removes the grant and dependent data.
  Why must later search still check grant_status?|An active flag alone can be stale|Chunk vectors encode current permission|A page title carries the owner's role|A session cookie authorizes every site|The connection status is a separate authorization gate for indexed candidates.
  What does the worker's admin connection change about quarantine?|It allows cross-tenant queue operations|It makes invalid grants searchable|It bypasses Confluence authorization|It changes the browser's membership|Admin access enables worker maintenance, but the grant remains invalid to application retrieval.
  `);

  add('disconnect-a-site', `
  A workspace has grants owned by two users. Who may remove one specific grant?|Its authenticated owner|Any workspace member|Any workspace owner|Any viewer with a session|The delete predicate requires the current user to own that connection.
  What happens to active import runs for that connection?|They are marked cancelled|They are marked completed|They are copied to another grant|They are restarted from zero|The server cancels active runs before removing their parent connection.
  What happens to paired jobs during disconnect?|They are closed and marked done|They remain running until lease expiry|They are retried from the first space|They become failed with old lease|The server stops paired queue work and clears the lease before deletion.
  Disconnect must cascade source data under one site. Which parent row is deleted?|The connections row|The users row|The workspaces row|The sessions row|Disconnect deletes the owned site connection; dependent source data cascades from it.
  What may happen to evaluation captures after a successful delete?|Workspace captures are purged|Only this connection's captures are purged|Their retention deadline is extended|They stay until scheduled expiry|Captures may contain excerpts from the disconnected source, so the workspace's captures are removed.
  `, `
  Why does the delete include user_id in its predicate?|To enforce grant ownership|To select the oldest import run|To calculate page embedding|To identify the current session token|A shared-workspace user must not remove another user's connection.
  What does ON DELETE CASCADE do here?|Remove dependent source and work rows|Change the owner's email|Refresh the Atlassian token|Create a new import schedule|Foreign keys remove rows such as runs, pages, versions, and chunks under the deleted connection.
  What happens if the connection is not owned by the requester?|No connection row is deleted|A different connection is chosen|The owner's role is downgraded|A page batch is retried|The ownership-constrained delete affects zero rows and reports failure.
  Why are captures purged at workspace scope?|They may combine text from several sources|They are always one row per connection|They contain only worker lease data|They duplicate the session cookie|The capture schema lacks a safe per-connection subset for mixed-source evaluation traces.
  What should remain untouched when Alex disconnects one site?|Other users' and other site grants|Every capture in other workspaces|The deleted site's imported pages|Its paired active run|The operation targets the owned connection; unrelated connections are not selected.
  `, `
  A worker returns from an HTTP fetch after disconnect. What blocks stale commit?|It rechecks connection and run state|It trusts the old access token|It advances the saved cursor first|It restores the deleted connection|The worker validates grant and claim ownership again before writing the fetched batch.
  Why mark active work stopped before deleting the connection?|To prevent new commits during removal|To preserve a future page cursor|To assign a fresh job key|To reactivate indexed chunks|The server cancels runs and closes jobs before the parent row and descendants are removed.
  If the delete affects zero rows, what happens to captures?|They are not purged|They are all purged anyway|Their expiry becomes one hour|They become inaccessible jobs|Capture cleanup is conditional on actually removing the owned connection.
  Why can a run disappear after being marked cancelled?|Its connection deletion cascades to it|The worker hides all cancelled rows|The browser filters its status|The schedule changes its ID|The cancellation update precedes a parent delete whose foreign key cascade removes the run.
  Which result distinguishes disconnect from grant quarantine?|Dependent imported data is deleted|Only grant_status becomes invalid|Only chunk active flags change|A rate-limit delay is scheduled|Disconnect removes the connection parent and its dependent rows, rather than only hiding them.
  `);

  add('queue-a-manual-import', `
  A member and an owner share a site. Who may queue its manual import?|The workspace owner with access|Any signed-in member with access|The connection owner with any role|Any viewer of the Confluence site|The start endpoint checks the owner's role before queuing a run.
  What is stored in a new import_runs row?|Selected spaces and initial checkpoint|Selected spaces and completed counters|Fetched pages and initial checkpoint|Selected pages and current cursor|The run carries space_ids, zero progress, pending status, and a null cursor.
  What accompanies the run in the queue?|A jobs row with matching ID|A jobs row with a new unrelated ID|A sync_schedules row with matching ID|An outcomes row for every selected space|The server inserts a paired job so a worker can claim the new run.
  When are source pages first downloaded?|After a worker claims the job|During selected-space validation|Before the queue transaction commits|When the initial cursor is written|Queuing persists intent; the worker performs the later page crawl.
  What does the server validate about selected spaces?|They are live accessible spaces|They were imported in a prior run|They have active document chunks|They belong to any tenant connection|The server lists current spaces for the active grant and checks the requested IDs.
  `, `
  Why do import_runs.id and jobs.id match?|To pair business progress with queue work|To identify a source page version|To reuse a browser session token|To encode the selected space list|The worker can use a claimed job ID to find its corresponding run.
  What blocks a second active import for one connection?|An active-run check and unique index|A chunk ordinal uniqueness rule|A session expiry threshold|A citation label comparison|The endpoint checks existing active statuses, backed by a partial unique index.
  Why fetch available spaces before queuing?|To reject inaccessible or stale choices|To embed source pages immediately|To refresh every browser session|To delete old document versions|Current Confluence space visibility is validated before the durable run/job transaction.
  Which row is locked before the queue inserts?|The selected connection|The newest document chunk|The current conversation|The browser session cookie|The server locks the owned connection while checking active work and creating the run.
  What does pending mean just after the transaction?|Work is queued but no page is fetched|Every page has been indexed|The grant is waiting for callback|The worker lease has expired|The initial run and job are durable instructions for later processing.
  `, `
  If the jobs insert fails, what becomes of import_runs?|The new run rolls back too|The run remains pending alone|The run is marked partial|A schedule creates a replacement job|The paired inserts share one transaction so the run is not orphaned.
  What protects concurrent requests racing to start the same connection?|The partial unique active-run index|The latest chunk source_hash|The OAuth state digest|The next schedule timestamp|The database index backs up application checks against duplicate active runs.
  What happens if selected spaces are not in the live listing?|The request is rejected before queueing|A worker silently skips those spaces|The run stores them as failed outcomes|The browser retries as a schedule|The owner cannot queue spaces the selected grant cannot currently access.
  A member has an active site connection. Can they start the import?|No, the start action requires owner role|Yes, if the token has not expired|Yes, if the space ID is numeric|Only after claiming a worker lease|Connection visibility does not override the endpoint's separate owner authorization.
  If source authorization is revoked during space listing, what may occur?|The grant is quarantined instead of queued|The run begins with active chunks|The cursor advances to the next space|The job becomes a probe|A 401/403 can invalidate the grant before any new import work is committed.
  `);

  add('queue-a-scheduled-import', `
  A due time arrives while the queue is idle. Which process creates the next run?|The worker scheduler|The owner browser session|The previous run handler|The OAuth site selector|The worker checks due schedules when it has no claimable queue job.
  A completed crawl must be repeated later with the same spaces. Where is that intent stored?|The sync_schedules row|The import_runs row|The jobs row|The connections row|The schedule row holds space_ids and next_run_at for recurring crawls.
  A due schedule creates a run before any page fetch. What status should that run have?|A pending state|A completed state|A partial state|A rate-limited state|The scheduler inserts a fresh run using default pending state and zero progress.
  What happens to next_run_at when work is queued?|It advances about thirty minutes|It waits for the run to complete|It resets to the last run's start|It is cleared while work is pending|The scheduler moves the due time forward in the same transaction as run and job creation.
  Does the schedule reuse the prior run ID?|No, it creates a fresh run and job|Yes, it resets the prior run|Yes, it copies the old cursor|Only if the prior run was partial|Each scheduled crawl gets a new run ID and paired queue job.
  `, `
  Which connection is eligible for a due schedule?|An active grant with no active run|An invalid grant with a failed run|Any connection with a recent page|Any account with a session|The scheduler requires an active grant and excludes pending, running, or rate-limited runs.
  Why use SKIP LOCKED while selecting due work?|To avoid a duplicate connection claim|To sort pages by Confluence cursor|To hide old source versions|To prevent owner logout|Concurrent schedulers can move past a connection row locked by another worker.
  What happens if the queue is not idle?|Claimable jobs are processed first|Every schedule is deleted|All due times reset to now|The owner must restart OAuth|The worker checks schedules after finding no claimable work in the main queue.
  What does the new jobs row represent?|A claimable import task|A completed page outcome|A browser session record|A viewer access proof|The job carries queue status and lease ownership for the scheduled run.
  What if no due eligible schedule exists?|No new run is inserted|An empty run is inserted|An invalid grant is refreshed|All existing runs are retried|schedule_due returns no ID and the worker may sleep briefly.
  `, `
  If another run is already rate limited, what happens to its schedule?|It is skipped for now|A duplicate active run starts|The old run is deleted|Its pages are immediately removed|Rate-limited is one of the active states excluded from scheduled overlap.
  If the transaction fails after inserting the run, what happens?|Run, job, and due-time change roll back|Only the due time remains advanced|The job commits without its run|The run becomes completed automatically|The scheduler performs related inserts and schedule advance atomically.
  Why advance the due time when queueing, not after crawling?|To avoid immediate duplicate queueing|To erase failed page outcomes|To renew all access tokens|To publish inactive versions|The schedule should not remain continuously due while its pending job awaits a worker.
  How does the active-run unique index help the scheduler?|It guards a race against overlapping runs|It guarantees every page is accessible|It proves a token was refreshed|It stores the last successful cursor|The index prevents two active runs for one connection even if concurrent checks race.
  Which data does schedule_due avoid touching?|Fetched pages and embeddings|The schedule's due timestamp|The new import run row|The paired jobs row|The scheduler creates work; the later claimed worker performs page fetching and indexing.
  `);

  add('claim-an-import-job', `
  Several jobs exist, but only one is ready now. Which one can the worker claim?|A pending job due now|A pending job due tomorrow|A running job with live lease|A completed job from yesterday|The claim query selects due pending work or an expired running lease.
  A worker's lease expires. Which row holds the lease and claim count?|The queue jobs row|The import run row|The sync schedule row|The imported page row|Queue ownership and claim generation live on the jobs row.
  What happens to attempts when a claim succeeds?|It increments by one|It stays at the prior value|It resets to the first attempt|It copies the run retry count|Each claim receives a new attempt number to fence stale workers.
  A worker claims a job at 10:00. Which initial lease duration does it receive?|Sixty seconds|Ten minutes|Thirty minutes|Seven days|Claim sets lease_until to now plus sixty seconds.
  The worker has claimed the job and started its run. Which run state reflects that?|A running state|A completed state|A cancelled state|A partial state|The worker reads its checkpoint and marks an eligible import run running.
  `, `
  Why does the claim query use FOR UPDATE SKIP LOCKED?|To avoid claiming a row another worker locked|To avoid refreshing an expired grant|To skip chunks lacking embeddings|To skip old chat citations|Concurrent workers can claim different jobs without waiting for the same row.
  What does the worker read from import_runs after claim?|Saved space index and cursor|The browser's raw OAuth state|The answer provider's prompt|The user's password hash|The run stores business progress independently from the queue job.
  Why read the connection row at this stage?|To obtain the active grant and cloud site|To determine the session cookie expiry|To choose a note title|To export capture payloads|The worker needs the selected site and encrypted credentials for later Confluence requests.
  What happens if no eligible job is found?|The worker checks due schedules|It marks all runs completed|It inserts an empty page|It resets each job attempt|The worker's idle path may schedule a due import and otherwise sleep.
  Does claiming alone create imported_pages rows?|No, fetching follows the claim|Yes, one per selected space|Yes, one for each old cursor|Only when the lease is sixty seconds|The claim changes queue and run state; page writes happen after HTTP fetch and validation.
  `, `
  Worker A loses its lease and B claims attempt 2. What blocks A's stale write?|A's attempt 1 no longer matches|A's browser session expires|The page title changes|The schedule due time advances|Guarded writes require the current jobs.attempts value and running status.
  Does a lease expiry mean the import finished?|No, it makes the job reclaimable|Yes, the run becomes completed|Yes, chunks are activated|No, it cancels the connection|Expiry is a recovery mechanism, not an import completion signal.
  Why separate jobs from import_runs?|One tracks claim ownership; one tracks crawl progress|One stores cookies; one stores passwords|One owns embeddings; one owns citations|One stores grant scopes; one stores sites|Lease and attempts belong to queue execution, while cursor and counts belong to the run.
  A cancelled run's job is claimed. What should processing do?|Stop instead of crawling pages|Reopen the run automatically|Ignore the cancelled status|Create a new source version|process_claimed checks run and connection state before external page work.
  Which value identifies the claim generation used in later checks?|jobs.attempts|import_runs.space_index|connections.cloud_id|jobs.created_at|The attempt number fences a worker after another worker reclaims the same job.
  `);

  add('fetch-a-confluence-page-batch', `
  A run restarts after a worker crash. Which fields tell it where to fetch next?|space_index and cursor on import_runs|attempts and lease_until on jobs|space_ids and grant_status on connections|page_id and version on imported_pages|The run checkpoint selects the space and opaque pagination cursor.
  Which external endpoint supplies the page batch?|Confluence spaces pages API|Confluence spaces listing API|Confluence individual page API|Atlassian OAuth resources API|The worker asks Confluence v2 for pages in the selected space.
  A run has many pages. What upper limit does one Confluence list request use?|Up to 100 pages|Up to 10 pages|Up to 1000 pages|Up to 1 page|The worker calls the pages endpoint with limit 100.
  A fetched page's storage HTML is encrypted. Where is that source copy retained?|The imported_pages row|The document_chunks row|The import_runs row|The jobs row|The source cache retains encrypted storage body, title, version, and page identity.
  One page fails while others import. Which row preserves that page-level result?|The page outcomes row|The run progress row|The imported source row|The queue job status row|Per-page outcomes capture imported or failed observations for the current run.
  `, `
  Why is the cursor saved after processing the batch?|To align checkpoint with committed pages|To avoid reading the active grant|To change the browser session|To decide the account role|Page writes and the next cursor commit together, so retry does not skip uncommitted pages.
  What happens if the access token expired before HTTP?|The worker refreshes the grant|The cursor advances without a fetch|The run is automatically completed|The page title becomes unavailable|A current Atlassian credential is needed before requesting the next source batch.
  Why lock the connection and run after HTTP returns?|To recheck grant and claim before commit|To renew the owner's browser cookie|To reorder stored chunks by title|To edit a workspace note|An external response can arrive after cancellation, revocation, or another claim.
  What happens when a response has another next cursor?|The same space resumes from that cursor|The run starts the first space again|The source page is marked removed|The job becomes an OAuth callback|The next checkpoint retains the space index and stores the opaque cursor.
  What happens when a space has no next cursor?|The worker advances space_index|The worker deletes its connection|The cursor becomes a page ID|The job becomes a probe|End of pagination moves the run to the next selected space or completion.
  `, `
  Confluence returns 429. What happens to the checkpoint?|It stays at the prior cursor|It advances to the next cursor|It becomes the page ID|It resets to the first space|Rate limiting delays the job without claiming the current batch was committed.
  Confluence returns 401 during page fetch. What is the effect?|Grant quarantine and run failure|A normal next-page checkpoint|An immediate new workspace|A successful page outcome|Unauthorized source access invalidates the grant instead of committing fetched pages.
  A worker's attempt is replaced during HTTP. What happens to its response?|It is not committed as current work|It overwrites the new attempt|It advances the run cursor|It creates a second connection|The worker rechecks attempts and running state before committing any response.
  One page is malformed but the list is valid. What happens?|That page gets a failed outcome|The whole grant is quarantined|The cursor is always ignored|Every page is deleted|The per-page handler records failure while other pages in the batch may continue.
  Why are page rows and cursor in one transaction?|A crash cannot advance past missing writes|A browser can edit the cursor|The page title controls job lease|The OAuth state can be replayed|Atomic commitment makes replay possible without silently skipping source pages.
  `);

  add('resume-from-a-saved-cursor', `
  After a crash, the worker needs the last committed cursor. Which row holds it?|The import_runs row|The jobs row|The connections row|The outcomes row|The run checkpoint records the last committed next cursor.
  Does resuming create another import run?|No, it continues the same run|Yes, one per page batch|Yes, one per worker attempt|Only after a retry limit is reached|The same run and job IDs persist across page batches and worker claims.
  What happens to jobs.attempts on a new claim?|It increases by one|It resets to zero|It keeps the prior count|It copies the run retry count|A new claim generation takes a fresh lease and attempt number.
  How is the saved cursor sent to Confluence?|As the next pages query parameter|As a new run identifier|As a page ID in the path|As the job's key prefix|The cursor is an opaque pagination token passed back to the pages endpoint.
  When is a new cursor made durable?|After batch writes validate and commit|As soon as HTTP begins|After the response is parsed but uncommitted|Before the page outcomes are written|The cursor advances only with the processed page batch transaction.
  `, `
  What stays constant when the next response has a cursor?|The selected space_index|The job's attempt count|The connection token expiry|The page outcome count|Another cursor means more pages in the same selected space.
  What changes when the current space ends?|cursor clears and space_index advances|The run ID becomes a page ID|The connection is deleted|The old job gains another ID|The worker moves to the next selected space when pagination ends.
  Why treat a cursor as opaque?|It is a source-provided pagination token|It encodes the page version number|It is a local integer offset|It is the worker attempt number|The application validates its shape but does not derive page numbers from it.
  What if a worker crashes before the batch transaction?|The previous cursor remains durable|The next cursor is saved anyway|The run becomes completed|All pages are marked missing|A retry starts from the last committed checkpoint, which may replay the batch.
  Why is replay manageable for a fetched page?|Version-aware upsert targets its identity|A new connection is always created|The browser hides duplicate pages|The cursor makes all writes read-only|Repeated pages update the same identity and reject older source versions.
  `, `
  A stale worker returns after a newer attempt claims. What prevents commit?|The guarded attempt check fails|The browser rejects its cookie|The page title differs|The schedule becomes due|Only the current jobs.attempts generation can checkpoint the run.
  Why must a repeated next cursor be treated as an error?|It could cause an endless page loop|It proves the page was deleted|It means the token is refreshed|It marks the import completed|The worker detects nonprogress and keeps the prior checkpoint for retry handling.
  If a replay sees an already stored page outcome, what happens?|The run/page outcome is upserted|A second run is created|The browser must approve it|The page is always tombstoned|Outcomes use a run and page key, so repeated observation can update the same row.
  What does a saved cursor prove before the next fetch?|Only where to request next|That all later pages are stored|That every page is accessible|That the worker has a live lease|The cursor records progress through the prior committed batch, not future page content.
  Why is this a recovery flow rather than a new import?|It reuses run, spaces, and checkpoint|It asks the owner for spaces again|It creates a second grant|It clears all prior outcomes|The same import_run and paired job continue across claims and batches.
  `);

  window.schemaFlowQuizzes = Object.assign(window.schemaFlowQuizzes || {}, quiz);
})();
