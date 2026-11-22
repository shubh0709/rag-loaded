// Illustrative values show the exact columns touched by each runtime path; these are not live rows.
(() => {
  const W = '11111111-1111-4111-8111-111111111111';
  const U = '22222222-2222-4222-8222-222222222222';
  const C = '33333333-3333-4333-8333-333333333333';
  const R = '44444444-4444-4444-8444-444444444444';
  const V = '55555555-5555-4555-8555-555555555555';
  const Q = '66666666-6666-4666-8666-666666666666';
  const P = '98765';
  const E = '∅';
  const S = (table, action, actor, explanation, reads = {}, writes = {}, inMemory = '') => ({table, action, actor, explanation, reads, writes, inMemory});
  const F = (category, title, summary, steps, story = null) => ({id: title.toLowerCase().replace(/[^a-z0-9]+/g, '-'), category, title, summary, steps, story});
  window.schemaFlows = [
    F('Identity', 'Create a local account', 'A new account gets its own workspace, owner membership, and browser session.', [
      S('users', 'Insert', 'Application server', 'Create a password protected identity.', {}, {id:[E,U], email:[E,'alex@example.com'], password_hash:[E,'scrypt hash']}),
      S('workspaces', 'Insert', 'Application server', 'Create the private tenant.', {}, {id:[E,W], name:[E,'Alex workspace']}),
      S('memberships', 'Insert', 'Application server', 'Make the creator an owner.', {}, {workspace_id:[E,W], user_id:[E,U], role:[E,'owner']}),
      S('sessions', 'Insert', 'Application server', 'Issue a seven day browser session; only its hash is stored.', {}, {token_hash:[E,'SHA-256(cookie token)'], user_id:[E,U], workspace_id:[E,W]})
    ]),
    F('Identity', 'Authenticate a request', 'The cookie resolves to a user, workspace, and role before tenant data is accessed.', [
      S('sessions', 'Read', 'Application server', 'Find an unexpired hashed session.', {token_hash:'SHA-256(cookie token)', expires_at:'2026-11-29T13:00:00Z'}),
      S('users', 'Read', 'Application server', 'Load the account identity.', {id:U, email:'alex@example.com'}),
      S('workspaces', 'Read', 'Application server', 'Resolve the tenant.', {id:W, name:'Alex workspace'}),
      S('memberships', 'Read', 'Application server', 'Confirm membership and owner/member role.', {workspace_id:W, user_id:U, role:'owner'})
    ]),
    F('Identity', 'Create a tenant note', 'A signed in viewer writes a note inside the current workspace.', [
      S('sessions', 'Read', 'Application server', 'Resolve the current workspace.', {workspace_id:W}),
      S('notes', 'Insert', 'Application server', 'Store the note under row level security.', {}, {tenant_id:[E,W], title:[E,'Launch checklist'], body:[E,'Review the sync plan']})
    ]),
    F('OAuth', 'Start Atlassian authorization', 'An owner begins the OAuth handshake with a short lived state token.', [
      S('memberships', 'Read', 'Application server', 'Require the owner role.', {user_id:U, workspace_id:W, role:'owner'}),
      S('oauth_attempts', 'Insert', 'Application server', 'Store only the state hash and a ten minute deadline.', {}, {state_hash:[E,'SHA-256(random state)'], tenant_id:[E,W], user_id:[E,U], product:[E,'confluence'], expires_at:[E,'now + 10 minutes']})
    ]),
    F('OAuth', 'Exchange OAuth callback', 'A one time state is consumed, then encrypted tokens and available sites are recorded.', [
      S('oauth_attempts', 'Update', 'Application server', 'Reject replay or expiry, then mark the state consumed.', {state_hash:'SHA-256(random state)', consumed_at:'NULL'}, {consumed_at:['NULL','callback time']}),
      S('oauth_attempts', 'Update', 'Application server', 'Store encrypted credentials and site selection state after Atlassian returns tokens.', {product:'confluence'}, {selection_hash:['NULL','SHA-256(selection token)'], access_cipher:['NULL','encrypted token'], refresh_cipher:['NULL','encrypted refresh token'], resources:['NULL','[{"id":"cloud-7","name":"Docs"}]']})
    ]),
    F('OAuth', 'Select an Atlassian site', 'The chosen site becomes a permanent connection and the temporary attempt is removed.', [
      S('oauth_attempts', 'Read', 'Application server', 'Validate selection, token expiry, and current authorized resources.', {selection_hash:'SHA-256(selection token)', resources:'cloud-7 · Docs'}),
      S('connections', 'Insert or update', 'Application server', 'Persist the selected grant and site.', {}, {id:[E,C], tenant_id:[E,W], user_id:[E,U], cloud_id:[E,'cloud-7'], site_name:[E,'Docs'], grant_status:[E,'active']}),
      S('oauth_attempts', 'Delete', 'Application server', 'Remove the one time site selection state.', {selection_hash:'SHA-256(selection token)'}, {selection_hash:['stored row','deleted']})
    ]),
    F('OAuth', 'Refresh an expired grant', 'The server rotates credentials before an import or permission check.', [
      S('connections', 'Read', 'Application server or worker', 'Detect expiry and decrypt the refresh token.', {id:C, access_expires_at:'expired', refresh_cipher:'encrypted old refresh token'}),
      S('connections', 'Update', 'Application server or worker', 'Rotate both encrypted tokens and the expiry.', {}, {access_cipher:['old ciphertext','new ciphertext'], refresh_cipher:['old ciphertext','new ciphertext'], access_expires_at:['expired','now + token lifetime'], grant_status:['active','active']})
    ]),
    F('OAuth', 'Invalidate a revoked grant', 'A 401/403 or failed refresh stops use of the grant and deactivates indexed evidence.', [
      S('connections', 'Update', 'Application server or worker', 'Quarantine the grant.', {id:C}, {grant_status:['active','invalid']}),
      S('document_chunks', 'Update', 'Application server or worker', 'Make chunks from this grant unsearchable.', {document_version_id:V}, {active:['true','false']}),
      S('document_versions', 'Update', 'Application server or worker', 'Make the corresponding document versions inactive.', {connection_id:C}, {active:['true','false']})
    ]),
    F('OAuth', 'Disconnect a site', 'Disconnect cancels active work, deletes the connection and dependent rows, and removes captures that may contain its text.', [
      S('import_runs', 'Update', 'Application server', 'Cancel any active run for the connection.', {connection_id:C}, {status:['running','cancelled']}),
      S('jobs', 'Update', 'Application server', 'Stop the paired queue job.', {id:R}, {status:['running','done'], lease_until:['future time','NULL']}),
      S('connections', 'Delete', 'Application server', 'Delete the grant; database cascades dependent source rows.', {id:C, user_id:U}, {id:[C,'deleted']}),
      S('evaluation_captures', 'Delete', 'Application server', 'Purge workspace captures that could include disconnected source text.', {tenant_id:W}, {id:['matching capture','deleted']})
    ]),
    F('Queue and import', 'Queue a manual import', 'An owner chooses spaces; the server creates a resumable run and its paired job.', [
      S('connections', 'Read', 'Application server', 'Verify the owner has an active Confluence grant.', {id:C, user_id:U, grant_status:'active'}),
      S('import_runs', 'Insert', 'Application server', 'Record selected spaces and initial progress.', {}, {id:[E,R], connection_id:[E,C], space_ids:[E,'["123"]'], status:[E,'pending']}),
      S('jobs', 'Insert', 'Application server', 'Queue work; the job ID matches the run ID.', {}, {id:[E,R], kind:[E,'confluence_import'], job_key:[E,`confluence-import:${R}`], status:[E,'pending']})
    ]),
    F('Queue and import', 'Queue a scheduled import', 'The scheduler finds a due active connection and creates the next run.', [
      S('sync_schedules', 'Read', 'Worker scheduler', 'Find a due schedule and its saved space list.', {connection_id:C, space_ids:'["123"]', next_run_at:'due now'}),
      S('connections', 'Read', 'Worker scheduler', 'Require an active grant and no active run.', {id:C, grant_status:'active'}),
      S('import_runs', 'Insert', 'Worker scheduler', 'Create the scheduled crawl.', {}, {id:[E,R], connection_id:[E,C], space_ids:[E,'["123"]']}),
      S('jobs', 'Insert', 'Worker scheduler', 'Queue its worker task.', {}, {id:[E,R], kind:[E,'confluence_import']}),
      S('sync_schedules', 'Update', 'Worker scheduler', 'Move the next due time forward.', {}, {next_run_at:['due now','now + 30 minutes']})
    ]),
    F('Queue and import', 'Claim an import job', 'One worker takes a claim and receives an attempt number that fences stale workers.', [
      S('jobs', 'Update', 'Worker', 'Claim due work with row locking.', {status:'pending', available_at:'due now'}, {status:['pending','running'], attempts:['0','1'], lease_until:['NULL','now + 60 seconds']}),
      S('import_runs', 'Update', 'Worker', 'Load the saved cursor and mark the crawl running.', {id:R, space_index:'0', cursor:'NULL'}, {status:['pending','running']}),
      S('connections', 'Read', 'Worker', 'Use the owner grant and Confluence cloud ID for the request.', {id:C, cloud_id:'cloud-7', access_cipher:'encrypted token', grant_status:'active'})
    ]),
    F('Queue and import', 'Fetch a Confluence page batch', 'The worker calls Confluence with the current space and cursor, then checkpoints progress.', [
      S('import_runs', 'Read', 'Worker', 'Resume at the saved space and pagination cursor.', {space_ids:'["123"]', space_index:'0', cursor:'NULL'}),
      S('connections', 'Read', 'Worker', 'Decrypt the current access token and call the Confluence pages API.', {cloud_id:'cloud-7', access_cipher:'encrypted token'}),
      S('imported_pages', 'Insert or update', 'Worker', 'Persist a fetched page with encrypted source body.', {}, {page_id:[E,P], version:[E,'7'], title:[E,'On-call guide'], body_cipher:[E,'encrypted storage HTML']}),
      S('import_runs', 'Update', 'Worker', 'Save the next cursor so a retry resumes after this batch.', {}, {cursor:['NULL','cursor-2'], status:['running','pending'], pages_imported:['0','1']})
    ]),
    F('Queue and import', 'Resume from a saved cursor', 'A pending job continues the next Confluence page batch without restarting the space.', [
      S('jobs', 'Update', 'Worker', 'Claim the next attempt.', {status:'pending', available_at:'due now'}, {status:['pending','running'], attempts:['1','2']}),
      S('import_runs', 'Read', 'Worker', 'Read the exact checkpoint.', {space_index:'0', cursor:'cursor-2'}),
      S('connections', 'Read', 'Worker', 'Call the same site with cursor-2.', {cloud_id:'cloud-7', access_cipher:'encrypted token'}),
      S('import_runs', 'Update', 'Worker', 'Advance the checkpoint after the batch commits.', {}, {cursor:['cursor-2','cursor-3'], pages_imported:['1','2']})
    ]),
    F('Queue and import', 'Confluence rate limit', 'A 429 response delays the job using Retry-After, while preserving the cursor.', [
      S('connections', 'Read', 'Worker', 'The current grant receives a rate limited response.', {id:C, cloud_id:'cloud-7'}),
      S('import_runs', 'Update', 'Worker', 'Report a rate limited run and increment retry count.', {cursor:'cursor-2'}, {status:['running','rate_limited'], retry_count:['0','1']}),
      S('jobs', 'Update', 'Worker', 'Release the lease and schedule a delayed claim.', {}, {status:['running','pending'], lease_until:['future time','NULL'], available_at:['now','now + 30 seconds']})
    ]),
    F('Queue and import', 'Transient page request failure', 'A network or invalid page-list response schedules an exponential retry.', [
      S('jobs', 'Read', 'Worker', 'Verify this attempt still owns the claim.', {id:R, attempts:'1', status:'running'}),
      S('import_runs', 'Update', 'Worker', 'Record the recoverable failure.', {}, {retry_count:['0','1'], status:['running','pending'], last_error:['NULL','Confluence page request failed']}),
      S('jobs', 'Update', 'Worker', 'Release the lease and back off.', {}, {status:['running','pending'], lease_until:['future time','NULL'], available_at:['now','now + 2 seconds']})
    ]),
    F('Queue and import', 'Exhaust import retries', 'The fifth failed attempt ends the run and the queue job.', [
      S('import_runs', 'Update', 'Worker', 'Mark the crawl terminally failed.', {retry_count:'4'}, {retry_count:['4','5'], status:['running','failed'], last_error:['NULL','Confluence page request failed']}),
      S('jobs', 'Update', 'Worker', 'Stop claiming the job.', {}, {status:['running','failed'], lease_until:['future time','NULL']})
    ]),
    F('Queue and import', 'Cancel an active import', 'An owner cancels both the crawl and its queue claim.', [
      S('import_runs', 'Update', 'Application server', 'Prevent additional page commits.', {id:R, status:'running'}, {status:['running','cancelled']}),
      S('jobs', 'Update', 'Application server', 'Close the paired job.', {id:R}, {status:['running','done'], lease_until:['future time','NULL']})
    ]),
    F('Queue and import', 'Retry a failed import', 'An owner resets checkpoints and makes the same run claimable again.', [
      S('import_runs', 'Update', 'Application server', 'Restart the selected spaces from the beginning.', {id:R, status:'failed'}, {status:['failed','pending'], space_index:['1','0'], cursor:['cursor-3','NULL'], retry_count:['5','0'], last_error:['error','NULL']}),
      S('jobs', 'Update', 'Application server', 'Requeue the paired job immediately.', {id:R}, {status:['failed','pending'], available_at:['later','now'], lease_until:['NULL','NULL']})
    ]),
    F('Pages and indexing', 'Store a new source page', 'A fetched page becomes encrypted source data and receives an import outcome.', [
      S('connections', 'Read', 'Worker', 'Use the selected active grant.', {id:C, grant_status:'active'}),
      S('imported_pages', 'Insert', 'Worker', 'Store the source identity, title, version, body, and modification time.', {}, {connection_id:[E,C], page_id:[E,P], space_id:[E,'123'], version:[E,'7'], title:[E,'On-call guide'], body_cipher:[E,'encrypted HTML']}),
      S('import_page_outcomes', 'Insert', 'Worker', 'Record that this run saw and imported the page.', {}, {run_id:[E,R], page_id:[E,P], status:[E,'imported']})
    ]),
    F('Pages and indexing', 'Reject a malformed page', 'One malformed page is recorded as failed while other pages continue.', [
      S('import_page_outcomes', 'Insert', 'Worker', 'Record the failed source page.', {}, {run_id:[E,R], page_id:[E,P], status:[E,'failed'], error:[E,'Unsupported or malformed page']}),
      S('import_runs', 'Update', 'Worker', 'Count the failure; final status becomes partial after all spaces finish.', {}, {pages_failed:['0','1'], status:['running','partial']})
    ]),
    F('Pages and indexing', 'Normalize a page for indexing', 'The worker parses storage HTML and stores searchable plain text plus a source digest.', [
      S('imported_pages', 'Insert or update', 'Worker', 'Keep the encrypted source body; parsing uses plaintext in memory from this same fetch.', {}, {page_id:[E,P], body_cipher:[E,'encrypted <h1>On call</h1>…']}),
      S('document_versions', 'Insert', 'Worker', 'Persist normalized text and a SHA-256 digest of the source HTML.', {}, {id:[E,V], page_id:[E,P], version:[E,'7'], normalized_text:[E,'On call\nEscalate incidents…'], source_hash:[E,'8f4c' + '0'.repeat(60)], active:[E,'false']})
    ]),
    F('Pages and indexing', 'Split normalized text into chunks', 'Structure aware splitting preserves headings and source offsets for citations.', [
      S('document_versions', 'Insert', 'Worker', 'Store the version ID; chunks are built from the prepared text held in memory.', {}, {id:[E,V], normalized_text:[E,'On call\nEscalate incidents…']}),
      S('document_chunks', 'Insert', 'Worker', 'Store each text span, order, heading path, offsets, and token count.', {}, {document_version_id:[E,V], ordinal:[E,'0'], heading_path:[E,'["On call"]'], source_start:[E,'8'], source_end:[E,'30'], content:[E,'Escalate incidents…'], token_count:[E,'3']})
    ]),
    F('Pages and indexing', 'Compute a chunk embedding', 'The worker hashes words into a deterministic local 384-dimensional lexical vector and stores it with the chunk.', [
      S('imported_pages', 'Insert or update', 'Worker', 'Store encrypted source data; the plaintext from this same fetch stays in memory for embedding.', {}, {page_id:[E,P], version:[E,'7'], body_cipher:[E,'encrypted storage HTML']}),
      S('document_versions', 'Insert', 'Worker', 'Associate the vector with a specific source version.', {}, {id:[E,V], page_id:[E,P], version:[E,'7']}),
      S('document_chunks', 'Insert', 'Worker', 'Compute embed(chunk text) and persist the model identifier and vector.', {content:'Escalate incidents…'}, {embedding_model:[E,'local-hash-384-v1'], embedding:[E,'[0, 0.577, … 384 values]'], content:[E,'Escalate incidents…']})
    ]),
    F('Pages and indexing', 'Publish a new document version', 'After all chunks are inserted, one version and its chunks become active together.', [
      S('document_chunks', 'Update', 'Worker', 'Hide chunks belonging to the old active version.', {document_version_id:'old version'}, {active:['true','false']}),
      S('document_versions', 'Update', 'Worker', 'Deactivate the old version.', {id:'old version'}, {active:['true','false']}),
      S('document_chunks', 'Update', 'Worker', 'Publish new chunks.', {document_version_id:V}, {active:['false','true']}),
      S('document_versions', 'Update', 'Worker', 'Publish the new version.', {id:V}, {active:['false','true']})
    ]),
    F('Pages and indexing', 'Skip unchanged source content', 'Matching source hash and active version avoid rebuilding chunks.', [
      S('imported_pages', 'Read', 'Worker', 'Inspect the fetched source version and title.', {page_id:P, version:'7', title:'Updated title'}),
      S('document_versions', 'Update', 'Worker', 'The hash matches; refresh the title only.', {page_id:P, version:'7', source_hash:'8f4c' + '0'.repeat(60), active:'true'}, {title:['On-call guide','Updated title']}),
      S('document_chunks', 'Unchanged', 'Worker', 'No chunk query or rebuild occurs because the existing version is already active.')
    ]),
    F('Pages and indexing', 'Import a newer page version', 'A newer Confluence version is staged and replaces the active search version.', [
      S('imported_pages', 'Update', 'Worker', 'Update the retained source page.', {page_id:P, version:'7'}, {version:['7','8'], title:['On-call guide','On-call guide v2'], body_cipher:['old ciphertext','new ciphertext']}),
      S('document_versions', 'Insert', 'Worker', 'Create a version keyed by page and source version.', {}, {id:[E,V], page_id:[E,P], version:[E,'8'], source_hash:[E,'9a2d' + '0'.repeat(60)]}),
      S('document_chunks', 'Insert', 'Worker', 'Build and embed replacement chunks before activation.', {}, {document_version_id:[E,V], ordinal:[E,'0'], embedding_model:[E,'local-hash-384-v1'], active:[E,'false']}),
      S('document_versions', 'Update', 'Worker', 'Switch the active version in the same import transaction.', {}, {active:['old true, new false','old false, new true']})
    ]),
    F('Pages and indexing', 'Remove a missing source page', 'Only a fully successful scan tombstones pages absent from the observed outcomes.', [
      S('import_page_outcomes', 'Read', 'Worker', 'Confirm page 98765 was not observed in this complete scan.', {run_id:R, page_id:'no row for 98765'}),
      S('removed_pages', 'Insert', 'Worker', 'Tombstone the missing page so retrieval excludes it immediately.', {}, {connection_id:[E,C], page_id:[E,P], removed_at:[E,'now']}),
      S('imported_pages', 'Delete', 'Worker', 'Delete the source row; indexed versions and chunks cascade.', {page_id:P}, {page_id:[P,'deleted']}),
      S('evaluation_captures', 'Delete', 'Worker', 'Purge captures that may contain the removed source text.', {tenant_id:W}, {id:['matching capture','deleted']})
    ]),
    F('Pages and indexing', 'Restore a page that returns', 'A later fetch removes the tombstone and makes the new source version searchable.', [
      S('imported_pages', 'Insert', 'Worker', 'Save the returned page.', {}, {page_id:[E,P], version:[E,'9']}),
      S('document_versions', 'Insert', 'Worker', 'Create the returned version.', {}, {page_id:[E,P], version:[E,'9'], active:[E,'false']}),
      S('document_chunks', 'Insert', 'Worker', 'Create and activate its chunks.', {}, {document_version_id:[E,V], active:[E,'true']}),
      S('removed_pages', 'Delete', 'Worker', 'Clear the tombstone after successful import.', {page_id:P}, {page_id:[P,'deleted']})
    ]),
    F('Pages and indexing', 'Complete a successful full scan', 'The worker checkpoints completion, creates a recurring schedule, and closes the job.', [
      S('import_page_outcomes', 'Read', 'Worker', 'Count imported and failed pages.', {run_id:R, status:'imported'}),
      S('sync_schedules', 'Insert or update', 'Worker', 'Save spaces and the next due time.', {}, {connection_id:[E,C], space_ids:[E,'["123"]'], next_run_at:[E,'now + 30 minutes']}),
      S('import_runs', 'Update', 'Worker', 'Mark the run complete and publish counts.', {}, {status:['running','completed'], pages_imported:['0','42'], pages_failed:['0','0']}),
      S('jobs', 'Update', 'Worker', 'Close the queue item.', {}, {status:['running','done'], lease_until:['future time','NULL']})
    ]),
    F('Search and chat', 'Run lexical search', 'A viewer query searches generated English terms in active chunks.', [
      S('document_chunks', 'Read', 'Application server', 'Use the GIN full-text index on search_vector.', {search_vector:'"on" "call"', active:'true'}),
      S('document_versions', 'Read', 'Application server', 'Require the active source version and obtain page metadata.', {id:V, active:'true', title:'On-call guide'}),
      S('connections', 'Read', 'Application server', 'Require an active Confluence grant.', {id:C, grant_status:'active'}),
      S('imported_pages', 'Read', 'Application server', 'Join current source-page metadata.', {page_id:P, source_modified_at:'2026-11-20T12:00:00Z'})
    ]),
    F('Search and chat', 'Run semantic vector search', 'The application hashes the question with the same local embedding model and compares vectors.', [
      S('document_chunks', 'Read', 'Application server', 'Compare the query vector using cosine distance and the HNSW index.', {embedding_model:'local-hash-384-v1', embedding:'[0, 0.577, …]', active:'true'}),
      S('document_versions', 'Read', 'Application server', 'Read the current page and title.', {id:V, active:'true', page_id:P}),
      S('connections', 'Read', 'Application server', 'Exclude invalid grants.', {id:C, grant_status:'active'})
    ]),
    F('Search and chat', 'Suppress a removed page', 'A tombstone blocks an otherwise active chunk from retrieval.', [
      S('document_chunks', 'Read', 'Application server', 'Consider an active chunk candidate.', {document_version_id:V, active:'true'}),
      S('document_versions', 'Read', 'Application server', 'Resolve its source page.', {page_id:P, connection_id:C}),
      S('removed_pages', 'Read', 'Application server', 'The matching tombstone causes this candidate to be excluded.', {page_id:P, connection_id:C, removed_at:'2026-11-21T09:00:00Z'})
    ]),
    F('Search and chat', 'Check viewer source access', 'Before returning text, the application checks the viewer grant and asks Atlassian whether the page is current.', [
      S('document_versions', 'Read', 'Application server', 'Check active page/version.', {page_id:P, version:'7', active:'true'}),
      S('connections', 'Read', 'Application server', 'Find the viewer-owned active grant and decrypt its token.', {user_id:U, cloud_id:'cloud-7', grant_status:'active'}),
      S('removed_pages', 'Read', 'Application server', 'Reject a locally tombstoned page.', {page_id:'no tombstone for 98765'}),
      S('imported_pages', 'Read', 'Application server', 'Use current page metadata after live Atlassian access succeeds.', {page_id:P, version:'7'})
    ]),
    F('Search and chat', 'Answer a first chat question', 'The server creates a viewer-owned thread, retrieves evidence, then saves answer and citations.', [
      S('conversations', 'Insert', 'Application server', 'Create the new thread.', {}, {id:[E,Q], tenant_id:[E,W], user_id:[E,U]}),
      S('document_chunks', 'Read', 'Application server', 'Select authorized evidence for the model context.', {content:'Escalate incidents…', active:'true'}),
      S('conversation_turns', 'Insert', 'Application server', 'Save the question, grounded answer, and citations.', {}, {conversation_id:[E,Q], question:[E,'How do we escalate?'], answer:[E,'Follow the on-call guide [S1].'], status:[E,'answered'], citations:[E,'[{"page_id":"98765"}]']})
    ]),
    F('Search and chat', 'Answer a follow-up question', 'Recent questions supply bounded context; the new answer is stored in the same thread.', [
      S('conversations', 'Read', 'Application server', 'Verify the viewer owns the thread.', {id:Q, user_id:U}),
      S('conversation_turns', 'Read', 'Application server', 'Load up to 20 recent questions as conversational context.', {conversation_id:Q, question:'How do we escalate?'}),
      S('document_chunks', 'Read', 'Application server', 'Retrieve fresh authorized evidence for the new question.', {content:'Escalate incidents…', active:'true'}),
      S('conversation_turns', 'Insert', 'Application server', 'Append the follow-up answer.', {}, {conversation_id:[E,Q], question:[E,'Who is on call?'], answer:[E,'See the rotation [S1].']})
    ]),
    F('Search and chat', 'Recheck chat history citations', 'History does not expose an old answer when its cited source is no longer accessible.', [
      S('conversation_turns', 'Read', 'Application server', 'Load prior answer and cited page/version.', {conversation_id:Q, citations:'page 98765, version 7'}),
      S('document_versions', 'Read', 'Application server', 'Require the cited version to remain active.', {page_id:P, version:'7', active:'true'}),
      S('connections', 'Read', 'Application server', 'Require a valid viewer grant and live source access.', {user_id:U, grant_status:'active'}),
      S('removed_pages', 'Read', 'Application server', 'Reject a tombstoned page; response redacts answer and citations.', {page_id:'no tombstone for 98765'})
    ]),
    F('Evaluation', 'Capture an answer trace', 'An eligible answer stores time limited evidence for offline evaluation.', [
      S('conversation_turns', 'Insert', 'Application server', 'Persist the answered turn first.', {}, {conversation_id:[E,Q], status:[E,'answered'], citations:[E,'[S1]']}),
      S('document_versions', 'Read', 'Application server', 'Lock selected active source versions while capture commits.', {page_id:P, version:'7', active:'true'}),
      S('connections', 'Read', 'Application server', 'Require the source grant to remain active.', {id:C, grant_status:'active'}),
      S('evaluation_captures', 'Insert', 'Application server', 'Save the structured trace with a retention deadline.', {}, {tenant_id:[E,W], viewer_id:[E,U], conversation_id:[E,Q], trace_id:[E,'trace-42'], payload:[E,'{"selected":[{"page_id":"98765"}]}'], expires_at:[E,'now + retention days']})
    ]),
    F('Evaluation', 'Export captures for evaluation', 'An operator exports unexpired captures for one tenant and time window.', [
      S('evaluation_captures', 'Read', 'Operator CLI', 'Select tenant-scoped payloads created since the requested time.', {tenant_id:W, created_at:'after 2026-11-01', expires_at:'future', payload:'structured answer trace'})
    ]),
    F('Evaluation', 'Purge expired captures', 'The worker removes captures past their retention deadline.', [
      S('evaluation_captures', 'Delete', 'Worker', 'Delete rows whose expiry is at or before now.', {expires_at:'past due'}, {id:['expired capture','deleted']})
    ]),
    F('Operations', 'Run a queue probe', 'A small probe job verifies that the queue worker can claim and finish work.', [
      S('jobs', 'Insert', 'Operator or application', 'Queue an idempotent probe.', {}, {kind:[E,'probe'], job_key:[E,'health-check'], status:[E,'pending']}),
      S('jobs', 'Update', 'Worker', 'Claim the probe.', {kind:'probe'}, {status:['pending','running'], attempts:['0','1']}),
      S('jobs', 'Update', 'Worker', 'Complete it without an import run.', {}, {status:['running','done'], lease_until:['future time','NULL']})
    ])
  ];

  // The story describes the real runtime path; the values above are illustrative snapshots.
  // A step may be a read or an in-memory/external operation, with no database mutation.
  const depth = {
    'Create a local account': {
      story: {trigger:'A person submits an email and password to register.', process:'The application hashes the password, creates an identity and a private workspace, grants owner membership, then issues a browser session. These related rows establish the tenant boundary before any tenant data is created.', outcome:'The browser receives a random session cookie; the database retains only its SHA-256 hash and expiry.', boundaries:'The example UUIDs and email are illustrative. Password plaintext and the raw cookie are never written to these tables.'},
      steps:[
        'The application checks the submitted identity and stores a password verifier, which is used on later sign-in. The shown hash is a placeholder for a real scrypt result.',
        'This workspace ID becomes the tenant key used by membership and tenant-owned rows. A new account receives its own workspace at registration.',
        'The composite membership links the new user and workspace and grants owner-only actions such as connecting sites and starting imports. Authorization uses this row, not an owner flag on users.',
        'The server creates the cookie value in memory, hashes it, and gives the raw value only to the browser. Subsequent requests hash the cookie and look up this row until expiry.'
      ], memory:{0:'Password hashing happens in the application process before the INSERT.',3:'The raw session token is returned as a browser cookie; only its digest is persisted.'}
    },
    'Authenticate a request': {
      story:{trigger:'A browser calls a protected route with its session cookie.',process:'The application hashes the cookie, finds the live session, and resolves the account and workspace. It checks membership for the session workspace before allowing tenant-scoped work.',outcome:'The request receives a user ID, tenant ID, and role for downstream permission and row-security checks.',boundaries:'This path reads existing rows and normally changes no database fields. An expired, missing, or unauthorized session stops the request.'},
      steps:[
        'The cookie itself is never used as a database lookup key; its hash is. The expiry and associated user/workspace IDs make this a bounded authorization credential.',
        'The session’s user ID identifies the local account. Its email may be used for display or account operations, while the password verifier is not needed for each request.',
        'The workspace gives subsequent queries their tenant boundary. The session cannot select an arbitrary other workspace merely by changing a request parameter.',
        'A matching membership proves this user belongs to that workspace and supplies their role. Owner-only routes reject a member here before performing a write.'
      ], memory:{0:'SHA-256 of the incoming cookie is computed in memory before the session query.'}
    },
    'Create a tenant note': {
      story:{trigger:'A signed-in member submits a title and body for a note.',process:'The application resolves the session’s workspace and inserts the note with that workspace as tenant_id. Database row-level security also constrains which tenant rows the request can access.',outcome:'The note belongs to one workspace and can be retrieved only in that tenant context.',boundaries:'This is a small example of the tenant model; no worker or Confluence call participates.'},
      steps:[
        'The session’s workspace ID is the source of the tenant assignment, rather than a client-supplied cross-tenant ID. Reading it does not renew or otherwise update the session.',
        'The server writes the note content and tenant ID together. The tenant ID is then used for filtering and row-level security on later reads and writes.'
      ]
    },
    'Start Atlassian authorization': {
      story:{trigger:'A workspace owner chooses to connect Confluence.',process:'The application checks owner membership, creates a random OAuth state value, stores its digest with a ten-minute deadline, and redirects the browser to Atlassian. The state associates the later callback with this owner and workspace.',outcome:'There is a short-lived pending authorization attempt, but no permanent connection or Atlassian grant yet.',boundaries:'The raw state travels through the browser and OAuth redirect; only its hash is stored. A non-owner cannot initiate the connection.'},
      steps:[
        'This role check protects the workspace-wide integration operation. Reading the membership changes no role or user data.',
        'The state hash, tenant, user, product, and deadline form a one-time callback binding. A callback with the wrong, expired, or already-consumed state cannot become a grant.'
      ], memory:{1:'A cryptographically random state is generated and included in the Atlassian authorization URL.'}
    },
    'Exchange OAuth callback': {
      story:{trigger:'Atlassian redirects the browser back with an authorization code and state.',process:'The server hashes and consumes the matching state once, exchanges the code with Atlassian, encrypts the returned credentials, and obtains the authorized resources. It keeps this material on the temporary attempt until the owner selects a site.',outcome:'The attempt becomes a one-time site-selection session with encrypted credentials and resource metadata.',boundaries:'A reused or expired state is rejected. The external token exchange and resource fetch are API calls; their plaintext results exist only briefly in application memory.'},
      steps:[
        'The update is an atomic replay guard: only an unconsumed, unexpired matching attempt can advance. This prevents a second callback from reusing the authorization code path.',
        'The server encrypts access and refresh tokens before writing them, and stores a digest for the next selection token. The resources identify sites available to this grant; they are not yet permanent workspace connections.'
      ], memory:{0:'The callback state is hashed in memory for comparison.',1:'The authorization code is exchanged at Atlassian; returned tokens are encrypted before storage.'}
    },
    'Select an Atlassian site': {
      story:{trigger:'The owner chooses one authorized Confluence site from the callback result.',process:'The server validates the one-time selection token, checks the grant’s live accessible resources, and upserts a connection for the chosen cloud ID. It then removes the temporary OAuth attempt.',outcome:'Imports and permission checks can use the selected encrypted grant as a durable connection.',boundaries:'The selected cloud ID must still be authorized by Atlassian. Other resources in the attempt do not automatically become connections.'},
      steps:[
        'The server reads the pending attempt and checks selection expiry and resource membership. It also revalidates resources against Atlassian, so a stale list cannot authorize an unavailable site.',
        'The connection records tenant, owner, product/site identity, encrypted credentials, expiry, and active grant status. Its unique key avoids duplicate connections for the same owner, product, and cloud ID.',
        'The selection token is consumed by deleting the temporary attempt. Its credentials now live in the connection row, so the attempt is no longer needed.'
      ], memory:{0:'Atlassian accessible-resources is called before accepting the selected cloud ID.'}
    },
    'Refresh an expired grant': {
      story:{trigger:'An import or viewer access check finds an access token near or past expiry.',process:'The caller reads the connection and decrypts its refresh token, then the refresh helper exchanges it with Atlassian. The returned access and refresh tokens are encrypted and saved with their new expiry.',outcome:'The same connection stays active with rotated credentials; the work that needed the grant can continue.',boundaries:'The caller may be the application server or worker. An invalid refresh is handled by the separate revoked-grant path.'},
      steps:[
        'The expiry decides whether refresh is needed, and the encrypted refresh token is the credential used for exchange. A read alone does not alter the grant or its source data.',
        'Both token ciphertexts and expiry are replaced together so later work uses the newly issued pair. The grant status remains active after a successful exchange.'
      ], memory:{0:'The refresh token is decrypted only in the process performing the Atlassian call.',1:'The token refresh request and encryption happen outside the database.'}
    },
    'Invalidate a revoked grant': {
      story:{trigger:'Atlassian rejects the grant or token refresh cannot recover it.',process:'The server or worker marks the connection invalid and deactivates chunks and versions belonging to that connection. Retrieval also requires an active grant, providing a second exclusion check.',outcome:'Previously indexed text from this site stops appearing as usable evidence until the owner reconnects or the grant is restored.',boundaries:'This does not delete the retained encrypted source rows. The example 401/403 describes external failure, while the database updates are local quarantine actions.'},
      steps:[
        'The invalid status records that the stored credential cannot currently authorize source access. Import and retrieval paths filter active grants, so this status immediately matters beyond the token itself.',
        'Chunks associated with the connection’s document versions are marked inactive. This prevents their use in lexical and vector retrieval even while their rows remain stored.',
        'The corresponding versions are made inactive as well. Both flags keep the version and chunk search state consistent for future source checks.'
      ], memory:{0:'The decision follows an Atlassian authorization or refresh failure.'}
    },
    'Disconnect a site': {
      story:{trigger:'The connection owner disconnects a Confluence site.',process:'The application closes active import work, deletes the connection, and relies on foreign-key cascades for dependent source/index rows. It also removes workspace evaluation captures because their payloads may contain text from that source.',outcome:'The grant and associated searchable evidence are removed; queued work cannot continue using it.',boundaries:'The connection must belong to the current user. Captures are purged at workspace scope rather than trying to identify only those containing one page.'},
      steps:[
        'Active runs are marked cancelled before the grant disappears. A worker checks run/claim state before later page commits, limiting work after disconnect.',
        'The paired job is marked done and its lease cleared so no worker will reclaim it. A job row may remain as queue history.',
        'The connection deletion removes credentials and cascades to source pages, versions, chunks, schedules, and related dependent data defined by the schema. The application verifies tenant context and connection ownership before this operation.',
        'Capture payloads can embed retrieved source text, so the workspace’s captures are deleted after a source disconnect. This is a privacy cleanup, not part of search indexing.'
      ]
    },
    'Queue a manual import': {
      story:{trigger:'An owner selects Confluence spaces and starts an import.',process:'The application verifies the owner’s connection and validates the selected spaces with Atlassian. It rejects overlapping active work, then creates one import run and a queue job with the same ID so progress and claim state can be joined.',outcome:'A durable pending run is ready for a worker; no pages have been fetched yet.',boundaries:'The live space validation is an external read. The run and job INSERTs happen together so a queued job always has its run.'},
      steps:[
        'The connection establishes which owner and cloud site the import may use. The server rejects inactive grants and checks the supplied spaces against live site access before queuing.',
        'The run saves the selected space IDs, status, cursor, and counters needed to resume a crawl. Its ID is the durable progress identity shown to the owner.',
        'The paired job is what workers claim; matching IDs connect queue state to import state. The unique job key prevents duplicate queue records for the same run.'
      ], memory:{0:'The selected spaces are checked through the Atlassian API before the transaction queues work.'}
    },
    'Queue a scheduled import': {
      story:{trigger:'The worker scheduler finds a sync schedule whose next_run_at is due.',process:'It joins the schedule to an active connection and avoids a second active run for the same connection. It creates a fresh run/job pair for the saved spaces and advances next_run_at by thirty minutes.',outcome:'Recurring work is queued without needing an owner to click Import again.',boundaries:'The scheduler creates one due run per pass. If a connection is inactive or an import is already active, this flow does not enqueue another run.'},
      steps:[
        'The schedule supplies the last selected spaces and due timestamp. Reading it does not itself fetch pages or change the last successful scan.',
        'The active grant check ensures the scheduler has a usable source connection. The overlapping-run guard prevents two crawls from competing over checkpoints and page outcomes.',
        'A new run starts with fresh progress and the schedule’s spaces. The prior run’s cursor is not reused for a new scheduled scan.',
        'The job makes the new run claimable by any available worker. Its ID matches the run ID for fencing and completion updates.',
        'Moving next_run_at prevents the scheduler from repeatedly enqueuing the same due event. The next crawl can still be delayed by available worker capacity.'
      ]
    },
    'Claim an import job': {
      story:{trigger:'A worker polls the durable jobs queue.',process:'The worker selects due work with row locking and SKIP LOCKED, increments attempts, and grants itself a short lease. It then reads the associated run checkpoint and connection before calling Confluence.',outcome:'One worker owns this attempt and can resume from the saved cursor.',boundaries:'The attempt number fences stale workers after a lease expires. Claiming does not itself import or index any page.'},
      steps:[
        'Row locking lets concurrent workers skip the same job rather than processing it twice. The new attempts value and lease are checked during later writes to reject a stale worker.',
        'The run’s space_index and cursor tell the worker exactly where to continue, and status becomes running. A previously rate-limited or pending run can be resumed without discarding progress.',
        'The connection provides cloud ID and encrypted credential for the site request. The worker decrypts only when making the external API call.'
      ], memory:{0:'The worker holds the claim identity and attempt number in its process.',2:'The access token is decrypted in memory for the Confluence request.'}
    },
    'Fetch a Confluence page batch': {
      story:{trigger:'A claimed worker has a run with a current space and pagination cursor.',process:'It requests that page from Confluence, parses the response, and processes each returned source page. It checkpoints the cursor and counts after successful transaction work so a later claim can resume at the next batch.',outcome:'Fetched source pages become encrypted local rows and the run advances through the selected spaces.',boundaries:'The page-list request and parsing are outside the database. A cursor changes only after the corresponding batch work commits; illustrative page counts show one possible batch.'},
      steps:[
        'The saved checkpoint is authoritative after a crash or retry. It selects the current space and optional cursor for the next external request.',
        'The token is decrypted only for the API call, and the cloud ID selects the Atlassian site. API failures route to the rate-limit or retry flows without claiming this batch complete.',
        'Each valid page is upserted by connection and page ID, with storage HTML encrypted at rest. The worker also indexes the prepared plaintext and records an outcome, represented in other flows.',
        'The cursor and counters are committed after the page work; the run may be set pending so the job can process another batch. This makes progress visible and repeatable across worker claims.'
      ], memory:{1:'The worker calls Confluence pages API and parses the returned JSON.',2:'HTML normalization and chunk preparation happen in memory before source/index writes.'}
    },
    'Resume from a saved cursor': {
      story:{trigger:'A prior batch left the run pending with cursor-2.',process:'A worker claims the next attempt, reads the saved space index and cursor, calls Confluence at that point, and advances the checkpoint after processing the returned pages.',outcome:'The crawl continues from its durable checkpoint rather than replaying earlier pages.',boundaries:'The cursor strings are illustrative. The worker still verifies the claim attempt and run status before committing.'},
      steps:[
        'The new attempt and lease establish current worker ownership. A previous worker that wakes later cannot legitimately update the same run with its old attempt.',
        'The cursor and space index identify the next API page. Reading them changes no page or progress count.',
        'The current grant is used to request the next page of results. The external response is processed before checkpoint writes.',
        'Only successfully processed work advances the cursor and imported count. A retry then starts from this newer position.'
      ], memory:{2:'Confluence pagination runs outside PostgreSQL using the stored cursor.'}
    },
    'Confluence rate limit': {
      story:{trigger:'Confluence answers a page request with HTTP 429.',process:'The worker reads Retry-After, records a rate-limited run and retry count, then returns its job to pending with a delayed available_at. The saved cursor remains at the last committed page.',outcome:'Another claim can resume when Atlassian’s requested delay has passed.',boundaries:'The example thirty-second delay is illustrative; the actual delay follows the response header or fallback policy. No fetched page is committed for the rejected request.'},
      steps:[
        'The connection identifies the site whose request was throttled. The 429 itself comes from Atlassian, not this table.',
        'The run records the temporary condition for progress reporting and retry accounting. Its cursor is deliberately retained so work restarts at the same page batch.',
        'Clearing the lease and setting available_at postpones the next worker claim. The job remains pending rather than terminally failed.'
      ], memory:{0:'The worker interprets HTTP 429 and Retry-After from the Confluence API.'}
    },
    'Transient page request failure': {
      story:{trigger:'A page request fails because of a temporary network or invalid page-list response.',process:'The worker confirms it still owns the job attempt, records a recoverable run error, and releases the job with exponential backoff. The current cursor stays unchanged.',outcome:'A later claim retries the same checkpoint, subject to the retry limit.',boundaries:'A malformed individual page is handled separately as a page outcome; this flow is for failure of the batch request itself.'},
      steps:[
        'The attempt check prevents a timed-out worker from overwriting state owned by a newer claim. This is a read and does not itself consume a retry.',
        'The run stores the error and incremented retry count so the owner can see why it paused. Pending status allows another attempt at the same cursor.',
        'The queue lease is released and available_at is moved into the future. The delay grows on repeated failures, up to the terminal retry case.'
      ], memory:{0:'The network exception or response validation failure is detected in the worker process.'}
    },
    'Exhaust import retries': {
      story:{trigger:'The next recoverable batch failure reaches the configured retry ceiling.',process:'The worker records the fifth failure and marks the import run failed. It marks the paired job failed and clears the lease, so polling workers no longer claim it.',outcome:'The owner sees a terminal failure and can explicitly restart the run.',boundaries:'Previously committed source pages and checkpoint data remain available; failure does not roll back earlier successful batches.'},
      steps:[
        'The retry count and last_error explain why the crawl stopped. The saved spaces and cursor remain in the run for inspection and a later explicit retry.',
        'Failed queue status removes the job from normal claim eligibility. Clearing the lease ensures no worker is still treated as its owner.'
      ]
    },
    'Cancel an active import': {
      story:{trigger:'The workspace owner cancels a pending or running import.',process:'The application marks the run cancelled and completes its paired job. Workers check claim/run state before committing later work, so cancellation stops further progress.',outcome:'The run remains as cancelled history; source pages already committed before cancellation stay present.',boundaries:'An in-flight external API call may still return, but it cannot assume its earlier claim remains valid.'},
      steps:[
        'Cancelled status is the durable instruction to stop processing this run. The row still retains counts and checkpoint for visibility.',
        'Marking the job done prevents further queue claims and clears any lease. This job closure is separate from deleting the run or its earlier page outcomes.'
      ]
    },
    'Retry a failed import': {
      story:{trigger:'The owner chooses Retry for a failed, partial, or cancelled import.',process:'The application resets run progress to the beginning of the selected spaces and makes its paired job pending immediately. The worker then performs a new scan under the same run identity.',outcome:'The import is claimable again with cleared error and retry counter.',boundaries:'The example status starts at failed; the runtime also accepts partial and cancelled runs. Existing imported source rows are updated or skipped by version/hash checks during the new scan.'},
      steps:[
        'Clearing space_index, cursor, and error ensures the retry is a full rescan rather than another request at an inconsistent checkpoint. Existing run ID and chosen spaces are retained.',
        'The job becomes due now and loses any previous lease. The next worker claim increments attempts, so stale claims remain fenced.'
      ]
    },
    'Store a new source page': {
      story:{trigger:'A successful Confluence page-list response contains a valid page.',process:'The worker prepares the returned HTML in memory, stores the original storage body encrypted, and records the per-page outcome for the current run. Indexing of the prepared text follows in the same page-processing path.',outcome:'The application retains a source snapshot and knows this page was seen in this scan.',boundaries:'The plaintext is never stored in imported_pages.body_cipher. The page outcome distinguishes this page from absent pages during a complete scan.'},
      steps:[
        'The active connection gives the source page its owner and site context. The worker cannot attach a page to an unrelated or revoked grant.',
        'The row stores stable page identity, space, source version, title, modification time, and encrypted HTML. A later fetch can update this row while indexed versions preserve retrieval history.',
        'The run/page outcome marks the page observed and imported. Full-scan removal logic uses these outcomes to avoid deleting pages that were actually returned.'
      ], memory:{1:'The Confluence JSON and storage HTML are parsed and encrypted in the worker process.'}
    },
    'Reject a malformed page': {
      story:{trigger:'A page in an otherwise usable batch lacks required content or has unsupported malformed data.',process:'The worker catches the per-page preparation error, writes a failed outcome and increments the run’s failed count, then continues with other pages. The resulting scan can finish as partial.',outcome:'Operators can identify the page that failed while healthy pages in the batch still progress.',boundaries:'No replacement chunks are published for the malformed page. This is different from a failed page-list request, which retries the whole batch.'},
      steps:[
        'The failure outcome retains page ID, run ID, status, and error for diagnosis. It also marks the page as observed, protecting it from absent-page deletion in this scan.',
        'The failed count rises and the final run status reflects partial success when processing finishes. The shown status transition represents the resulting state, not necessarily a change made at the exact same line as the counter.'
      ], memory:{0:'HTML parsing and validation fail in memory before a new searchable version is committed.'}
    },
    'Normalize a page for indexing': {
      story:{trigger:'The worker receives storage HTML for a valid Confluence page.',process:'It parses blocks and headings, builds readable normalized text, and hashes the original source HTML. It saves the source body encrypted and stages a document version containing the normalized text and digest.',outcome:'A version has a stable source fingerprint and text for later chunking and retrieval.',boundaries:'Normalization is CPU work in the worker, not a database procedure. The source_hash tracks original HTML, so an unchanged digest can skip chunk rebuilding.'},
      steps:[
        'The source row retains the encrypted original content for future inspection and source metadata. The current fetched plaintext is already in memory, so indexing need not decrypt the just-written row.',
        'The version row records the prepared text and SHA-256 source digest. It remains inactive while chunks are inserted, preventing retrieval from seeing an incomplete version.'
      ], memory:{0:'The worker parses storage HTML into structured blocks and plain text before writing.',1:'SHA-256 is computed from the source storage HTML, not from the normalized text.'}
    },
    'Split normalized text into chunks': {
      story:{trigger:'A prepared page has normalized text and block structure.',process:'The worker creates a version and splits headings and paragraphs into ordered chunks in memory, preserving source offsets and heading paths. It inserts those spans as child rows of the version.',outcome:'Retrieval can return focused passages and cite their location inside the page.',boundaries:'Chunk boundaries depend on the parser and token budget; the displayed one-chunk example is illustrative. The new rows remain inactive until publication.'},
      steps:[
        'The version ID groups all chunks produced from one source version. The full normalized text remains available for diagnostics and exact source context.',
        'Each chunk stores its order, heading context, offsets, content, and token count. Those fields let search rank a small passage and explain where its citation came from.'
      ], memory:{1:'Block-aware splitting and token counting happen in the worker before the chunk INSERT.'}
    },
    'Compute a chunk embedding': {
      story:{trigger:'The worker has split a valid page into text chunks.',process:'For every chunk, a local deterministic word-hashing function creates a 384-dimensional vector. The worker inserts the vector, model ID, and passage text with its document version.',outcome:'The same chunk is available for vector similarity and lexical search after activation.',boundaries:'This application does not call an external embedding service for this path. The sample vector is schematic; actual dimensions and values come from the local algorithm.'},
      steps:[
        'The encrypted source row preserves the fetched HTML while its plaintext is held temporarily for transformation. This write is not itself the vector computation.',
        'The version binds all vectors to a particular page revision, so a later revision can replace the active evidence without mixing chunks.',
        'The local embed function hashes words into a normalized 384-dimensional vector, which is stored with embedding_model. Search later embeds questions with the same model before comparing vectors.'
      ], memory:{0:'The source HTML is processed in worker memory.',2:'`embed(chunk text)` is a deterministic local CPU computation; no model API request occurs.'}
    },
    'Publish a new document version': {
      story:{trigger:'All chunks for a replacement page version have been inserted successfully.',process:'Inside the import transaction, the worker deactivates old chunks and their version, then activates the staged chunks and version. Queries require active flags, so users see one complete published revision.',outcome:'Search moves from the old passage set to the new one atomically at commit.',boundaries:'An exception before commit rolls the transaction back. Old rows remain stored for history, but their active=false state excludes them from retrieval.'},
      steps:[
        'Turning old chunks off first removes them from active search eligibility. They stay as rows rather than being overwritten by new passage text.',
        'The old version flag agrees with its chunks and is checked by retrieval joins. A stale citation to this version can then be rejected.',
        'The newly built chunks become eligible only after their content and vectors exist. Their parent version is activated in the same transaction.',
        'Activating the new version publishes its page metadata and all child chunks together at commit. No reader should observe the intermediate sequence as separate committed states.'
      ]
    },
    'Skip unchanged source content': {
      story:{trigger:'A fetched page has the same source version and HTML digest as its active indexed version.',process:'The worker upserts the source metadata, compares the prepared hash with the active document version, and may refresh the version title. It returns without rebuilding or querying chunks.',outcome:'The existing searchable passages and embeddings remain unchanged, saving processing and writes.',boundaries:'This shortcut applies only when both version/hash match and the existing version is active. A changed HTML digest triggers reindexing even if the source version string is unchanged.'},
      steps:[
        'The source page provides current version and title metadata for the comparison. Fetching it from Confluence happened before this local check.',
        'The worker checks page ID, source version, digest, and active state, then updates title if needed. This keeps visible metadata current without regenerating text vectors.',
        'The chunk set is untouched: there is no chunk SELECT, INSERT, or UPDATE on this shortcut. Existing active chunks continue serving retrieval.'
      ], memory:{1:'The HTML digest was computed from the current fetch in memory before comparison.',2:'The worker returns from indexing without calling the chunk builder or embed function.'}
    },
    'Import a newer page version': {
      story:{trigger:'Confluence returns a page whose source version or HTML digest differs from the indexed active version.',process:'The worker updates the retained source snapshot, stages a document version, normalizes and embeds new chunks, then switches active flags in the same transaction. Old versions stay stored but cease to be active evidence.',outcome:'Search and citations point to the newly imported content after commit.',boundaries:'A version number alone is not the only signal: the source digest detects changed HTML. The example shows a new version 8 and one replacement chunk, while real pages can create many chunks.'},
      steps:[
        'The source row now reflects the latest returned title, version, modification time, and encrypted body. This preserves what Confluence returned even before search publication.',
        'The version row stores the new revision identity and digest, initially inactive. Existing versions are not overwritten for a distinct source version.',
        'The worker builds passages and local embeddings from the new plaintext, then inserts them inactive. Each chunk belongs to the new version ID and can be activated as a group.',
        'The publication logic deactivates old chunks/version and activates new chunks/version before commit. The illustrated version flag summarizes that grouped change; chunk active flags change too.'
      ], memory:{2:'Normalization, chunking, and local embedding occur before the new chunk rows are inserted.'}
    },
    'Remove a missing source page': {
      story:{trigger:'A fully successful scan finishes without seeing a page that was previously imported.',process:'The worker compares prior imported pages with outcomes from the completed run, inserts a tombstone, and deletes the source page. Foreign-key cascades remove indexed versions and chunks; workspace captures are purged if source deletion occurred.',outcome:'The absent page immediately stops contributing search evidence and old captured source text is removed.',boundaries:'Partial or failed scans cannot prove absence, so they do not perform this removal. Tombstone checks also protect retrieval during transitions.'},
      steps:[
        'The absence check compares a formerly imported page with this run’s observed outcomes. A page marked failed is still observed and must not be mistaken for deleted upstream.',
        'The tombstone records that this connection/page should be excluded from retrieval. It is a guard while source and index rows are removed or before a later restoration.',
        'Deleting the imported page cascades through its version and chunk children under the schema’s foreign keys. The source ciphertext and searchable passages are removed together.',
        'A capture may include extracted passage text, so tenant captures are purged after source removal. This avoids keeping evaluation copies of deleted source content.'
      ]
    },
    'Restore a page that returns': {
      story:{trigger:'A later complete fetch includes a page previously tombstoned as missing.',process:'The worker stores the returned source, creates a new indexed version and chunks, then deletes the matching tombstone as part of successful page processing. Publication makes the current version searchable again.',outcome:'The page can reappear in authorized search results and citations.',boundaries:'The source must pass normal validation and indexing; simply seeing its ID does not bypass preparation or live permission checks.'},
      steps:[
        'The returned page is stored with its current source version and encrypted body. It replaces the absence state with a real source snapshot.',
        'A new version binds the returned text to its revision and starts inactive. It will become active only after all chunks are ready.',
        'Chunks carry content, search text, and local embeddings; publication activates them with their version. The example shows active=true as the final state.',
        'The tombstone is removed only after successful import work. Retrieval can then consider the page again, subject to active-grant and live viewer-access checks.'
      ], memory:{1:'The worker normalizes and chunks the returned HTML before writing the version and chunks.'}
    },
    'Complete a successful full scan': {
      story:{trigger:'The worker reaches the end of every selected space without page or batch failures.',process:'It uses per-page outcomes to finalize counts and absent-page reconciliation, saves the spaces for recurring sync, marks the run completed, and closes the queue job.',outcome:'The owner sees completed progress and the scheduler has a next due time for this connection.',boundaries:'A partial scan gets a different terminal status and cannot safely remove unseen pages. The 42-page count here is illustrative.'},
      steps:[
        'Outcomes are the durable record of pages observed and their status in this run. They support final counts and distinguish missing pages from failed individual pages.',
        'The schedule retains the selected space IDs and next due time for future runs. Upsert updates an existing schedule rather than creating duplicates for the same connection.',
        'Completed status and final counts make the run’s result visible to UI and operational queries. Its cursor and run history remain available for inspection.',
        'The job becomes done and its lease is cleared, so workers stop claiming this run. Closing the job is separate from keeping the completed run as history.'
      ]
    },
    'Run lexical search': {
      story:{trigger:'A viewer asks a question and retrieval needs relevant source passages.',process:'PostgreSQL matches English full-text terms against generated chunk search_vector values, joining only active chunks, active versions, active grants, and current source metadata. The application later combines lexical hits with vector hits and checks viewer access.',outcome:'A ranked candidate set is available for authorized answer construction.',boundaries:'These steps are reads; the search does not update source tables. Candidate status alone is insufficient to show text to a viewer until live source access succeeds.'},
      steps:[
        'The generated tsvector and GIN index make keyword matching efficient for active passage rows. The search terms are derived from the question in the query, not persisted as new chunk values.',
        'The version join supplies page identity and title and rejects inactive revisions. This prevents an old chunk from leaking into a current answer after reindexing.',
        'The source connection must still be active; invalid or disconnected grants cannot produce usable candidates. Its tenant context is also part of the SQL filter.',
        'Current imported-page metadata accompanies hits for display and citation. It is read from the source snapshot and not rewritten by search.'
      ], memory:{0:'The application builds a full-text query from the viewer question; ranking/fusion occurs after SQL returns candidates.'}
    },
    'Run semantic vector search': {
      story:{trigger:'The same viewer question is also searched by passage similarity.',process:'The application creates a local 384-dimensional hash embedding for the question and asks PostgreSQL for nearby active chunk vectors with the matching model ID. Active version and grant joins narrow the candidates.',outcome:'Vector candidates complement lexical hits before in-memory fusion and reranking.',boundaries:'No external embedding provider is called and no query vector is stored. A vector hit still needs live viewer access before its text may be used.'},
      steps:[
        'Cosine distance compares the question vector with stored passage vectors, and HNSW supports nearest-neighbor lookup. The model ID prevents comparing incompatible vector schemes.',
        'The active version join gives the page identity and excludes superseded revisions. It also contributes metadata used for citation construction.',
        'An active grant is required for the source site. A revoked connection excludes its vectors even if a chunk flag had not yet been updated.'
      ], memory:{0:'`embed(question)` runs locally; the application then fuses lexical and vector rankings in memory.'}
    },
    'Suppress a removed page': {
      story:{trigger:'Search finds a chunk whose source page has a removal tombstone.',process:'The query resolves the chunk’s source page and anti-joins removed_pages. A matching connection/page tombstone causes the candidate to be discarded before evidence is returned.',outcome:'The removed page contributes no answer text even if an index row is still present during cleanup.',boundaries:'This is a read-time safeguard. It does not delete or update the chunk in response to the query.'},
      steps:[
        'The active chunk may appear promising by text or vector similarity. Its existence alone does not make it usable evidence.',
        'The version resolves the source connection and page ID needed for the removal check. Version activity is separately required by retrieval.',
        'A matching tombstone excludes this result. Its timestamp records removal, but the exclusion depends on the matching key rather than age.'
      ]
    },
    'Check viewer source access': {
      story:{trigger:'A retrieved candidate is about to be shown or included in an answer.',process:'The application checks that its version is current, finds a viewer-owned active grant for the same cloud site, rejects local tombstones, and calls Confluence to verify that this viewer can still access the page. Only authorized current pages proceed.',outcome:'The answer context contains source text the viewer is allowed to see now.',boundaries:'Live Atlassian permission can change independently of the index. A worker’s grant does not substitute for the viewer’s own grant.'},
      steps:[
        'The active version check ties the candidate to the currently published page revision. A stale version fails even if its passage row remains stored.',
        'The viewer’s own active grant supplies a token for live permission validation. An expired token may be refreshed before the API call.',
        'A local removal tombstone vetoes the page without relying only on an upstream response. This read does not clear the tombstone.',
        'After successful live access, current page metadata can label the citation and answer context. A denied API response prevents its content from being returned.'
      ], memory:{1:'The viewer token is decrypted or refreshed for the Confluence check.',3:'The application calls Confluence to confirm current page access before exposing text.'}
    },
    'Answer a first chat question': {
      story:{trigger:'A viewer sends a question without an existing conversation ID.',process:'The application creates a viewer-owned thread, retrieves and permission-checks current chunks, builds grounded context, calls the answer provider, and saves a turn with status and citations. The table trail shows persistence around a larger in-memory and external answer process.',outcome:'The viewer receives an answer tied to a durable conversation and source citations when evidence is sufficient.',boundaries:'Provider failure or insufficient evidence produces a different turn status and answer shape. The example assumes an answered result and illustrates values only.'},
      steps:[
        'The thread is scoped to both workspace and viewer. Later questions must prove ownership before reusing its ID.',
        'Candidate chunks are searched and filtered by active state, grant, tombstone, and live viewer access before their text enters the prompt. Reading them does not alter index rows.',
        'The saved turn records the user question, generated response, outcome status, and citations for history. The answer provider’s intermediate prompt and ranking are not separate database steps here.'
      ], memory:{1:'Retrieval fuses and reranks candidates, checks Confluence access, and prepares a bounded context.',2:'The answer provider generates text outside the database before the turn INSERT.'}
    },
    'Answer a follow-up question': {
      story:{trigger:'A viewer asks another question in an existing conversation.',process:'The application verifies thread ownership and loads a bounded set of prior questions, then retrieves fresh authorized evidence for the new question. It sends context to the answer provider and appends a new turn.',outcome:'The thread grows by one persisted question/answer, with evidence checked for this request.',boundaries:'Old answer text is not automatically treated as current source evidence. The saved history supplies conversational context, while source access is rechecked.'},
      steps:[
        'The conversation belongs to the current viewer and workspace; another user cannot append to it by guessing its ID. This read does not modify the thread.',
        'Up to twenty recent questions help interpret pronouns and follow-ups. The bounded window limits context size and does not rewrite prior turns.',
        'Retrieval runs again against currently active, permission-checked source passages. A formerly useful page may be unavailable now and excluded.',
        'The new turn records the follow-up and result under the same conversation. Its answer and citations reflect this request’s evidence, not a copied previous answer.'
      ], memory:{2:'Question reformulation, candidate fusion, live access checks, and answer generation occur outside the database.'}
    },
    'Recheck chat history citations': {
      story:{trigger:'A viewer opens prior chat turns that may cite Confluence pages.',process:'The application reads the saved turn, resolves each cited page/version, and checks active source state, viewer grant, tombstones, and live Confluence access. If a citation is no longer authorized, it redacts the old answer and citations in the response.',outcome:'History does not reveal source-derived text after access is lost or a source is removed.',boundaries:'Redaction is computed for the response; the historical turn row is not necessarily overwritten. The same stored answer may become visible again only if authorization conditions allow it.'},
      steps:[
        'The turn contains the old answer and citation references, which trigger revalidation. Merely reading that stored text does not authorize returning it to the viewer.',
        'The cited version must remain active and match the referenced page/version. Reindexing to a newer version can make the old citation stale.',
        'A viewer-owned active connection and successful live page request are required. An owner or worker grant alone cannot authorize this viewer’s history.',
        'A tombstone rejects locally removed content. The server replaces sensitive answer and citation fields in the response when any required source check fails.'
      ], memory:{2:'The server calls Confluence for current viewer access.',3:'Response redaction occurs in application memory; this flow does not UPDATE conversation_turns.'}
    },
    'Capture an answer trace': {
      story:{trigger:'An eligible answered chat turn is selected for offline evaluation capture.',process:'The application saves the turn, checks and locks the active selected source versions, verifies active grants, and writes a structured trace with an expiry. The trace can contain question, retrieval, citation, and answer details for later quality analysis.',outcome:'A tenant-scoped, time-limited evaluation artifact is available for export.',boundaries:'Capture is conditional; not every turn creates one. Source validity is checked at commit so removed or revoked evidence cannot be captured as current.'},
      steps:[
        'The answered turn is the durable user-facing result to which the trace relates. Its status and citations provide references for evaluation.',
        'Locking selected active versions prevents a concurrent source replacement or deletion from racing the capture transaction. The versions identify exactly which evidence was used.',
        'The grant check ensures selected source evidence is still tied to an active connection. An invalid grant stops a capture that would otherwise retain inaccessible text.',
        'The payload stores structured evidence and output details with tenant, viewer, conversation, trace ID, and retention deadline. Expiry enables later automated deletion.'
      ], memory:{0:'Question, retrieval, and provider details are assembled in memory before the trace is persisted.'}
    },
    'Export captures for evaluation': {
      story:{trigger:'An operator runs the evaluation export command for a tenant and time window.',process:'The CLI reads unexpired captures created since the requested cutoff and serializes their structured payloads. The export can then be evaluated offline without rerunning a user chat request.',outcome:'The operator obtains a scoped snapshot of eligible answer traces.',boundaries:'This flow is read-only in the database. The export file or stdout is outside PostgreSQL and must be handled as potentially sensitive source-derived data.'},
      steps:[
        'The tenant, creation cutoff, and retention deadline limit which payloads leave the table. Reading them does not extend expiry or change the original chat turn.'
      ], memory:{0:'The CLI formats selected rows into export output outside the database.'}
    },
    'Purge expired captures': {
      story:{trigger:'The worker’s periodic maintenance reaches the capture retention cleanup.',process:'It deletes evaluation rows whose expires_at is at or before the current time. This removes stored trace payloads after their allowed lifetime.',outcome:'Expired captured evidence no longer remains in the database or appears in future exports.',boundaries:'This targets evaluation_captures only; it does not delete conversations, turns, or source index rows.'},
      steps:[
        'The expiry predicate selects rows past retention and deletes their payloads. An unexpired capture remains available until its own deadline or another privacy purge.'
      ]
    },
    'Run a queue probe': {
      story:{trigger:'An operator or application creates a probe to check worker processing.',process:'A lightweight job enters the same durable queue as imports, a worker claims it under the normal lease/attempt rules, and the worker marks it done without contacting Confluence.',outcome:'Queue insertion, claim, and completion can be observed end to end.',boundaries:'The probe has no import_run and changes no source, index, or chat tables. Its example job key is illustrative.'},
      steps:[
        'The pending probe tests that queue writes are accepted. A stable job key supports idempotent enqueue behavior for repeated health checks.',
        'The worker exercises normal due-job selection, locking, attempt increment, and lease assignment. This verifies the claim path independently of Confluence.',
        'The probe handler completes the job and clears its lease. No page processing or indexing follows this job kind.'
      ]
    }
  };

  window.schemaFlows.forEach((flow) => {
    const detail = depth[flow.title];
    if (!detail) throw new Error(`Missing flow depth: ${flow.title}`);
    if (detail.steps.length !== flow.steps.length) throw new Error(`Flow step depth mismatch: ${flow.title}`);
    flow.story = detail.story;
    flow.steps.forEach((step, index) => {
      step.explanation += ` ${detail.steps[index]}`;
      step.inMemory = detail.memory?.[index] || '';
    });
  });
})();
