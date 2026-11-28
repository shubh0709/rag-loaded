// Question-specific context for the original five questions in flows 15–21.
(() => {
  const overrides = {
  "confluence-rate-limit": {
    "basic": [
      {
        "options": [
          "The import worker preserves the previous access token ciphertext in import_runs while delaying the current Confluence page batch.",
          "The import worker preserves the current space and pagination cursor in import_runs while delaying the current Confluence page batch.",
          "The import worker preserves the current lease and attempt number in import_runs while delaying the current Confluence page batch.",
          "The import worker preserves the last successful page response in import_runs while delaying the current Confluence page batch."
        ],
        "answer": 1
      },
      {
        "options": [
          "The owner-facing view reads connections.grant_status and access_expires_at to explain a throttle.",
          "The owner-facing view reads import_runs.status and retry_count to explain the throttled crawl.",
          "The owner-facing view reads jobs.status and lease_until as the business throttle reason.",
          "The owner-facing view reads import_runs.cursor and page counters as the throttle reason."
        ],
        "answer": 1
      },
      {
        "options": [
          "After Confluence returns 429, the worker changes jobs to keep its lease until the next page for a later claim.",
          "After Confluence returns 429, the worker changes jobs to release its lease and delay availability for a later claim.",
          "After Confluence returns 429, the worker changes jobs to insert a second job for the same run for a later claim.",
          "After Confluence returns 429, the worker changes jobs to mark it done and retain the cursor for a later claim."
        ],
        "answer": 1
      },
      {
        "options": [
          "The worker may use the document chunk ordinal to calculate jobs.available_at after the throttled request.",
          "The worker may use the page version number to calculate jobs.available_at after the throttled request.",
          "The worker may use the response Retry-After header to calculate jobs.available_at after the throttled request.",
          "The worker may use the source page modified time to calculate jobs.available_at after the throttled request."
        ],
        "answer": 2
      },
      {
        "options": [
          "The worker deletes connections after HTTP 429 because the grant is assumed revoked.",
          "The worker marks import_runs completed after HTTP 429 without fetching the delayed batch.",
          "The worker quarantines connections after HTTP 429 and hides previously indexed evidence.",
          "The worker treats HTTP 429 as temporary and delays jobs without invalidating connections."
        ],
        "answer": 3
      }
    ],
    "medium": [
      {
        "options": [
          "The worker leaves import_runs.cursor unchanged because the next cursor is stored in jobs after the HTTP 429 response.",
          "The worker leaves import_runs.cursor unchanged because the cursor belongs only to connections after the HTTP 429 response.",
          "The worker leaves import_runs.cursor unchanged because no successful batch has been committed after the HTTP 429 response.",
          "The worker leaves import_runs.cursor unchanged because the cursor is reset on every retry after the HTTP 429 response."
        ],
        "answer": 2
      },
      {
        "options": [
          "For import_runs.status and jobs.status, the worker records this pair: run pending; job failed.",
          "For import_runs.status and jobs.status, the worker records this pair: run rate_limited; job pending.",
          "For import_runs.status and jobs.status, the worker records this pair: run completed; job done.",
          "For import_runs.status and jobs.status, the worker records this pair: run cancelled; job running."
        ],
        "answer": 1
      },
      {
        "options": [
          "jobs.available_at has this effect: it expires the browser session when another worker polls the pending job.",
          "jobs.available_at has this effect: it limits viewer access to pages when another worker polls the pending job.",
          "jobs.available_at has this effect: it postpones the next eligible claim when another worker polls the pending job.",
          "jobs.available_at has this effect: it records the last source modification when another worker polls the pending job."
        ],
        "answer": 2
      },
      {
        "options": [
          "After the delayed jobs row becomes claimable, the worker must start from the next unvisited space.",
          "After the delayed jobs row becomes claimable, the worker must reuse the stale HTTP response body.",
          "After the delayed jobs row becomes claimable, the worker must fetch from the saved space and cursor.",
          "After the delayed jobs row becomes claimable, the worker must create a fresh import_runs identity."
        ],
        "answer": 2
      },
      {
        "options": [
          "The worker clears jobs.lease_until because it no longer owns an active execution claim during the retry wait.",
          "The worker clears jobs.lease_until because it has completed the full import during the retry wait.",
          "The worker clears jobs.lease_until because it has revoked the connection grant during the retry wait.",
          "The worker clears jobs.lease_until because it has deleted all imported pages during the retry wait."
        ],
        "answer": 0
      }
    ],
    "hard": [
      {
        "options": [
          "After a successful token refresh but a page-list 429, only the imported page version can change independently of import_runs.cursor.",
          "After a successful token refresh but a page-list 429, only the active document chunks can change independently of import_runs.cursor.",
          "After a successful token refresh but a page-list 429, grant tokens and retry controls can change independently of import_runs.cursor.",
          "After a successful token refresh but a page-list 429, only the page outcome status can change independently of import_runs.cursor."
        ],
        "answer": 2
      },
      {
        "options": [
          "The worker avoids skipping a throttled page batch because the index deactivates all old chunks.",
          "The worker avoids skipping a throttled page batch because the checkpoint remains at its last committed cursor.",
          "The worker avoids skipping a throttled page batch because the worker increments page IDs itself.",
          "The worker avoids skipping a throttled page batch because the browser resends the import request."
        ],
        "answer": 1
      },
      {
        "options": [
          "The jobs claim query must create a new job with a new ID before jobs.available_at becomes due.",
          "The jobs claim query must treat the pending job as not yet due before jobs.available_at becomes due.",
          "The jobs claim query must cancel it because the run is rate_limited before jobs.available_at becomes due.",
          "The jobs claim query must claim it because its lease is null before jobs.available_at becomes due."
        ],
        "answer": 1
      },
      {
        "options": [
          "If the worker quarantines connections on an ordinary 429, it would hide indexed evidence for a throttling event.",
          "If the worker quarantines connections on an ordinary 429, it would speed up the next Retry-After claim.",
          "If the worker quarantines connections on an ordinary 429, it would prevent duplicate outcome records.",
          "If the worker quarantines connections on an ordinary 429, it would preserve the saved pagination cursor."
        ],
        "answer": 0
      },
      {
        "options": [
          "The page title encodes the next Confluence cursor after the worker process restarts.",
          "The committed import_runs checkpoint and jobs availability let another worker resume the import.",
          "The browser keeps the old worker lease alive throughout the entire throttle delay.",
          "The previous HTTP response remains available in the restarted worker process memory."
        ],
        "answer": 1
      }
    ]
  },
  "transient-page-request-failure": {
    "basic": [
      {
        "options": [
          "The worker follows the transient retry path when it encounters an HTTP 403 permission rejection before committing the page-list batch.",
          "The worker follows the transient retry path when it encounters one malformed page in a valid list before committing the page-list batch.",
          "The worker follows the transient retry path when it encounters an HTTP 429 rate-limit response before committing the page-list batch.",
          "The worker follows the transient retry path when it encounters a recoverable page-list request error before committing the page-list batch."
        ],
        "answer": 3
      },
      {
        "options": [
          "The status screen reads imported_pages.version to count repeated page-list request failures.",
          "The status screen reads connections.access_expires_at to count repeated page-list failures.",
          "The status screen reads jobs.attempts as the owner-facing request retry count.",
          "The status screen reads import_runs.retry_count to report repeated page-list failures."
        ],
        "answer": 3
      },
      {
        "options": [
          "After a recoverable request error, this happens to the existing jobs row: it returns to pending with a later available_at.",
          "After a recoverable request error, this happens to the existing jobs row: it is replaced by a new job ID.",
          "After a recoverable request error, this happens to the existing jobs row: it stays running with a longer lease.",
          "After a recoverable request error, this happens to the existing jobs row: it becomes done with the same attempt."
        ],
        "answer": 0
      },
      {
        "options": [
          "The worker handles import_runs.cursor this way: it advances to the next batch after the page-list request fails.",
          "The worker handles import_runs.cursor this way: it always resets to the first space after the page-list request fails.",
          "The worker handles import_runs.cursor this way: it stays at the last committed position after the page-list request fails.",
          "The worker handles import_runs.cursor this way: it becomes the failed page ID after the page-list request fails."
        ],
        "answer": 2
      },
      {
        "options": [
          "The owner inspects import_runs.cursor as the error message for a failed request.",
          "The owner inspects import_runs.last_error to distinguish a request error from idleness.",
          "The owner inspects connections.grant_status as the transient network error message.",
          "The owner inspects jobs.available_at as the detailed failed HTTP response text."
        ],
        "answer": 1
      }
    ],
    "medium": [
      {
        "options": [
          "The worker checks jobs.attempts to verify that the page version is newer before recording a delayed retry.",
          "The worker checks jobs.attempts to determine how many chunks were embedded before recording a delayed retry.",
          "The worker checks jobs.attempts to identify the owner membership role before recording a delayed retry.",
          "The worker checks jobs.attempts to reject writes from a superseded worker claim before recording a delayed retry."
        ],
        "answer": 3
      },
      {
        "options": [
          "Across repeated transient errors, page IDs and cloud IDs increase in import_runs and jobs.",
          "Across repeated transient errors, stored page versions are decremented in import_runs and jobs.",
          "Across repeated transient errors, viewer role and connection owner change in import_runs and jobs.",
          "Across repeated transient errors, retry count and next available time increase in import_runs and jobs."
        ],
        "answer": 3
      },
      {
        "options": [
          "For the paired import_runs and jobs identities during retry wait, both remain durable under their original IDs.",
          "For the paired import_runs and jobs identities during retry wait, the job is done while the run advances.",
          "For the paired import_runs and jobs identities during retry wait, the run is deleted while the job remains.",
          "For the paired import_runs and jobs identities during retry wait, both are deleted and recreated each time."
        ],
        "answer": 0
      },
      {
        "options": [
          "A malformed page-list response matters because it can be ignored after counting one failure for the current import_runs checkpoint.",
          "A malformed page-list response matters because the batch cannot be safely checkpointed for the current import_runs checkpoint.",
          "A malformed page-list response matters because it proves the entire space is empty for the current import_runs checkpoint.",
          "A malformed page-list response matters because it is always an OAuth permission failure for the current import_runs checkpoint."
        ],
        "answer": 1
      },
      {
        "options": [
          "The failed request leaves import_runs for the retry count unchanged until a valid page batch commits.",
          "The failed request leaves connections for its cloud ID unchanged until a valid page batch commits.",
          "The failed request leaves imported_pages for the uncommitted batch unchanged until a valid page batch commits.",
          "The failed request leaves jobs for the claimed attempt unchanged until a valid page batch commits."
        ],
        "answer": 2
      }
    ],
    "hard": [
      {
        "options": [
          "After Worker B reclaims jobs, Worker A should mark B’s job failed immediately.",
          "After Worker B reclaims jobs, Worker A should fail its attempt guard without changing B’s work.",
          "After Worker B reclaims jobs, Worker A should insert an outcome for each missing page.",
          "After Worker B reclaims jobs, Worker A should reset the run cursor for both workers."
        ],
        "answer": 1
      },
      {
        "options": [
          "After cursor-2 committed and the next HTTP request failed, retry begins at the first page of the first space.",
          "After cursor-2 committed and the next HTTP request failed, retry begins at cursor-2 on the same run.",
          "After cursor-2 committed and the next HTTP request failed, retry begins at the newest stored page version.",
          "After cursor-2 committed and the next HTTP request failed, retry begins at the next cursor guessed from time."
        ],
        "answer": 1
      },
      {
        "options": [
          "Exponential backoff helps because it makes the grant active again automatically as the worker updates jobs.available_at.",
          "Exponential backoff helps because it limits repeated pressure during transient failure as the worker updates jobs.available_at.",
          "Exponential backoff helps because it removes duplicate imported pages as the worker updates jobs.available_at.",
          "Exponential backoff helps because it guarantees the next page will parse as the worker updates jobs.available_at."
        ],
        "answer": 1
      },
      {
        "options": [
          "On the fifth failed request, it enters the terminal failed path for the existing import_runs and jobs rows.",
          "On the fifth failed request, it deletes the selected schedule for the existing import_runs and jobs rows.",
          "On the fifth failed request, it advances the cursor before retrying for the existing import_runs and jobs rows.",
          "On the fifth failed request, it quarantines every active connection for the existing import_runs and jobs rows."
        ],
        "answer": 0
      },
      {
        "options": [
          "After the retry transaction rolls back, the new worker trusts the failed worker’s local delay timer.",
          "After the retry transaction rolls back, the new worker trusts the uncommitted last_error string.",
          "After the retry transaction rolls back, the new worker trusts the latest HTTP response held in memory.",
          "After the retry transaction rolls back, the new worker trusts the previously committed run and job state."
        ],
        "answer": 3
      }
    ]
  },
  "exhaust-import-retries": {
    "basic": [
      {
        "options": [
          "The worker enters terminal request failure after a scan with one malformed page for the same import_runs crawl.",
          "The worker enters terminal request failure after its fifth successful page batch for the same import_runs crawl.",
          "The worker enters terminal request failure after its fifth failed request attempt for the same import_runs crawl.",
          "The worker enters terminal request failure after its first failed request attempt for the same import_runs crawl."
        ],
        "answer": 2
      },
      {
        "options": [
          "The owner-facing import_runs status view should report this database state: the import run is failed.",
          "The owner-facing import_runs status view should report this database state: the queue job is pending.",
          "The owner-facing import_runs status view should report this database state: the schedule is overdue.",
          "The owner-facing import_runs status view should report this database state: the grant is invalid."
        ],
        "answer": 0
      },
      {
        "options": [
          "At exhaustion, this should happen to the paired jobs row: it is deleted with the connection.",
          "At exhaustion, this should happen to the paired jobs row: it becomes pending with no delay.",
          "At exhaustion, this should happen to the paired jobs row: it becomes failed and releases its lease.",
          "At exhaustion, this should happen to the paired jobs row: it becomes done after indexing pages."
        ],
        "answer": 2
      },
      {
        "options": [
          "The owner reads import_runs.cursor as the explanation for terminal request failure.",
          "The owner reads jobs.available_at as the terminal error message for the run.",
          "The owner reads import_runs.last_error as the saved terminal failure description.",
          "The owner reads connections.grant_status as the fifth request error message."
        ],
        "answer": 2
      },
      {
        "options": [
          "The worker deletes only active document_chunks after exhausting request retries.",
          "The worker deletes every imported_pages row after exhausting request retries.",
          "The worker retains previously committed imported_pages rows after exhausting request retries.",
          "The worker marks the next sync_schedules run completed after exhausting request retries."
        ],
        "answer": 2
      }
    ],
    "medium": [
      {
        "options": [
          "The saved import_runs.cursor does not advance because the failed request did not commit new pages on the terminal attempt.",
          "The saved import_runs.cursor does not advance because a new job will infer the cursor later on the terminal attempt.",
          "The saved import_runs.cursor does not advance because the source page ID replaces the cursor on the terminal attempt.",
          "The saved import_runs.cursor does not advance because failed status requires a null cursor on the terminal attempt."
        ],
        "answer": 0
      },
      {
        "options": [
          "Between request failure four and five, the source version is republished for the same jobs row.",
          "Between request failure four and five, all outcomes switch to imported for the same jobs row.",
          "Between request failure four and five, the connection owner changes for the same jobs row.",
          "Between request failure four and five, automatic retry becomes terminal for the same jobs row."
        ],
        "answer": 3
      },
      {
        "options": [
          "After exhaustion, the owner can change a document chunk ordinal using the existing import_runs identity.",
          "After exhaustion, the owner can open the source page in the browser using the existing import_runs identity.",
          "After exhaustion, the owner can wait for the failed job to be claimed using the existing import_runs identity.",
          "After exhaustion, the owner can use the retry action on the same run using the existing import_runs identity."
        ],
        "answer": 3
      },
      {
        "options": [
          "The worker clears jobs.lease_until because no worker should retain an active claim after the terminal status update.",
          "The worker clears jobs.lease_until because the next cursor is already known after the terminal status update.",
          "The worker clears jobs.lease_until because the grant expires at the same moment after the terminal status update.",
          "The worker clears jobs.lease_until because the schedule must run immediately after the terminal status update."
        ],
        "answer": 0
      },
      {
        "options": [
          "The owner status view should show failed run, fifth retry, and last error across import_runs fields.",
          "The owner status view should show invalid grant and deleted connection across import_runs fields.",
          "The owner status view should show completed run and zero failed pages across import_runs fields.",
          "The owner status view should show pending run and an immediate job across import_runs fields."
        ],
        "answer": 0
      }
    ],
    "hard": [
      {
        "options": [
          "The terminal failure handler checks jobs.attempts because a schedule must be due before failure.",
          "The terminal failure handler checks jobs.attempts because the owner must renew their browser session.",
          "The terminal failure handler checks jobs.attempts because a page version must match the job ID.",
          "The terminal failure handler checks jobs.attempts because a stale worker must not fail a newer claim."
        ],
        "answer": 3
      },
      {
        "options": [
          "After prior imported outcomes and five failed requests, it is unsafe to infer that the job lease was released.",
          "After prior imported outcomes and five failed requests, it is unsafe to infer that the run is now failed.",
          "After prior imported outcomes and five failed requests, it is unsafe to infer that prior imported rows remain stored.",
          "After prior imported outcomes and five failed requests, it is unsafe to infer that unseen source pages were removed."
        ],
        "answer": 3
      },
      {
        "options": [
          "If the terminal transaction rolls back, the durable database outcome is that the connection is automatically deleted.",
          "If the terminal transaction rolls back, the durable database outcome is that the cursor advances despite rollback.",
          "If the terminal transaction rolls back, the durable database outcome is that the previous committed retry state remains.",
          "If the terminal transaction rolls back, the durable database outcome is that the run must still read as failed."
        ],
        "answer": 2
      },
      {
        "options": [
          "jobs.status also becomes failed because the queue must stop claiming terminal work after import_runs.status is failed.",
          "jobs.status also becomes failed because the version must become inactive after import_runs.status is failed.",
          "jobs.status also becomes failed because the source body needs new encryption after import_runs.status is failed.",
          "jobs.status also becomes failed because the browser needs a second page count after import_runs.status is failed."
        ],
        "answer": 0
      },
      {
        "options": [
          "Exhaustion stops automatic jobs retries, while revocation invalidates the connections grant.",
          "Both failures invalidate connections and delete the selected grant and source rows.",
          "Both failures stop retries while preserving active access to the Confluence site.",
          "Both failures close import_runs while keeping indexed document_chunks active for retrieval."
        ],
        "answer": 0
      }
    ]
  },
  "cancel-an-active-import": {
    "basic": [
      {
        "options": [
          "The Confluence page author can ask the application server to cancel an active import_runs crawl.",
          "A worker with a live lease can ask the application server to cancel an active import_runs crawl.",
          "Any viewer of the page can ask the application server to cancel an active import_runs crawl.",
          "A workspace owner can ask the application server to cancel an active import_runs crawl."
        ],
        "answer": 3
      },
      {
        "options": [
          "The application records import_runs completed while the paired jobs row remains pending.",
          "The application records import_runs cancelled and closes its paired jobs row as done.",
          "The application records import_runs rate_limited while the paired jobs row becomes done.",
          "The application records import_runs pending while the paired jobs row stays running."
        ],
        "answer": 1
      },
      {
        "options": [
          "The application server closes the paired jobs row by deciding to set failed and clear its lease.",
          "The application server closes the paired jobs row by deciding to set done and clear its lease.",
          "The application server closes the paired jobs row by deciding to set pending and delay availability.",
          "The application server closes the paired jobs row by deciding to keep running until the fetch returns."
        ],
        "answer": 1
      },
      {
        "options": [
          "The application deletes all imported_pages versions when the owner cancels the run.",
          "The application deletes stored source HTML but leaves old document_chunks searchable.",
          "The application marks every imported page missing when the owner cancels.",
          "The application leaves prior committed imported_pages intact when the owner cancels."
        ],
        "answer": 3
      },
      {
        "options": [
          "After cancellation commits, the application response includes the previous cursor only for the owner.",
          "After cancellation commits, the application response includes the updated run status for the owner.",
          "After cancellation commits, the application response includes a refreshed job lease time for the owner.",
          "After cancellation commits, the application response includes the latest page outcome only for the owner."
        ],
        "answer": 1
      }
    ],
    "medium": [
      {
        "options": [
          "The application updates import_runs and jobs together because business progress and claim eligibility must agree.",
          "The application updates import_runs and jobs together because both rows own viewer chat history.",
          "The application updates import_runs and jobs together because both rows contain encrypted page bodies.",
          "The application updates import_runs and jobs together because both rows store source version hashes."
        ],
        "answer": 0
      },
      {
        "options": [
          "After HTTP returns, the worker checks that the browser remains on the data tab before committing fetched pages.",
          "After HTTP returns, the worker checks that run and attempt are still current before committing fetched pages.",
          "After HTTP returns, the worker checks that the source page title is unchanged before committing fetched pages.",
          "After HTTP returns, the worker checks that the last schedule is still due before committing fetched pages."
        ],
        "answer": 1
      },
      {
        "options": [
          "Cancellation differs from a failed page outcome because it rotates the Atlassian grant.",
          "Cancellation differs from a failed page outcome because it hides one retrieved citation.",
          "Cancellation differs from a failed page outcome because it marks only one malformed page.",
          "Cancellation differs from a failed page outcome because it stops the whole run by owner request."
        ],
        "answer": 3
      },
      {
        "options": [
          "For import_runs.cursor, the post-cancellation state is: it is deleted with the connection.",
          "For import_runs.cursor, the post-cancellation state is: it is always reset to the first space.",
          "For import_runs.cursor, the post-cancellation state is: it becomes the current job attempt.",
          "For import_runs.cursor, the post-cancellation state is: it remains a record of prior progress."
        ],
        "answer": 3
      },
      {
        "options": [
          "A cancelled run does not resume on an old lease because the page title changes on cancellation.",
          "A cancelled run does not resume on an old lease because the browser sends another page request.",
          "A cancelled run does not resume on an old lease because the worker checks run status before writing.",
          "A cancelled run does not resume on an old lease because the old HTTP response includes a cancel flag."
        ],
        "answer": 2
      }
    ],
    "hard": [
      {
        "options": [
          "Worker A cannot commit its fetched page after the cancelled import_runs guard fails.",
          "Worker A creates a replacement import_runs row after the owner cancels this one.",
          "Worker A must commit because its Confluence HTTP request began before cancellation.",
          "Worker A deletes every previously stored imported_pages row after cancellation commits."
        ],
        "answer": 0
      },
      {
        "options": [
          "Even if jobs.lease_until expired just before cancellation, the run becomes completed automatically.",
          "Even if jobs.lease_until expired just before cancellation, cancellation still closes the paired job.",
          "Even if jobs.lease_until expired just before cancellation, a new claim makes cancellation impossible.",
          "Even if jobs.lease_until expired just before cancellation, the connection is quarantined automatically."
        ],
        "answer": 1
      },
      {
        "options": [
          "Cancellation skips missing-page reconciliation because it has counted all pages as imported.",
          "Cancellation skips missing-page reconciliation because it has not proven a complete clean scan.",
          "Cancellation skips missing-page reconciliation because it has advanced the scheduled run time.",
          "Cancellation skips missing-page reconciliation because it has removed the viewer’s grant."
        ],
        "answer": 1
      },
      {
        "options": [
          "The owner can retry the same cancelled import_runs row through the retry route.",
          "The owner must create a new connections grant before retrying a cancelled run.",
          "The owner can retry a cancelled run only from its old saved cursor.",
          "The owner can retry failed runs but never a cancelled import_runs row."
        ],
        "answer": 0
      },
      {
        "options": [
          "Clearing jobs.lease_until at cancellation has this effect: it removes worker ownership without making work pending.",
          "Clearing jobs.lease_until at cancellation has this effect: it deletes the imported page outcomes.",
          "Clearing jobs.lease_until at cancellation has this effect: it refreshes the source access token.",
          "Clearing jobs.lease_until at cancellation has this effect: it immediately schedules the next page batch."
        ],
        "answer": 0
      }
    ]
  },
  "retry-a-failed-import": {
    "basic": [
      {
        "options": [
          "On manual retry, the application server creates a new run ID for the site for import_runs.id.",
          "On manual retry, the application server keeps the run ID but creates a new job for import_runs.id.",
          "On manual retry, the application server reuses the existing run ID for import_runs.id.",
          "On manual retry, the application server rotates the run ID but keeps its job for import_runs.id."
        ],
        "answer": 2
      },
      {
        "options": [
          "The retried worker starts at the saved cursor from the failure after the application resets import_runs.space_index and cursor.",
          "The retried worker starts at the next scheduled run deadline after the application resets import_runs.space_index and cursor.",
          "The retried worker starts at the newest imported page version after the application resets import_runs.space_index and cursor.",
          "The retried worker starts at the first selected space with no cursor after the application resets import_runs.space_index and cursor."
        ],
        "answer": 3
      },
      {
        "options": [
          "The existing jobs row becomes claimable through running status and a renewed lease.",
          "The existing jobs row becomes claimable through failed status and a later schedule.",
          "The existing jobs row becomes claimable through done status and a saved cursor.",
          "The existing jobs row becomes claimable through pending status and immediate availability."
        ],
        "answer": 3
      },
      {
        "options": [
          "During manual retry, import_runs.retry_count changes as follows: it becomes the page count.",
          "During manual retry, import_runs.retry_count changes as follows: it resets to zero failures.",
          "During manual retry, import_runs.retry_count changes as follows: it keeps its terminal value.",
          "During manual retry, import_runs.retry_count changes as follows: it becomes the attempt number."
        ],
        "answer": 1
      },
      {
        "options": [
          "The application deletes only newer imported_pages versions when retrying a failed run.",
          "The application deletes all imported_pages rows before requeuing the same run.",
          "The application marks every stored page removed before requeuing the same run.",
          "The application retains prior imported_pages rows while resetting the existing run."
        ],
        "answer": 3
      }
    ],
    "medium": [
      {
        "options": [
          "The owner can retry import_runs only when its status is any status with a saved cursor.",
          "The owner can retry import_runs only when its status is failed, partial, or cancelled.",
          "The owner can retry import_runs only when its status is completed, pending, or running.",
          "The owner can retry import_runs only when its status is pending, running, or rate limited."
        ],
        "answer": 1
      },
      {
        "options": [
          "Old import_page_outcomes matter because they become the new pagination cursor during a same-run retry.",
          "Old import_page_outcomes matter because they may remain until reobserved and overwritten during a same-run retry.",
          "Old import_page_outcomes matter because they are converted into removed_pages rows during a same-run retry.",
          "Old import_page_outcomes matter because they are always deleted before the first claim during a same-run retry."
        ],
        "answer": 1
      },
      {
        "options": [
          "On manual retry, jobs.available_at changes as follows for the paired queue row: it becomes immediately due.",
          "On manual retry, jobs.available_at changes as follows for the paired queue row: it waits for the old backoff delay.",
          "On manual retry, jobs.available_at changes as follows for the paired queue row: it equals the prior page version time.",
          "On manual retry, jobs.available_at changes as follows for the paired queue row: it moves to the next schedule time."
        ],
        "answer": 0
      },
      {
        "options": [
          "The previous import_runs.last_error changes as follows before the worker retries: it becomes the new job key.",
          "The previous import_runs.last_error changes as follows before the worker retries: it is cleared on the run.",
          "The previous import_runs.last_error changes as follows before the worker retries: it is kept as the current failure.",
          "The previous import_runs.last_error changes as follows before the worker retries: it is copied to every page row."
        ],
        "answer": 1
      },
      {
        "options": [
          "Version-aware imported_pages upsert matters because repeated fetches should not downgrade newer source data.",
          "Version-aware imported_pages upsert matters because older HTML should replace a newer active index.",
          "Version-aware imported_pages upsert matters because the worker must always create a duplicate page row.",
          "Version-aware imported_pages upsert matters because page versions determine the next job attempt."
        ],
        "answer": 0
      }
    ],
    "hard": [
      {
        "options": [
          "After cursor reset, old import_page_outcomes can cause this risk: the job cannot be claimed because its ID changed.",
          "After cursor reset, old import_page_outcomes can cause this risk: the grant is automatically marked invalid.",
          "After cursor reset, old import_page_outcomes can cause this risk: unrevisited outcomes can distort counts or reconciliation.",
          "After cursor reset, old import_page_outcomes can cause this risk: the connection must be deleted before crawling."
        ],
        "answer": 2
      },
      {
        "options": [
          "On a new worker claim, jobs.attempts increments to fence any older worker still finishing.",
          "On a new worker claim, jobs.attempts increments to change the owner membership role.",
          "On a new worker claim, jobs.attempts increments to count Confluence pages already stored.",
          "On a new worker claim, jobs.attempts increments to rotate the encrypted refresh token."
        ],
        "answer": 0
      },
      {
        "options": [
          "When an old HTTP response returns during retry, protection comes from the job attempt and run status guards.",
          "When an old HTTP response returns during retry, protection comes from the old response page title check alone.",
          "When an old HTTP response returns during retry, protection comes from the schedule’s next_run_at value.",
          "When an old HTTP response returns during retry, protection comes from the browser’s current selected tab."
        ],
        "answer": 0
      },
      {
        "options": [
          "Retrying the same run differs from a fresh manual import because it creates another connection and grant.",
          "Retrying the same run differs from a fresh manual import because it resets control fields on existing identities.",
          "Retrying the same run differs from a fresh manual import because it changes the viewer’s session workspace.",
          "Retrying the same run differs from a fresh manual import because it immediately marks all pages removed."
        ],
        "answer": 1
      },
      {
        "options": [
          "Before republishing, retrieval may still use previously active permitted chunks when the grant and access checks allow it.",
          "Before republishing, retrieval may still use only chunks from failed page outcomes when the grant and access checks allow it.",
          "Before republishing, retrieval may still use only the raw encrypted source body when the grant and access checks allow it.",
          "Before republishing, retrieval may still use no chunks until every space completes when the grant and access checks allow it."
        ],
        "answer": 0
      }
    ]
  },
  "store-a-new-source-page": {
    "basic": [
      {
        "options": [
          "The worker keeps a cursor value in import_runs as the local source copy of a fetched Confluence page.",
          "The worker keeps encrypted HTML in imported_pages as the local source copy of a fetched Confluence page.",
          "The worker keeps a future time in sync_schedules as the local source copy of a fetched Confluence page.",
          "The worker keeps passage text in document_chunks as the local source copy of a fetched Confluence page."
        ],
        "answer": 1
      },
      {
        "options": [
          "The worker stores fetched Confluence storage HTML as an import cursor string in imported_pages.",
          "The worker stores fetched Confluence storage HTML as plaintext normalized_text in imported_pages.",
          "The worker stores fetched Confluence storage HTML as encrypted body_cipher in imported_pages.",
          "The worker stores fetched Confluence storage HTML as a vector embedding in imported_pages."
        ],
        "answer": 2
      },
      {
        "options": [
          "For page 98765, the worker saves only a new document version row in import_page_outcomes.",
          "For page 98765, the worker saves only a refreshed source page row in import_page_outcomes.",
          "For page 98765, the worker saves only an incremented run page count in import_page_outcomes.",
          "For page 98765, the worker saves an imported page outcome for the run in import_page_outcomes."
        ],
        "answer": 3
      },
      {
        "options": [
          "The imported_pages identity combines viewer, session, and role to identify the local source row.",
          "The imported_pages identity combines version, title, and token count to identify the local source row.",
          "The imported_pages identity combines tenant, connection, and page ID to identify the local source row.",
          "The imported_pages identity combines job, attempt, and cursor to identify the local source row."
        ],
        "answer": 2
      },
      {
        "options": [
          "Before the imported_pages write, the worker uses connections to store the page body directly.",
          "Before the imported_pages write, the worker uses connections to count the new page chunks.",
          "Before the imported_pages write, the worker uses connections to confirm the selected grant is active.",
          "Before the imported_pages write, the worker uses connections to mark the import completed."
        ],
        "answer": 2
      }
    ],
    "medium": [
      {
        "options": [
          "imported_pages is separate from document_chunks because it stores the viewer’s answer citations.",
          "imported_pages is separate from document_chunks because it replaces the connection grant at import.",
          "imported_pages is separate from document_chunks because it retains encrypted source independently of search spans.",
          "imported_pages is separate from document_chunks because it owns the worker lease for page requests."
        ],
        "answer": 2
      },
      {
        "options": [
          "When a newer version of the same page arrives, a second source row must use a new page ID in imported_pages.",
          "When a newer version of the same page arrives, the job attempt must become the page version in imported_pages.",
          "When a newer version of the same page arrives, the source row can update under its existing key in imported_pages.",
          "When a newer version of the same page arrives, the old connection must be disconnected first in imported_pages."
        ],
        "answer": 2
      },
      {
        "options": [
          "The worker checks the stored version after upsert to compute the next pagination cursor.",
          "The worker checks the stored version after upsert to avoid indexing an older fetched response.",
          "The worker checks the stored version after upsert to determine the browser session expiry.",
          "The worker checks the stored version after upsert to verify the owner membership role."
        ],
        "answer": 1
      },
      {
        "options": [
          "The worker clears removed_pages tombstones when a viewer opens the chat screen.",
          "The worker clears removed_pages tombstones after a valid reappearing page is stored.",
          "The worker clears removed_pages tombstones as soon as any page list returns 200.",
          "The worker clears removed_pages tombstones after the job lease is initially claimed."
        ],
        "answer": 1
      },
      {
        "options": [
          "The worker writes import_page_outcomes to create a viewer-owned conversation for that page.",
          "The worker writes import_page_outcomes to persist encrypted Atlassian refresh credentials.",
          "The worker writes import_page_outcomes to record this run’s observation of the page.",
          "The worker writes import_page_outcomes to replace an active document chunk embedding."
        ],
        "answer": 2
      }
    ],
    "hard": [
      {
        "options": [
          "When source version seven follows locally stored version eight, the worker must delete every chunk before comparing.",
          "When source version seven follows locally stored version eight, the worker must create a second row with the same page key.",
          "When source version seven follows locally stored version eight, the worker must overwrite version 8 with version 7.",
          "When source version seven follows locally stored version eight, the worker must keep version 8 and skip indexing version 7."
        ],
        "answer": 3
      },
      {
        "options": [
          "If the page transaction fails before checkpoint commit, recovery sees the cursor without the new source row.",
          "If the page transaction fails before checkpoint commit, recovery sees the new source row without an outcome.",
          "If the page transaction fails before checkpoint commit, recovery sees the new chunk without its version row.",
          "If the page transaction fails before checkpoint commit, recovery sees the prior committed batch state only."
        ],
        "answer": 3
      },
      {
        "options": [
          "The worker locks connections before page commit to avoid resurrecting content after grant revocation.",
          "The worker locks connections before page commit to extend every browser session expiry.",
          "The worker locks connections before page commit to let the page title choose a tenant.",
          "The worker locks connections before page commit to advance the next schedule immediately."
        ],
        "answer": 0
      },
      {
        "options": [
          "For valid metadata but no indexable text, the worker records an imported outcome and an empty chunk.",
          "For valid metadata but no indexable text, the worker records a completed scan with zero pages failed.",
          "For valid metadata but no indexable text, the worker records a failed page outcome, without a new source insert.",
          "For valid metadata but no indexable text, the worker records a new source row with an active version."
        ],
        "answer": 2
      },
      {
        "options": [
          "The worker commits page storage and import_runs.cursor together because the cursor is derived from the ciphertext.",
          "The worker commits page storage and import_runs.cursor together because the cursor must never outrun saved page data.",
          "The worker commits page storage and import_runs.cursor together because the viewer role controls pagination.",
          "The worker commits page storage and import_runs.cursor together because the page version equals the job attempt."
        ],
        "answer": 1
      }
    ]
  },
  "reject-a-malformed-page": {
    "basic": [
      {
        "options": [
          "For one malformed page, the worker usually records a new active document version in the database.",
          "For one malformed page, the worker usually records a terminally failed queue job in the database.",
          "For one malformed page, the worker usually records a refreshed imported_pages body in the database.",
          "For one malformed page, the worker usually records a failed import_page_outcomes row in the database."
        ],
        "answer": 3
      },
      {
        "options": [
          "After one page is rejected, this happens to the other valid pages: they wait for the next claim.",
          "After one page is rejected, this happens to the other valid pages: they can continue through import.",
          "After one page is rejected, this happens to the other valid pages: they force a full batch rollback.",
          "After one page is rejected, this happens to the other valid pages: they are all marked failed too."
        ],
        "answer": 1
      },
      {
        "options": [
          "When one page fails but all spaces finish, the import_runs status is classified as a rate-limited import run.",
          "When one page fails but all spaces finish, the import_runs status is classified as a cancelled import run.",
          "When one page fails but all spaces finish, the import_runs status is classified as a completed import run.",
          "When one page fails but all spaces finish, the import_runs status is classified as a partial import run."
        ],
        "answer": 3
      },
      {
        "options": [
          "The worker may reject a page because it has a timezone-aware modification time before indexing.",
          "The worker may reject a page because it has a currently active connection grant before indexing.",
          "The worker may reject a page because it has a valid title and numeric version before indexing.",
          "The worker may reject a page because it has an empty storage body with no chunks before indexing."
        ],
        "answer": 3
      },
      {
        "options": [
          "The worker deletes connections whenever one fetched page has malformed content.",
          "The worker marks a malformed page removed rather than retaining earlier content.",
          "The worker can retain older valid indexed content after a malformed observation.",
          "The worker cascades deletion of all document_versions after one bad page."
        ],
        "answer": 2
      }
    ],
    "medium": [
      {
        "options": [
          "The worker uses import_page_outcomes rather than imported_pages because it is an observation, not accepted source content.",
          "The worker uses import_page_outcomes rather than imported_pages because the browser session contains the page ID.",
          "The worker uses import_page_outcomes rather than imported_pages because the outcome row contains the encrypted HTML.",
          "The worker uses import_page_outcomes rather than imported_pages because the source row owns per-run retry status."
        ],
        "answer": 0
      },
      {
        "options": [
          "Without a usable page ID, the worker may use a distinct unidentified marker for its position in import_page_outcomes.",
          "Without a usable page ID, the worker may skip all outcome recording for the batch in import_page_outcomes.",
          "Without a usable page ID, the worker may borrow the previous page ID in the batch in import_page_outcomes.",
          "Without a usable page ID, the worker may use the connection ID as the page ID in import_page_outcomes."
        ],
        "answer": 0
      },
      {
        "options": [
          "The run counts failed outcomes at batch end to reflect the actual per-page records.",
          "The run counts failed outcomes at batch end to infer the next Confluence cursor.",
          "The run counts failed outcomes at batch end to refresh the access token expiry.",
          "The run counts failed outcomes at batch end to choose the active document version."
        ],
        "answer": 0
      },
      {
        "options": [
          "During one validated Confluence batch, this per-page malformed-content handler catches a per-page KeyError, ValueError, or TypeError.",
          "During one validated Confluence batch, this per-page malformed-content handler catches every revoked OAuth grant.",
          "During one validated Confluence batch, this per-page malformed-content handler catches every database constraint error.",
          "During one validated Confluence batch, this per-page malformed-content handler catches every network timeout for the page list."
        ],
        "answer": 0
      },
      {
        "options": [
          "After a corrected fetch, the worker should copy the old error into document_chunks for the same run and page.",
          "After a corrected fetch, the worker should upsert that run/page observation as imported for the same run and page.",
          "After a corrected fetch, the worker should change the failed page into a job row for the same run and page.",
          "After a corrected fetch, the worker should delete the entire connection grant for the same run and page."
        ],
        "answer": 1
      }
    ],
    "hard": [
      {
        "options": [
          "Missing-page cleanup is unsafe after malformed observations because the scan is not reliable evidence of absence.",
          "Missing-page cleanup is unsafe after malformed observations because the index has no active versions anywhere.",
          "Missing-page cleanup is unsafe after malformed observations because the failed page has a new cursor.",
          "Missing-page cleanup is unsafe after malformed observations because the worker lease has already expired."
        ],
        "answer": 0
      },
      {
        "options": [
          "A SQL constraint failure invalidates the connections grant for every source page.",
          "A SQL constraint failure rolls back the page batch transaction and its checkpoint.",
          "A SQL constraint failure becomes one failed import_page_outcomes row and continues.",
          "A SQL constraint failure advances import_runs.cursor despite failed page persistence."
        ],
        "answer": 1
      },
      {
        "options": [
          "Even syntactically valid but empty storage body is rejected because it produces no indexable chunk.",
          "Even syntactically valid but empty storage body is rejected because it cannot be encrypted with the app key.",
          "Even syntactically valid but empty storage body is rejected because it must be a removed-page tombstone.",
          "Even syntactically valid but empty storage body is rejected because it makes the browser session expire."
        ],
        "answer": 0
      },
      {
        "options": [
          "If an earlier valid version is active but the new page fails, search can see the old version if current access checks allow it.",
          "If an earlier valid version is active but the new page fails, search can see every old version regardless of grant.",
          "If an earlier valid version is active but the new page fails, search can see the malformed body as a new active chunk.",
          "If an earlier valid version is active but the new page fails, search can see no pages from the entire connection."
        ],
        "answer": 0
      },
      {
        "options": [
          "The failure outcome uses fixed error text because the outcome is a safe failure summary rather than raw malformed HTML.",
          "The failure outcome uses fixed error text because the worker needs it to embed the page rather than raw malformed HTML.",
          "The failure outcome uses fixed error text because the cursor parser requires raw HTML rather than raw malformed HTML.",
          "The failure outcome uses fixed error text because the outcome is the new source cache rather than raw malformed HTML."
        ],
        "answer": 0
      }
    ]
  }
};
  const bank = window.schemaFlowQuizzes || {};
  for (const [flowId, levels] of Object.entries(overrides)) {
    const flow = bank[flowId];
    if (!flow) throw new Error(`Missing quiz flow: ${flowId}`);
    for (const [level, questions] of Object.entries(levels)) {
      for (let index = 0; index < questions.length; index++) {
        if (!flow[level]?.[index]) throw new Error(`Missing quiz question: ${flowId} ${level} ${index}`);
        flow[level][index].options = questions[index].options;
        flow[level][index].answer = questions[index].answer;
      }
    }
  }
})();
