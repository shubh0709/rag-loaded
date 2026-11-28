// Contextual practice questions for identity, authorization, and import orchestration.
(() => {
  const quiz = {
  "create-a-local-account": {
    "basic": [
      {
        "prompt": "A person registers a new account. Which process owns the database transaction?",
        "options": [
          "The browser client owns the registration transaction that inserts users, workspaces, memberships, and sessions.",
          "A database trigger owns the registration transaction that inserts users, workspaces, memberships, and sessions.",
          "The application server owns the registration transaction that inserts users, workspaces, memberships, and sessions.",
          "The session cookie helper owns the registration transaction that inserts users, workspaces, memberships, and sessions."
        ],
        "answer": 2,
        "explanation": "Registration is handled by the server, which inserts the identity, workspace, membership, and session."
      },
      {
        "prompt": "Later notes need a tenant ID after registration. Which newly created row supplies it?",
        "options": [
          "A workspaces row supplies the tenant identifier later stored in notes.tenant_id for this account.",
          "A memberships row supplies the tenant identifier later stored in notes.tenant_id for this account.",
          "A sessions row supplies the tenant identifier later stored in notes.tenant_id for this account.",
          "A users row supplies the tenant identifier later stored in notes.tenant_id for this account."
        ],
        "answer": 0,
        "explanation": "The workspace ID becomes the tenant key used by membership and tenant-scoped data."
      },
      {
        "prompt": "A developer inspects users after registration. Which credential form should appear there?",
        "options": [
          "The application server stores the browser's raw password in users.password_hash after validating the registration request.",
          "The application server stores a reversible password cipher in users.password_hash after validating the registration request.",
          "The application server stores a session cookie digest in users.password_hash after validating the registration request.",
          "The application server stores a salted scrypt hash in users.password_hash after validating the registration request."
        ],
        "answer": 3,
        "explanation": "The server hashes the password before storing it; the plaintext is transient request data."
      },
      {
        "prompt": "The creator immediately queues a privileged import. Which new membership role allows that?",
        "options": [
          "Member of the new workspace is the memberships.role value permitting the creator to start a privileged import.",
          "Owner of the new workspace is the memberships.role value permitting the creator to start a privileged import.",
          "Owner of every workspace is the memberships.role value permitting the creator to start a privileged import.",
          "Member of every workspace is the memberships.role value permitting the creator to start a privileged import."
        ],
        "answer": 1,
        "explanation": "The first membership pairs the user with the new workspace and grants its owner role."
      },
      {
        "prompt": "The browser receives a random session cookie. Which representation is persisted?",
        "options": [
          "The application server persists the cookie's raw token in sessions.token_hash while returning the bearer cookie to the browser.",
          "The application server persists an encrypted cookie token in sessions.token_hash while returning the bearer cookie to the browser.",
          "The application server persists a SHA-256 token digest in sessions.token_hash while returning the bearer cookie to the browser.",
          "The application server persists the account password hash in sessions.token_hash while returning the bearer cookie to the browser."
        ],
        "answer": 2,
        "explanation": "The raw random token goes to the browser cookie; sessions stores only its digest."
      },
      {
        "prompt": "In create a local account, Browser has completed the action 'Submits email, password, workspace name'. Which actor or table acts next?",
        "options": [
          "Browser begins the flow with the operation \"Submits email, password, workspace name\" before Application server starts.",
          "Application server carries out \"Validates and hashes password\" after Browser completes \"Submits email, password, workspace name\".",
          "users carries out \"Insert account identity\" after Application server completes \"Validates and hashes password\".",
          "workspaces carries out \"Insert tenant\" after users completes \"Insert account identity\"."
        ],
        "answer": 1,
        "explanation": "The next documented stage is Application server: Validates and hashes password. This follows Browser in the execution path."
      },
      {
        "prompt": "In create a local account, Application server has completed the action 'Validates and hashes password'. Which actor or table acts next?",
        "options": [
          "Application server carries out \"Validates and hashes password\" after Browser completes \"Submits email, password, workspace name\".",
          "workspaces carries out \"Insert tenant\" after users completes \"Insert account identity\".",
          "memberships carries out \"Insert owner pair\" after workspaces completes \"Insert tenant\".",
          "users carries out \"Insert account identity\" after Application server completes \"Validates and hashes password\"."
        ],
        "answer": 3,
        "explanation": "The next documented stage is users: Insert account identity. This follows Application server in the execution path."
      },
      {
        "prompt": "In create a local account, users has completed the action 'Insert account identity'. Which actor or table acts next?",
        "options": [
          "workspaces carries out \"Insert tenant\" after users completes \"Insert account identity\".",
          "users carries out \"Insert account identity\" after Application server completes \"Validates and hashes password\".",
          "memberships carries out \"Insert owner pair\" after workspaces completes \"Insert tenant\".",
          "sessions carries out \"Insert token hash; return cookie\" after memberships completes \"Insert owner pair\"."
        ],
        "answer": 0,
        "explanation": "The next documented stage is workspaces: Insert tenant. This follows users in the execution path."
      },
      {
        "prompt": "In create a local account, workspaces has completed the action 'Insert tenant'. Which actor or table acts next?",
        "options": [
          "workspaces carries out \"Insert tenant\" after users completes \"Insert account identity\".",
          "sessions carries out \"Insert token hash; return cookie\" after memberships completes \"Insert owner pair\".",
          "memberships carries out \"Insert owner pair\" after workspaces completes \"Insert tenant\".",
          "Browser begins the flow with the operation \"Submits email, password, workspace name\" before Application server starts."
        ],
        "answer": 2,
        "explanation": "The next documented stage is memberships: Insert owner pair. This follows workspaces in the execution path."
      },
      {
        "prompt": "In create a local account, memberships has completed the action 'Insert owner pair'. Which actor or table acts next?",
        "options": [
          "memberships carries out \"Insert owner pair\" after workspaces completes \"Insert tenant\".",
          "sessions carries out \"Insert token hash; return cookie\" after memberships completes \"Insert owner pair\".",
          "Browser begins the flow with the operation \"Submits email, password, workspace name\" before Application server starts.",
          "Application server carries out \"Validates and hashes password\" after Browser completes \"Submits email, password, workspace name\"."
        ],
        "answer": 1,
        "explanation": "The next documented stage is sessions: Insert token hash; return cookie. This follows memberships in the execution path."
      }
    ],
    "medium": [
      {
        "prompt": "Why are user and workspace UUIDs generated separately?",
        "options": [
          "Separate users.id and workspaces.id values exist because they encode different Confluence scopes before memberships links the rows.",
          "Separate users.id and workspaces.id values exist because they split one cookie into two tokens before memberships links the rows.",
          "Separate users.id and workspaces.id values exist because they select different worker leases before memberships links the rows.",
          "Separate users.id and workspaces.id values exist because they identify different durable rows before memberships links the rows."
        ],
        "answer": 3,
        "explanation": "The user is an identity; the workspace is its tenant, linked later by membership."
      },
      {
        "prompt": "After inserting the workspace, what makes the creator its owner?",
        "options": [
          "A role on the session row makes the new user an owner after the application server inserts workspaces.",
          "An owner membership row makes the new user an owner after the application server inserts workspaces.",
          "A flag on the users row makes the new user an owner after the application server inserts workspaces.",
          "A grant on the connection row makes the new user an owner after the application server inserts workspaces."
        ],
        "answer": 1,
        "explanation": "The membership row links the two UUIDs and carries the owner role."
      },
      {
        "prompt": "What does a later authenticated request use to recover the account?",
        "options": [
          "A later application request uses the stored session digest and joins to resolve the current user and workspace.",
          "A later application request uses the original registration password to resolve the current user and workspace.",
          "A later application request uses the workspace name alone to resolve the current user and workspace.",
          "A later application request uses the Confluence refresh token to resolve the current user and workspace."
        ],
        "answer": 0,
        "explanation": "Authentication hashes the cookie and joins session, user, workspace, and membership rows."
      },
      {
        "prompt": "Where is the seven-day session expiry recorded?",
        "options": [
          "The seven-day authentication deadline is recorded in users.created_at when the application server inserts sessions.",
          "The seven-day authentication deadline is recorded in workspaces.created_at when the application server inserts sessions.",
          "The seven-day authentication deadline is recorded in sessions.expires_at when the application server inserts sessions.",
          "The seven-day authentication deadline is recorded in memberships.role when the application server inserts sessions."
        ],
        "answer": 2,
        "explanation": "The session expiry controls cookie-backed identity lookup, separate from the account rows."
      },
      {
        "prompt": "Which event happens before a registration response is returned?",
        "options": [
          "The worker claims an import job before the application server returns a successful registration response to the browser.",
          "Confluence confirms page access before the application server returns a successful registration response to the browser.",
          "The first question is answered before the application server returns a successful registration response to the browser.",
          "The four-row transaction succeeds before the application server returns a successful registration response to the browser."
        ],
        "answer": 3,
        "explanation": "The server responds after the identity, workspace, owner membership, and session writes succeed."
      },
      {
        "prompt": "At the users.email checkpoint in create a local account, which database operation matches the documented field map?",
        "options": [
          "The application server reads users.email as a guard while leaving its persisted value unchanged.",
          "The application server updates users.email on an existing row after the required checks.",
          "The application server inserts users.email as part of a newly committed database row.",
          "The application server deletes the users row carrying email after the operation succeeds."
        ],
        "answer": 2,
        "explanation": "The field map describes users.email as 'new account row'. In this flow that is a insert operation."
      },
      {
        "prompt": "At the users.password_hash checkpoint in create a local account, which database operation matches the documented field map?",
        "options": [
          "The application server inserts users.password_hash as part of a newly committed database row.",
          "The application server reads users.password_hash as a guard while leaving its persisted value unchanged.",
          "The application server updates users.password_hash on an existing row after the required checks.",
          "The application server deletes the users row carrying password_hash after the operation succeeds."
        ],
        "answer": 0,
        "explanation": "The field map describes users.password_hash as 'new account row'. In this flow that is a insert operation."
      },
      {
        "prompt": "At the workspaces.name checkpoint in create a local account, which database operation matches the documented field map?",
        "options": [
          "The application server reads workspaces.name as a guard while leaving its persisted value unchanged.",
          "The application server inserts workspaces.name as part of a newly committed database row.",
          "The application server updates workspaces.name on an existing row after the required checks.",
          "The application server deletes the workspaces row carrying name after the operation succeeds."
        ],
        "answer": 1,
        "explanation": "The field map describes workspaces.name as 'new tenant row'. In this flow that is a insert operation."
      },
      {
        "prompt": "At the memberships.role = owner checkpoint in create a local account, which database operation matches the documented field map?",
        "options": [
          "The application server reads memberships.role = owner as a guard while leaving its persisted value unchanged.",
          "The application server updates memberships.role = owner on an existing row after the required checks.",
          "The application server deletes the memberships row carrying role = owner after the operation succeeds.",
          "The application server inserts memberships.role = owner as part of a newly committed database row."
        ],
        "answer": 3,
        "explanation": "The field map describes memberships.role = owner as 'new bridge row'. In this flow that is a insert operation."
      },
      {
        "prompt": "At the sessions.token_hash checkpoint in create a local account, which database operation matches the documented field map?",
        "options": [
          "The application server reads sessions.token_hash as a guard while leaving its persisted value unchanged.",
          "The application server updates sessions.token_hash on an existing row after the required checks.",
          "The application server inserts sessions.token_hash as part of a newly committed database row.",
          "The application server deletes the sessions row carrying token_hash after the operation succeeds."
        ],
        "answer": 2,
        "explanation": "The field map describes sessions.token_hash as 'new login row'. In this flow that is a insert operation."
      }
    ],
    "hard": [
      {
        "prompt": "If the email collides with an existing account, what remains from this attempt?",
        "options": [
          "An email uniqueness collision means no new linked rows commit after the registration transaction rolls back.",
          "An email uniqueness collision means a workspace without a user after the registration transaction rolls back.",
          "An email uniqueness collision means a session without membership after the registration transaction rolls back.",
          "An email uniqueness collision means an owner membership without workspace after the registration transaction rolls back."
        ],
        "answer": 0,
        "explanation": "The inserts share one transaction; the uniqueness failure rolls back the attempted registration."
      },
      {
        "prompt": "Why can a later role check trust the workspace in the session?",
        "options": [
          "A later owner-role check trusts the selected workspace because the browser supplies an owner flag in the application server identity query.",
          "A later owner-role check trusts the selected workspace because a worker signs the workspace name in the application server identity query.",
          "A later owner-role check trusts the selected workspace because membership is joined during authentication in the application server identity query.",
          "A later owner-role check trusts the selected workspace because the email domain implies ownership in the application server identity query."
        ],
        "answer": 2,
        "explanation": "Session lookup also requires the user's membership in that selected workspace."
      },
      {
        "prompt": "What is the security effect of storing only the cookie digest?",
        "options": [
          "Storing only a cookie digest means the cookie never reaches the browser even if someone reads the sessions table.",
          "Storing only a cookie digest means a database read alone lacks the raw cookie even if someone reads the sessions table.",
          "Storing only a cookie digest means the user need not authenticate later even if someone reads the sessions table.",
          "Storing only a cookie digest means the password can be recovered from it even if someone reads the sessions table."
        ],
        "answer": 1,
        "explanation": "The random bearer token is sent to the browser; its database representation is one-way."
      },
      {
        "prompt": "If password validation fails, when do registration rows appear?",
        "options": [
          "If request password validation fails, after a workspace is inserted in users, workspaces, memberships, and sessions.",
          "If request password validation fails, after a session is inserted in users, workspaces, memberships, and sessions.",
          "If request password validation fails, after a worker retries the request in users, workspaces, memberships, and sessions.",
          "If request password validation fails, they never reach the insert path in users, workspaces, memberships, and sessions."
        ],
        "answer": 3,
        "explanation": "Request validation rejects malformed credentials before the transactional registration writes."
      },
      {
        "prompt": "Which action is outside this registration transaction?",
        "options": [
          "Fetching Confluence source pages is separate from the application server transaction that creates local registration rows.",
          "Creating the owner membership is separate from the application server transaction that creates local registration rows.",
          "Inserting the local user is separate from the application server transaction that creates local registration rows.",
          "Inserting a browser session is separate from the application server transaction that creates local registration rows."
        ],
        "answer": 0,
        "explanation": "Registration establishes local identity; page fetching belongs to later worker import flows."
      },
      {
        "prompt": "The application server hashes a password, then users.email conflicts with an existing row. What survives?",
        "options": [
          "The application server keeps workspaces but removes only the colliding users insert.",
          "The database keeps sessions but waits for a later memberships repair.",
          "The worker retries the users insert while the other three rows commit.",
          "The application server rolls back users, workspaces, memberships, and sessions inserts together."
        ],
        "answer": 3,
        "explanation": "A single transaction covers all four row writes, so an email conflict leaves none."
      },
      {
        "prompt": "The browser closes after registration commits but before using its cookie. What remains?",
        "options": [
          "The application server rolls back registration because the browser did not send another request.",
          "The committed users, workspaces, memberships, and sessions rows remain available for authentication.",
          "The worker removes the new workspaces row after the browser closes.",
          "The sessions row disappears immediately because the cookie was not used."
        ],
        "answer": 1,
        "explanation": "The transaction commits before the response; a closed browser does not undo durable rows."
      },
      {
        "prompt": "An attacker reads sessions.token_hash but not the browser cookie. What can they present?",
        "options": [
          "The digest lets the attacker reconstruct the exact raw cookie from sessions.",
          "The digest grants owner membership without checking users or workspaces.",
          "The digest alone does not supply the random bearer token required for authentication.",
          "The digest can be used as the password_hash for users login."
        ],
        "answer": 2,
        "explanation": "A one-way session digest is not the raw bearer token sent to the browser."
      },
      {
        "prompt": "A new user is created, but memberships insert fails. What does the application server return as durable state?",
        "options": [
          "The registration transaction rolls back users and workspaces along with the failed membership.",
          "The users row remains and receives owner role on the next authenticated request.",
          "The workspaces row remains while sessions is inserted without a membership.",
          "The worker inserts a fallback membership after registration returns success."
        ],
        "answer": 0,
        "explanation": "Membership is part of the same transaction as user, workspace, and session creation."
      },
      {
        "prompt": "Why is a returned cookie insufficient if owner membership never committed?",
        "options": [
          "The session cookie embeds owner role and therefore bypasses memberships entirely.",
          "The browser can supply an owner flag to replace the missing membership.",
          "The worker assigns owner role when the first import job is claimed.",
          "The authentication join needs memberships to link that user to the selected workspaces row."
        ],
        "answer": 3,
        "explanation": "Session lookup joins membership at request time, so no membership means no usable identity."
      }
    ]
  },
  "authenticate-a-request": {
    "basic": [
      {
        "prompt": "A request presents a cookie but no user ID. What is hashed for the identity lookup?",
        "options": [
          "The application server hashes the user ID from the cookie before comparing it with sessions.token_hash.",
          "The application server hashes the presented session cookie before comparing it with sessions.token_hash.",
          "The application server hashes the workspace ID from the cookie before comparing it with sessions.token_hash.",
          "The application server hashes the email address from the cookie before comparing it with sessions.token_hash."
        ],
        "answer": 1,
        "explanation": "The cookie digest is compared with sessions.token_hash during identity resolution."
      },
      {
        "prompt": "A cookie identifies a user who belongs to two workspaces. Which row decides the current workspace?",
        "options": [
          "The memberships row determines the workspace selected for this cookie-backed application request.",
          "The users row determines the workspace selected for this cookie-backed application request.",
          "The workspaces row determines the workspace selected for this cookie-backed application request.",
          "The sessions row determines the workspace selected for this cookie-backed application request."
        ],
        "answer": 3,
        "explanation": "The session row links a user to the workspace selected when the cookie was issued."
      },
      {
        "prompt": "The selected workspace is known, but an endpoint needs the user's role. Which row supplies it?",
        "options": [
          "The users row supplies the role used by the endpoint after the application server resolves its session.",
          "The sessions row supplies the role used by the endpoint after the application server resolves its session.",
          "The memberships row supplies the role used by the endpoint after the application server resolves its session.",
          "The workspaces row supplies the role used by the endpoint after the application server resolves its session."
        ],
        "answer": 2,
        "explanation": "The membership join returns owner or member for the selected workspace."
      },
      {
        "prompt": "What is the persistent effect of ordinary authentication?",
        "options": [
          "Ordinary authentication produces no table row is updated in sessions, users, workspaces, and memberships.",
          "Ordinary authentication produces the session expiry extends in sessions, users, workspaces, and memberships.",
          "Ordinary authentication produces the role is copied to sessions in sessions, users, workspaces, and memberships.",
          "Ordinary authentication produces the workspace name is refreshed in sessions, users, workspaces, and memberships."
        ],
        "answer": 0,
        "explanation": "Identity lookup reads rows and builds an in-memory identity without renewing the session."
      },
      {
        "prompt": "A stored cookie digest matches, but the session is old. Which condition still decides usability?",
        "options": [
          "The session remains usable only if its creation time was recent when the application queries sessions.",
          "The session remains usable only if its expiry is still in the future when the application queries sessions.",
          "The session remains usable only if its workspace was created recently when the application queries sessions.",
          "The session remains usable only if its role was assigned recently when the application queries sessions."
        ],
        "answer": 1,
        "explanation": "The lookup requires sessions.expires_at to be later than database now()."
      },
      {
        "prompt": "In authenticate a request, Browser has completed the action 'Sends rag_session cookie'. Which actor or table acts next?",
        "options": [
          "Server hash carries out \"SHA-256 of token in memory\" after Browser completes \"Sends rag_session cookie\".",
          "Browser begins the flow with the operation \"Sends rag_session cookie\" before Server hash starts.",
          "sessions carries out \"Find unexpired digest\" after Server hash completes \"SHA-256 of token in memory\".",
          "users carries out \"Read account\" after sessions completes \"Find unexpired digest\"."
        ],
        "answer": 0,
        "explanation": "The next documented stage is Server hash: SHA-256 of token in memory. This follows Browser in the execution path."
      },
      {
        "prompt": "In authenticate a request, Server hash has completed the action 'SHA-256 of token in memory'. Which actor or table acts next?",
        "options": [
          "Server hash carries out \"SHA-256 of token in memory\" after Browser completes \"Sends rag_session cookie\".",
          "users carries out \"Read account\" after sessions completes \"Find unexpired digest\".",
          "sessions carries out \"Find unexpired digest\" after Server hash completes \"SHA-256 of token in memory\".",
          "workspaces carries out \"Read selected tenant\" after users completes \"Read account\"."
        ],
        "answer": 2,
        "explanation": "The next documented stage is sessions: Find unexpired digest. This follows Server hash in the execution path."
      },
      {
        "prompt": "In authenticate a request, sessions has completed the action 'Find unexpired digest'. Which actor or table acts next?",
        "options": [
          "sessions carries out \"Find unexpired digest\" after Server hash completes \"SHA-256 of token in memory\".",
          "workspaces carries out \"Read selected tenant\" after users completes \"Read account\".",
          "memberships carries out \"Confirm role\" after workspaces completes \"Read selected tenant\".",
          "users carries out \"Read account\" after sessions completes \"Find unexpired digest\"."
        ],
        "answer": 3,
        "explanation": "The next documented stage is users: Read account. This follows sessions in the execution path."
      },
      {
        "prompt": "In authenticate a request, users has completed the action 'Read account'. Which actor or table acts next?",
        "options": [
          "users carries out \"Read account\" after sessions completes \"Find unexpired digest\".",
          "workspaces carries out \"Read selected tenant\" after users completes \"Read account\".",
          "memberships carries out \"Confirm role\" after workspaces completes \"Read selected tenant\".",
          "Browser begins the flow with the operation \"Sends rag_session cookie\" before Server hash starts."
        ],
        "answer": 1,
        "explanation": "The next documented stage is workspaces: Read selected tenant. This follows users in the execution path."
      },
      {
        "prompt": "In authenticate a request, workspaces has completed the action 'Read selected tenant'. Which actor or table acts next?",
        "options": [
          "memberships carries out \"Confirm role\" after workspaces completes \"Read selected tenant\".",
          "workspaces carries out \"Read selected tenant\" after users completes \"Read account\".",
          "Browser begins the flow with the operation \"Sends rag_session cookie\" before Server hash starts.",
          "Server hash carries out \"SHA-256 of token in memory\" after Browser completes \"Sends rag_session cookie\"."
        ],
        "answer": 0,
        "explanation": "The next documented stage is memberships: Confirm role. This follows workspaces in the execution path."
      }
    ],
    "medium": [
      {
        "prompt": "Why does identity resolution join memberships?",
        "options": [
          "The application server joins memberships to create a new owner role while resolving an otherwise valid session.",
          "The application server joins memberships to refresh the session cookie while resolving an otherwise valid session.",
          "The application server joins memberships to confirm current workspace access while resolving an otherwise valid session.",
          "The application server joins memberships to load a Confluence page while resolving an otherwise valid session."
        ],
        "answer": 2,
        "explanation": "A surviving session is insufficient if membership in its selected workspace was removed."
      },
      {
        "prompt": "What does tenant_context change for an endpoint query?",
        "options": [
          "The tenant_context helper changes a transaction-local tenant setting before the endpoint queries tenant-scoped rows.",
          "The tenant_context helper changes the workspaces primary key before the endpoint queries tenant-scoped rows.",
          "The tenant_context helper changes the user's email domain before the endpoint queries tenant-scoped rows.",
          "The tenant_context helper changes the session cookie digest before the endpoint queries tenant-scoped rows."
        ],
        "answer": 0,
        "explanation": "It sets app.tenant_id for row-level policies without changing a durable table column."
      },
      {
        "prompt": "What happens if the cookie digest matches but membership is gone?",
        "options": [
          "If membership disappears, the request becomes a guest import despite a matching sessions.token_hash value.",
          "If membership disappears, the role falls back to owner despite a matching sessions.token_hash value.",
          "If membership disappears, the browser chooses another workspace despite a matching sessions.token_hash value.",
          "If membership disappears, identity resolution rejects the session despite a matching sessions.token_hash value."
        ],
        "answer": 3,
        "explanation": "The join returns no valid identity when the selected workspace membership is missing."
      },
      {
        "prompt": "Which data is returned in the in-memory Identity object?",
        "options": [
          "The application server constructs CurrentIdentity with only the raw cookie token from joined identity rows.",
          "The application server constructs CurrentIdentity with user, workspace, role, and labels from joined identity rows.",
          "The application server constructs CurrentIdentity with only the workspace name from joined identity rows.",
          "The application server constructs CurrentIdentity with only the password hash from joined identity rows."
        ],
        "answer": 1,
        "explanation": "The joined rows supply IDs, role, email, and workspace name for later endpoint checks."
      },
      {
        "prompt": "When does authentication grant permission to start an import?",
        "options": [
          "Authentication permits import creation whenever the cookie has not expired after the endpoint applies its role gate.",
          "Authentication permits import creation whenever a workspace exists after the endpoint applies its role gate.",
          "Authentication permits import creation only after the endpoint checks owner role after the endpoint applies its role gate.",
          "Authentication permits import creation whenever the user has an email after the endpoint applies its role gate."
        ],
        "answer": 2,
        "explanation": "Authentication identifies the viewer; privileged actions still enforce their own role requirements."
      },
      {
        "prompt": "At the sessions.token_hash checkpoint in authenticate a request, which database operation matches the documented field map?",
        "options": [
          "The application server inserts sessions.token_hash as part of a newly committed database row.",
          "The application server reads sessions.token_hash as a guard while leaving its persisted value unchanged.",
          "The application server updates sessions.token_hash on an existing row after the required checks.",
          "The application server deletes the sessions row carrying token_hash after the operation succeeds."
        ],
        "answer": 1,
        "explanation": "The field map describes sessions.token_hash as 'read and validate'. In this flow that is a read operation."
      },
      {
        "prompt": "At the sessions.expires_at checkpoint in authenticate a request, which database operation matches the documented field map?",
        "options": [
          "The application server inserts sessions.expires_at as part of a newly committed database row.",
          "The application server updates sessions.expires_at on an existing row after the required checks.",
          "The application server deletes the sessions row carrying expires_at after the operation succeeds.",
          "The application server reads sessions.expires_at as a guard while leaving its persisted value unchanged."
        ],
        "answer": 3,
        "explanation": "The field map describes sessions.expires_at as 'read and validate'. In this flow that is a read operation."
      },
      {
        "prompt": "At the users.id checkpoint in authenticate a request, which database operation matches the documented field map?",
        "options": [
          "The application server reads users.id as a guard while leaving its persisted value unchanged.",
          "The application server inserts users.id as part of a newly committed database row.",
          "The application server updates users.id on an existing row after the required checks.",
          "The application server deletes the users row carrying id after the operation succeeds."
        ],
        "answer": 0,
        "explanation": "The field map describes users.id as 'read identity'. In this flow that is a read operation."
      },
      {
        "prompt": "At the users.email checkpoint in authenticate a request, which database operation matches the documented field map?",
        "options": [
          "The application server inserts users.email as part of a newly committed database row.",
          "The application server updates users.email on an existing row after the required checks.",
          "The application server reads users.email as a guard while leaving its persisted value unchanged.",
          "The application server deletes the users row carrying email after the operation succeeds."
        ],
        "answer": 2,
        "explanation": "The field map describes users.email as 'read identity'. In this flow that is a read operation."
      },
      {
        "prompt": "At the workspaces.id checkpoint in authenticate a request, which database operation matches the documented field map?",
        "options": [
          "The application server inserts workspaces.id as part of a newly committed database row.",
          "The application server reads workspaces.id as a guard while leaving its persisted value unchanged.",
          "The application server updates workspaces.id on an existing row after the required checks.",
          "The application server deletes the workspaces row carrying id after the operation succeeds."
        ],
        "answer": 1,
        "explanation": "The field map describes workspaces.id as 'read tenant'. In this flow that is a read operation."
      }
    ],
    "hard": [
      {
        "prompt": "A client submits another workspace ID with a valid cookie. What controls access?",
        "options": [
          "A submitted workspace ID does not override the submitted workspace ID alone; the application server derives tenant access from joined rows.",
          "A submitted workspace ID does not override the latest workspace created; the application server derives tenant access from joined rows.",
          "A submitted workspace ID does not override the first matching email domain; the application server derives tenant access from joined rows.",
          "A submitted workspace ID does not override the cookie's workspace and membership; the application server derives tenant access from joined rows."
        ],
        "answer": 3,
        "explanation": "A browser-supplied tenant ID is not proof of authority; the server uses joined identity rows."
      },
      {
        "prompt": "What if the cookie hash is unknown although a user row exists?",
        "options": [
          "When the cookie hash is absent from sessions, a replacement session is inserted even if users contains an account.",
          "When the cookie hash is absent from sessions, the request is unauthorized even if users contains an account.",
          "When the cookie hash is absent from sessions, the user is assigned member role even if users contains an account.",
          "When the cookie hash is absent from sessions, the workspace is deleted even if users contains an account."
        ],
        "answer": 1,
        "explanation": "The session lookup requires a matching unexpired digest, not merely an existing account."
      },
      {
        "prompt": "Why can a removed user invalidate an otherwise unexpired session?",
        "options": [
          "A removed user invalidates a session because the identity query joins users during application identity resolution.",
          "A removed user invalidates a session because the cookie stores the whole user row during application identity resolution.",
          "A removed user invalidates a session because the worker revokes every cookie during application identity resolution.",
          "A removed user invalidates a session because the workspace name is missing during application identity resolution."
        ],
        "answer": 0,
        "explanation": "The join requires the linked user row to exist at request time."
      },
      {
        "prompt": "What does a successful read do to sessions.expires_at?",
        "options": [
          "After a successful identity read, it advances it by seven days because ordinary authentication has no sliding renewal.",
          "After a successful identity read, it changes it to the current time because ordinary authentication has no sliding renewal.",
          "After a successful identity read, it leaves the timestamp unchanged because ordinary authentication has no sliding renewal.",
          "After a successful identity read, it copies the workspace expiry because ordinary authentication has no sliding renewal."
        ],
        "answer": 2,
        "explanation": "Ordinary authentication does not implement sliding expiry or a last-seen update."
      },
      {
        "prompt": "Which path is separate from normal cookie authentication?",
        "options": [
          "A membership join for the cookie is a separate path from normal cookie-backed application authentication.",
          "Checking the session expiry is a separate path from normal cookie-backed application authentication.",
          "Hashing the presented bearer token is a separate path from normal cookie-backed application authentication.",
          "Development-only guest provisioning is a separate path from normal cookie-backed application authentication."
        ],
        "answer": 3,
        "explanation": "The development browser can create a guest workspace after a 401, but that is distinct from ordinary identity lookup."
      },
      {
        "prompt": "A session digest matches, but memberships was removed yesterday. What should this request receive?",
        "options": [
          "The application server assigns member role because the session digest still matches.",
          "The worker restores the deleted membership before the endpoint runs.",
          "The application server rejects identity because the selected workspace membership join returns no row.",
          "The browser chooses any other workspace listed on its request body."
        ],
        "answer": 2,
        "explanation": "A valid token alone does not replace current membership in the selected workspace."
      },
      {
        "prompt": "A request supplies a valid cookie and another workspace ID in JSON. Which tenant is used?",
        "options": [
          "The application server uses sessions.workspace_id after joining its matching memberships row.",
          "The application server trusts the workspace ID supplied in the browser payload.",
          "The worker chooses the most recently created workspaces row for the user.",
          "The database derives tenant ownership from the email domain in users."
        ],
        "answer": 0,
        "explanation": "Browser-supplied tenant IDs do not prove authority; the joined session identity does."
      },
      {
        "prompt": "An endpoint calls tenant_context after authentication. What changed durably?",
        "options": [
          "The workspaces primary key changed to the selected app.tenant_id value.",
          "No table column changed; app.tenant_id is a transaction-local setting for later RLS checks.",
          "The sessions expiry advanced when tenant_context set the current workspace.",
          "The memberships role was copied into every tenant-scoped table row."
        ],
        "answer": 1,
        "explanation": "Tenant context configures a transaction setting rather than updating persistent rows."
      },
      {
        "prompt": "A successful request reads identity repeatedly over a week. When does expiry advance?",
        "options": [
          "The application server adds seven days to sessions.expires_at after each read.",
          "The worker extends sessions.expires_at when any import job is running.",
          "The browser changes sessions.expires_at on the database row by resending the same cookie.",
          "Ordinary application authentication leaves sessions.expires_at unchanged on every successful identity read."
        ],
        "answer": 3,
        "explanation": "This implementation does not use sliding expiry or last-seen updates."
      },
      {
        "prompt": "A user row is deleted while its session expiry remains in the future. What follows?",
        "options": [
          "The application server accepts the cookie until sessions.expires_at is reached.",
          "The worker recreates users from the password hash in sessions.",
          "The application server rejects the cookie because the sessions-to-users join no longer succeeds.",
          "The browser supplies the missing email to complete the session join."
        ],
        "answer": 2,
        "explanation": "Session validity requires an existing linked user row at request time."
      }
    ]
  },
  "create-a-tenant-note": {
    "basic": [
      {
        "prompt": "Alex posts a note with a forged workspace ID. Which source decides the inserted tenant?",
        "options": [
          "The browser's supplied workspace ID supplies notes.tenant_id when Alex submits a note with a forged workspace ID.",
          "The note's generated primary key supplies notes.tenant_id when Alex submits a note with a forged workspace ID.",
          "The authenticated server identity supplies notes.tenant_id when Alex submits a note with a forged workspace ID.",
          "The last selected workspace name supplies notes.tenant_id when Alex submits a note with a forged workspace ID."
        ],
        "answer": 2,
        "explanation": "The note's tenant_id comes from the verified session identity, not an arbitrary browser value."
      },
      {
        "prompt": "Alex saves a workspace note. Where does its title and body become durable?",
        "options": [
          "The application server persists the submitted title and body a row in the notes table.",
          "The application server persists the submitted title and body a row in conversations.",
          "The application server persists the submitted title and body a row in conversation_turns.",
          "The application server persists the submitted title and body a row in document_versions."
        ],
        "answer": 0,
        "explanation": "The application server inserts title and body into the tenant-scoped notes table."
      },
      {
        "prompt": "What does the note endpoint do to the session row?",
        "options": [
          "The note endpoint extends its expiry by a week while inserting a tenant-scoped notes row.",
          "The note endpoint changes its selected workspace while inserting a tenant-scoped notes row.",
          "The note endpoint adds the note ID to its row while inserting a tenant-scoped notes row.",
          "The note endpoint reads identity without updating it while inserting a tenant-scoped notes row."
        ],
        "answer": 3,
        "explanation": "Authentication precedes the note insert, but the note flow does not modify sessions."
      },
      {
        "prompt": "A note insert crosses a tenant boundary. Which column does the RLS policy compare?",
        "options": [
          "The notes row-level security policy compares notes.created_at against the transaction-local app.tenant_id setting.",
          "The notes row-level security policy compares notes.tenant_id against the transaction-local app.tenant_id setting.",
          "The notes row-level security policy compares notes.title against the transaction-local app.tenant_id setting.",
          "The notes row-level security policy compares notes.id against the transaction-local app.tenant_id setting."
        ],
        "answer": 1,
        "explanation": "The tenant ID is checked against the transaction-local workspace setting by row-level security."
      },
      {
        "prompt": "What is returned after a successful note insert?",
        "options": [
          "After INSERT RETURNING, the browser receives only a success flag without the row for the new notes row.",
          "After INSERT RETURNING, the browser receives the submitted note without its ID for the new notes row.",
          "After INSERT RETURNING, the browser receives the created note with generated metadata for the new notes row.",
          "After INSERT RETURNING, the browser receives the prior note list without the new row for the new notes row."
        ],
        "answer": 2,
        "explanation": "INSERT RETURNING provides the note ID and timestamp along with submitted content."
      },
      {
        "prompt": "In create a tenant note, Browser has completed the action 'Posts title and body'. Which actor or table acts next?",
        "options": [
          "Browser begins the flow with the operation \"Posts title and body\" before Identity lookup starts.",
          "Identity lookup carries out \"Resolve cookie, user, workspace\" after Browser completes \"Posts title and body\".",
          "Tenant context carries out \"Set app.tenant_id for transaction\" after Identity lookup completes \"Resolve cookie, user, workspace\".",
          "notes carries out \"Insert row under RLS\" after Tenant context completes \"Set app.tenant_id for transaction\"."
        ],
        "answer": 1,
        "explanation": "The next documented stage is Identity lookup: Resolve cookie, user, workspace. This follows Browser in the execution path."
      },
      {
        "prompt": "In create a tenant note, Identity lookup has completed the action 'Resolve cookie, user, workspace'. Which actor or table acts next?",
        "options": [
          "Identity lookup carries out \"Resolve cookie, user, workspace\" after Browser completes \"Posts title and body\".",
          "notes carries out \"Insert row under RLS\" after Tenant context completes \"Set app.tenant_id for transaction\".",
          "Response carries out \"Return id and created_at\" after notes completes \"Insert row under RLS\".",
          "Tenant context carries out \"Set app.tenant_id for transaction\" after Identity lookup completes \"Resolve cookie, user, workspace\"."
        ],
        "answer": 3,
        "explanation": "The next documented stage is Tenant context: Set app.tenant_id for transaction. This follows Identity lookup in the execution path."
      },
      {
        "prompt": "In create a tenant note, Tenant context has completed the action 'Set app.tenant_id for transaction'. Which actor or table acts next?",
        "options": [
          "notes carries out \"Insert row under RLS\" after Tenant context completes \"Set app.tenant_id for transaction\".",
          "Tenant context carries out \"Set app.tenant_id for transaction\" after Identity lookup completes \"Resolve cookie, user, workspace\".",
          "Response carries out \"Return id and created_at\" after notes completes \"Insert row under RLS\".",
          "Browser begins the flow with the operation \"Posts title and body\" before Identity lookup starts."
        ],
        "answer": 0,
        "explanation": "The next documented stage is notes: Insert row under RLS. This follows Tenant context in the execution path."
      },
      {
        "prompt": "In create a tenant note, notes has completed the action 'Insert row under RLS'. Which actor or table acts next?",
        "options": [
          "notes carries out \"Insert row under RLS\" after Tenant context completes \"Set app.tenant_id for transaction\".",
          "Browser begins the flow with the operation \"Posts title and body\" before Identity lookup starts.",
          "Response carries out \"Return id and created_at\" after notes completes \"Insert row under RLS\".",
          "Identity lookup carries out \"Resolve cookie, user, workspace\" after Browser completes \"Posts title and body\"."
        ],
        "answer": 2,
        "explanation": "The next documented stage is Response: Return id and created_at. This follows notes in the execution path."
      },
      {
        "prompt": "After create a tenant note reaches its final stage, what operation is visible on notes-return.id?",
        "options": [
          "The application server reads notes-return.id as a guard while leaving its persisted value unchanged.",
          "The application server inserts notes-return.id as part of a newly committed database row.",
          "The application server updates notes-return.id on an existing row after the required checks.",
          "The application server deletes the notes-return row carrying id after the operation succeeds."
        ],
        "answer": 1,
        "explanation": "The field map labels notes-return.id as generated and returned at the final stage."
      }
    ],
    "medium": [
      {
        "prompt": "Why does the server set app.tenant_id before the insert?",
        "options": [
          "The application sets app.tenant_id to assign a worker claim before attempting the notes insert.",
          "The application sets app.tenant_id to refresh OAuth credentials before attempting the notes insert.",
          "The application sets app.tenant_id to reset the session expiry before attempting the notes insert.",
          "The application sets app.tenant_id to activate the notes RLS check before attempting the notes insert."
        ],
        "answer": 3,
        "explanation": "The policy compares notes.tenant_id to that transaction-local tenant setting."
      },
      {
        "prompt": "If the browser submits a different tenant ID, what should prevail?",
        "options": [
          "If the browser supplies another tenant ID, the submitted tenant ID for the inserted notes row.",
          "If the browser supplies another tenant ID, the authenticated workspace ID for the inserted notes row.",
          "If the browser supplies another tenant ID, the last accessed workspace name for the inserted notes row.",
          "If the browser supplies another tenant ID, the note's generated ID for the inserted notes row."
        ],
        "answer": 1,
        "explanation": "The server derives tenant ownership from CurrentIdentity rather than trusting request-controlled fields."
      },
      {
        "prompt": "Which database values are generated rather than supplied in the payload?",
        "options": [
          "The database generates note ID and creation timestamp while the request supplies title and body.",
          "The database generates note title and body while the request supplies title and body.",
          "The database generates workspace ID and role while the request supplies title and body.",
          "The database generates session digest and expiry while the request supplies title and body."
        ],
        "answer": 0,
        "explanation": "The INSERT returns defaults for id and created_at; title and body are the request content."
      },
      {
        "prompt": "What happens when another workspace lists notes?",
        "options": [
          "When another workspace lists notes, the note changes tenant automatically because tenant row-level security applies.",
          "When another workspace lists notes, the browser receives its body only because tenant row-level security applies.",
          "When another workspace lists notes, the tenant policy hides this note because tenant row-level security applies.",
          "When another workspace lists notes, the worker copies a summary instead because tenant row-level security applies."
        ],
        "answer": 2,
        "explanation": "Tenant-scoped reads use the authenticated workspace context and row-level policy."
      },
      {
        "prompt": "What happens to a note if its insert transaction fails?",
        "options": [
          "If the notes insert fails, its title remains without a body after its transaction rolls back.",
          "If the notes insert fails, its body moves to the jobs table after its transaction rolls back.",
          "If the notes insert fails, its tenant becomes a guest workspace after its transaction rolls back.",
          "If the notes insert fails, no partial note is committed after its transaction rolls back."
        ],
        "answer": 3,
        "explanation": "The context-managed transaction rolls back an unsuccessful note write."
      },
      {
        "prompt": "At the sessions.token_hash checkpoint in create a tenant note, which database operation matches the documented field map?",
        "options": [
          "The application server inserts sessions.token_hash as part of a newly committed database row.",
          "The application server updates sessions.token_hash on an existing row after the required checks.",
          "The application server reads sessions.token_hash as a guard while leaving its persisted value unchanged.",
          "The application server deletes the sessions row carrying token_hash after the operation succeeds."
        ],
        "answer": 2,
        "explanation": "The field map describes sessions.token_hash as 'read'. In this flow that is a read operation."
      },
      {
        "prompt": "At the sessions.workspace_id checkpoint in create a tenant note, which database operation matches the documented field map?",
        "options": [
          "The application server reads sessions.workspace_id as a guard while leaving its persisted value unchanged.",
          "The application server inserts sessions.workspace_id as part of a newly committed database row.",
          "The application server updates sessions.workspace_id on an existing row after the required checks.",
          "The application server deletes the sessions row carrying workspace_id after the operation succeeds."
        ],
        "answer": 0,
        "explanation": "The field map describes sessions.workspace_id as 'read'. In this flow that is a read operation."
      },
      {
        "prompt": "At the memberships.role checkpoint in create a tenant note, which database operation matches the documented field map?",
        "options": [
          "The application server inserts memberships.role as part of a newly committed database row.",
          "The application server reads memberships.role as a guard while leaving its persisted value unchanged.",
          "The application server updates memberships.role on an existing row after the required checks.",
          "The application server deletes the memberships row carrying role after the operation succeeds."
        ],
        "answer": 1,
        "explanation": "The field map describes memberships.role as 'read'. In this flow that is a read operation."
      },
      {
        "prompt": "At the notes.tenant_id checkpoint in create a tenant note, which database operation matches the documented field map?",
        "options": [
          "The application server reads notes.tenant_id as a guard while leaving its persisted value unchanged.",
          "The application server updates notes.tenant_id on an existing row after the required checks.",
          "The application server deletes the notes row carrying tenant_id after the operation succeeds.",
          "The application server inserts notes.tenant_id as part of a newly committed database row."
        ],
        "answer": 3,
        "explanation": "The field map describes notes.tenant_id as 'insert'. In this flow that is a insert operation."
      },
      {
        "prompt": "At the notes.title checkpoint in create a tenant note, which database operation matches the documented field map?",
        "options": [
          "The application server reads notes.title as a guard while leaving its persisted value unchanged.",
          "The application server updates notes.title on an existing row after the required checks.",
          "The application server inserts notes.title as part of a newly committed database row.",
          "The application server deletes the notes row carrying title after the operation succeeds."
        ],
        "answer": 2,
        "explanation": "The field map describes notes.title as 'insert'. In this flow that is a insert operation."
      }
    ],
    "hard": [
      {
        "prompt": "Which check blocks a valid cookie whose membership was removed?",
        "options": [
          "The session membership join blocks a note request when its session has lost workspace membership.",
          "The note body's first word blocks a note request when its session has lost workspace membership.",
          "The Confluence site selection blocks a note request when its session has lost workspace membership.",
          "The worker's page checkpoint blocks a note request when its session has lost workspace membership."
        ],
        "answer": 0,
        "explanation": "The session join requires current membership before store.create_note is called."
      },
      {
        "prompt": "A developer bypasses tenant_context but supplies tenant_id. What enforces isolation?",
        "options": [
          "Without tenant_context, the generated note ID when the application role attempts a notes insert.",
          "Without tenant_context, the note title constraint when the application role attempts a notes insert.",
          "Without tenant_context, the RLS tenant setting check when the application role attempts a notes insert.",
          "Without tenant_context, the session cookie's text when the application role attempts a notes insert."
        ],
        "answer": 2,
        "explanation": "The policy's WITH CHECK compares the row tenant to app.tenant_id; a missing setting cannot authorize it."
      },
      {
        "prompt": "Why is creating a note not an import step?",
        "options": [
          "Creating a tenant note is separate from import because it always writes imported_pages first.",
          "Creating a tenant note is separate from import because it writes notes without queuing a worker.",
          "Creating a tenant note is separate from import because it requires an active Confluence grant.",
          "Creating a tenant note is separate from import because it updates document embeddings."
        ],
        "answer": 1,
        "explanation": "The note endpoint has a direct tenant-scoped insert and no job or Confluence work."
      },
      {
        "prompt": "If the note title violates validation, what should be committed?",
        "options": [
          "When note-title validation fails, a row with an empty title from that request reaches the notes table.",
          "When note-title validation fails, a worker retry record from that request reaches the notes table.",
          "When note-title validation fails, a new owner membership from that request reaches the notes table.",
          "When note-title validation fails, no note row from that request from that request reaches the notes table."
        ],
        "answer": 3,
        "explanation": "Invalid input or a database constraint prevents the insert from committing."
      },
      {
        "prompt": "Why is the session read shown before the notes write?",
        "options": [
          "The application reads sessions before notes because it identifies the authorized tenant.",
          "The application reads sessions before notes because it calculates a semantic vector.",
          "The application reads sessions before notes because it creates the note's body text.",
          "The application reads sessions before notes because it purges older imported pages."
        ],
        "answer": 0,
        "explanation": "The current workspace must be resolved before the server can set tenant context and insert."
      },
      {
        "prompt": "Alex submits tenant_id for another workspace with a valid cookie. What is inserted?",
        "options": [
          "The application server inserts notes.tenant_id from Alex's untrusted JSON payload.",
          "The worker rewrites memberships.workspace_id to match the tenant supplied with the note.",
          "The database stores the note without tenant_id until a later list request.",
          "The application server inserts notes.tenant_id from Alex's authenticated workspace identity."
        ],
        "answer": 3,
        "explanation": "The endpoint derives tenant ownership from CurrentIdentity, not a browser field."
      },
      {
        "prompt": "The notes insert fails after app.tenant_id is set. What remains committed?",
        "options": [
          "The note title commits without a body because app.tenant_id was already set.",
          "No notes row commits, and the transaction-local tenant setting ends with the failed transaction.",
          "The worker repairs notes.body when a background job becomes available.",
          "The memberships role is changed to member as an insert fallback."
        ],
        "answer": 1,
        "explanation": "The tenant setting is temporary, and a failed insert leaves no partial note."
      },
      {
        "prompt": "A developer sets notes.tenant_id correctly but omits tenant_context. What happens?",
        "options": [
          "The database infers app.tenant_id from notes.tenant_id and accepts the row.",
          "The browser cookie automatically sets app.tenant_id for every SQL connection.",
          "The row-level WITH CHECK cannot authorize the insert without matching app.tenant_id.",
          "The worker inserts the note using its cross-tenant admin connection."
        ],
        "answer": 2,
        "explanation": "The application role must set transaction-local tenant context for the policy check."
      },
      {
        "prompt": "A note is inserted in workspace A and listed from workspace B. What is visible?",
        "options": [
          "The application query in B cannot see A's notes row under tenant RLS.",
          "The application query in B reads the note but hides only its body.",
          "The worker copies the note title into B before the list returns.",
          "The database moves notes.tenant_id to B when its list query runs."
        ],
        "answer": 0,
        "explanation": "Tenant-scoped reads compare row tenant with the authenticated transaction context."
      },
      {
        "prompt": "Why does notes.created_at matter after the direct write?",
        "options": [
          "The worker uses notes.created_at as the next Confluence page cursor.",
          "The browser uses notes.created_at as an OAuth selection handle for Atlassian.",
          "The database uses notes.created_at to decide the user's owner role.",
          "The application uses notes.created_at to order a bounded recent-note listing."
        ],
        "answer": 3,
        "explanation": "The timestamp supports recent-note retrieval, separate from tenant authorization."
      }
    ]
  },
  "start-atlassian-authorization": {
    "basic": [
      {
        "prompt": "A signed-in member begins OAuth before becoming an owner. Who may initiate this route?",
        "options": [
          "Only a workspace owner may ask the application server to create an oauth_attempts row and OAuth redirect.",
          "Only a site administrator may ask the application server to create an oauth_attempts row and OAuth redirect.",
          "Only a connection owner may ask the application server to create an oauth_attempts row and OAuth redirect.",
          "An authenticated user may ask the application server to create an oauth_attempts row and OAuth redirect."
        ],
        "answer": 3,
        "explanation": "The start route allows an authenticated user; the import start route has a separate owner gate."
      },
      {
        "prompt": "The redirect carries raw OAuth state. Which representation may appear in the database?",
        "options": [
          "The oauth_attempts row stores the raw random state while the redirect carries the raw state.",
          "The oauth_attempts row stores its SHA-256 digest while the redirect carries the raw state.",
          "The oauth_attempts row stores its reversible ciphertext while the redirect carries the raw state.",
          "The oauth_attempts row stores the authorization code digest while the redirect carries the raw state."
        ],
        "answer": 1,
        "explanation": "The browser redirect carries raw state while oauth_attempts stores only state_hash."
      },
      {
        "prompt": "Alex returns from Atlassian 11 minutes after starting. Which deadline has passed?",
        "options": [
          "After Alex returns eleven minutes later, ten minutes for the pending oauth_attempts row.",
          "After Alex returns eleven minutes later, thirty minutes for the pending oauth_attempts row.",
          "After Alex returns eleven minutes later, seven days for the pending oauth_attempts row.",
          "After Alex returns eleven minutes later, one worker lease for the pending oauth_attempts row."
        ],
        "answer": 0,
        "explanation": "oauth_attempts.expires_at is set ten minutes after state creation."
      },
      {
        "prompt": "The browser leaves before selecting a site. Where is the short-lived request recorded?",
        "options": [
          "The application records this unselected OAuth request connections before site selection.",
          "The application records this unselected OAuth request sessions before site selection.",
          "The application records this unselected OAuth request oauth_attempts before site selection.",
          "The application records this unselected OAuth request memberships before site selection."
        ],
        "answer": 2,
        "explanation": "Starting the handshake inserts a temporary attempt, not a selected permanent grant."
      },
      {
        "prompt": "The user clicks Connect Confluence. What should the browser receive now?",
        "options": [
          "The browser receives a local site-selection token after the application server inserts a temporary oauth_attempts row.",
          "The browser receives a completed local connection after the application server inserts a temporary oauth_attempts row.",
          "The browser receives a list of accessible spaces after the application server inserts a temporary oauth_attempts row.",
          "The browser receives an Atlassian authorization redirect after the application server inserts a temporary oauth_attempts row."
        ],
        "answer": 3,
        "explanation": "The server constructs an authorization URL with scopes, client details, and raw state."
      },
      {
        "prompt": "In start atlassian authorization, Browser has completed the action 'Requests Confluence authorization'. Which actor or table acts next?",
        "options": [
          "Browser begins the flow with the operation \"Requests Confluence authorization\" before Application server starts.",
          "Random state carries out \"Generated in memory\" after Application server completes \"Validate config and product\".",
          "Application server carries out \"Validate config and product\" after Browser completes \"Requests Confluence authorization\".",
          "oauth_attempts carries out \"Insert hashed ten-minute attempt\" after Random state completes \"Generated in memory\"."
        ],
        "answer": 2,
        "explanation": "The next documented stage is Application server: Validate config and product. This follows Browser in the execution path."
      },
      {
        "prompt": "In start atlassian authorization, Application server has completed the action 'Validate config and product'. Which actor or table acts next?",
        "options": [
          "Random state carries out \"Generated in memory\" after Application server completes \"Validate config and product\".",
          "Application server carries out \"Validate config and product\" after Browser completes \"Requests Confluence authorization\".",
          "oauth_attempts carries out \"Insert hashed ten-minute attempt\" after Random state completes \"Generated in memory\".",
          "Atlassian authorize carries out \"Browser redirect with raw state\" after oauth_attempts completes \"Insert hashed ten-minute attempt\"."
        ],
        "answer": 0,
        "explanation": "The next documented stage is Random state: Generated in memory. This follows Application server in the execution path."
      },
      {
        "prompt": "In start atlassian authorization, Random state has completed the action 'Generated in memory'. Which actor or table acts next?",
        "options": [
          "Random state carries out \"Generated in memory\" after Application server completes \"Validate config and product\".",
          "oauth_attempts carries out \"Insert hashed ten-minute attempt\" after Random state completes \"Generated in memory\".",
          "Atlassian authorize carries out \"Browser redirect with raw state\" after oauth_attempts completes \"Insert hashed ten-minute attempt\".",
          "Browser begins the flow with the operation \"Requests Confluence authorization\" before Application server starts."
        ],
        "answer": 1,
        "explanation": "The next documented stage is oauth_attempts: Insert hashed ten-minute attempt. This follows Random state in the execution path."
      },
      {
        "prompt": "In start atlassian authorization, oauth_attempts has completed the action 'Insert hashed ten-minute attempt'. Which actor or table acts next?",
        "options": [
          "oauth_attempts carries out \"Insert hashed ten-minute attempt\" after Random state completes \"Generated in memory\".",
          "Browser begins the flow with the operation \"Requests Confluence authorization\" before Application server starts.",
          "Application server carries out \"Validate config and product\" after Browser completes \"Requests Confluence authorization\".",
          "Atlassian authorize carries out \"Browser redirect with raw state\" after oauth_attempts completes \"Insert hashed ten-minute attempt\"."
        ],
        "answer": 3,
        "explanation": "The next documented stage is Atlassian authorize: Browser redirect with raw state. This follows oauth_attempts in the execution path."
      },
      {
        "prompt": "After start atlassian authorization reaches its final stage, what operation is visible on connections.id?",
        "options": [
          "The application server reads connections.id as a guard while leaving its persisted value unchanged.",
          "The application server inserts connections.id as part of a newly committed database row.",
          "The application server leaves connections.id without a new row or a changed stored value.",
          "The application server updates connections.id on an existing row after the required checks."
        ],
        "answer": 2,
        "explanation": "The field map labels connections.id as future selection only at the final stage."
      }
    ],
    "medium": [
      {
        "prompt": "Why does the attempt keep tenant_id and user_id?",
        "options": [
          "The attempt stores tenant_id and user_id to bind the callback to its initiator during the later callback.",
          "The attempt stores tenant_id and user_id to assign source page ownership during the later callback.",
          "The attempt stores tenant_id and user_id to calculate an embedding vector during the later callback.",
          "The attempt stores tenant_id and user_id to identify a worker lease during the later callback."
        ],
        "answer": 0,
        "explanation": "The later callback must match the pending state to the current user and workspace."
      },
      {
        "prompt": "Which value remains absent when OAuth has only started?",
        "options": [
          "An oauth_attempts state hash when only oauth_attempts exists and no site has been selected.",
          "A ten-minute attempt expiry when only oauth_attempts exists and no site has been selected.",
          "A connections row for the site when only oauth_attempts exists and no site has been selected.",
          "A product on the attempt when only oauth_attempts exists and no site has been selected."
        ],
        "answer": 2,
        "explanation": "No permanent site is selected until the callback and selection steps complete."
      },
      {
        "prompt": "Why request offline_access in the authorization URL?",
        "options": [
          "The authorization URL asks for offline_access to let the worker bypass sessions for later grant renewal.",
          "The authorization URL asks for offline_access to obtain renewable credentials for later grant renewal.",
          "The authorization URL asks for offline_access to skip current page access checks for later grant renewal.",
          "The authorization URL asks for offline_access to make the state valid indefinitely for later grant renewal."
        ],
        "answer": 1,
        "explanation": "A refresh token lets the app renew access rather than requiring a fresh user grant for each expiry."
      },
      {
        "prompt": "What does a later start remove for the same user?",
        "options": [
          "A later OAuth start removes all active connections before inserting this user’s new attempt.",
          "A later OAuth start removes completed import runs before inserting this user’s new attempt.",
          "A later OAuth start removes all browser sessions before inserting this user’s new attempt.",
          "A later OAuth start removes expired oauth_attempts rows before inserting this user’s new attempt."
        ],
        "answer": 3,
        "explanation": "The start function cleans up expired attempts before inserting a new one."
      },
      {
        "prompt": "What stops an unsupported product before redirect?",
        "options": [
          "The start route's product check before an unsupported product can reach the Atlassian redirect.",
          "A page-list cursor mismatch before an unsupported product can reach the Atlassian redirect.",
          "A vector index lookup before an unsupported product can reach the Atlassian redirect.",
          "A worker attempt fence before an unsupported product can reach the Atlassian redirect."
        ],
        "answer": 0,
        "explanation": "Only supported products have configured OAuth scopes and a valid start route."
      },
      {
        "prompt": "At the oauth_attempts.state_hash checkpoint in start atlassian authorization, which database operation matches the documented field map?",
        "options": [
          "The application server reads oauth_attempts.state_hash as a guard while leaving its persisted value unchanged.",
          "The application server updates oauth_attempts.state_hash on an existing row after the required checks.",
          "The application server deletes the oauth_attempts row carrying state_hash after the operation succeeds.",
          "The application server inserts oauth_attempts.state_hash as part of a newly committed database row."
        ],
        "answer": 3,
        "explanation": "The field map describes oauth_attempts.state_hash as 'insert digest'. In this flow that is a insert operation."
      },
      {
        "prompt": "At the oauth_attempts.tenant_id checkpoint in start atlassian authorization, which database operation matches the documented field map?",
        "options": [
          "The application server reads oauth_attempts.tenant_id as a guard while leaving its persisted value unchanged.",
          "The application server inserts oauth_attempts.tenant_id as part of a newly committed database row.",
          "The application server updates oauth_attempts.tenant_id on an existing row after the required checks.",
          "The application server deletes the oauth_attempts row carrying tenant_id after the operation succeeds."
        ],
        "answer": 1,
        "explanation": "The field map describes oauth_attempts.tenant_id as 'insert owner scope'. In this flow that is a insert operation."
      },
      {
        "prompt": "At the oauth_attempts.user_id checkpoint in start atlassian authorization, which database operation matches the documented field map?",
        "options": [
          "The application server reads oauth_attempts.user_id as a guard while leaving its persisted value unchanged.",
          "The application server updates oauth_attempts.user_id on an existing row after the required checks.",
          "The application server inserts oauth_attempts.user_id as part of a newly committed database row.",
          "The application server deletes the oauth_attempts row carrying user_id after the operation succeeds."
        ],
        "answer": 2,
        "explanation": "The field map describes oauth_attempts.user_id as 'insert owner scope'. In this flow that is a insert operation."
      },
      {
        "prompt": "At the oauth_attempts.product checkpoint in start atlassian authorization, which database operation matches the documented field map?",
        "options": [
          "The application server inserts oauth_attempts.product as part of a newly committed database row.",
          "The application server reads oauth_attempts.product as a guard while leaving its persisted value unchanged.",
          "The application server updates oauth_attempts.product on an existing row after the required checks.",
          "The application server deletes the oauth_attempts row carrying product after the operation succeeds."
        ],
        "answer": 0,
        "explanation": "The field map describes oauth_attempts.product as 'insert owner scope'. In this flow that is a insert operation."
      },
      {
        "prompt": "At the oauth_attempts.expires_at checkpoint in start atlassian authorization, which database operation matches the documented field map?",
        "options": [
          "The application server reads oauth_attempts.expires_at as a guard while leaving its persisted value unchanged.",
          "The application server updates oauth_attempts.expires_at on an existing row after the required checks.",
          "The application server deletes the oauth_attempts row carrying expires_at after the operation succeeds.",
          "The application server inserts oauth_attempts.expires_at as part of a newly committed database row."
        ],
        "answer": 3,
        "explanation": "The field map describes oauth_attempts.expires_at as 'insert deadline'. In this flow that is a insert operation."
      }
    ],
    "hard": [
      {
        "prompt": "Why is a guessed callback state ineffective?",
        "options": [
          "A guessed callback state fails because the state is derived from the email during server callback lookup.",
          "A guessed callback state fails because only a matching live digest is accepted during server callback lookup.",
          "A guessed callback state fails because the worker signs every callback during server callback lookup.",
          "A guessed callback state fails because the browser supplies an owner role during server callback lookup."
        ],
        "answer": 1,
        "explanation": "The server hashes the returned state and looks for the matching unexpired attempt."
      },
      {
        "prompt": "If the user never returns from Atlassian, what remains?",
        "options": [
          "If the browser never returns from Atlassian, an active connection with no site rather than a durable site grant.",
          "If the browser never returns from Atlassian, a completed import run rather than a durable site grant.",
          "If the browser never returns from Atlassian, a permanent session replacement rather than a durable site grant.",
          "If the browser never returns from Atlassian, a temporary attempt until expiry rather than a durable site grant."
        ],
        "answer": 3,
        "explanation": "Starting OAuth stores only a short-lived attempt; the callback and selection never occur."
      },
      {
        "prompt": "What prevents a missing OAuth secret from yielding a usable attempt?",
        "options": [
          "A later chunk validation pass before the application server creates a usable OAuth attempt.",
          "A scheduled import scan before the application server creates a usable OAuth attempt.",
          "Configuration checks before the start before the application server creates a usable OAuth attempt.",
          "A citation checker on the callback before the application server creates a usable OAuth attempt."
        ],
        "answer": 2,
        "explanation": "The server validates OAuth configuration and application key suitability before starting authorization."
      },
      {
        "prompt": "What does the raw state in the redirect protect?",
        "options": [
          "The raw redirect state protects association of callback with initiated flow across the browser-to-Atlassian handoff.",
          "The raw redirect state protects encryption of every source page body across the browser-to-Atlassian handoff.",
          "The raw redirect state protects ownership of the worker queue claim across the browser-to-Atlassian handoff.",
          "The raw redirect state protects visibility of old chat citations across the browser-to-Atlassian handoff."
        ],
        "answer": 0,
        "explanation": "State ties the browser's later callback to the stored temporary attempt."
      },
      {
        "prompt": "Which later action is required before a connection exists?",
        "options": [
          "Claiming a page batch before the application can insert a permanent connections row.",
          "Selecting an authorized site before the application can insert a permanent connections row.",
          "Exporting an evaluation trace before the application can insert a permanent connections row.",
          "Changing the account password before the application can insert a permanent connections row."
        ],
        "answer": 1,
        "explanation": "The start route alone neither proves site access nor inserts connections."
      },
      {
        "prompt": "The browser returns from Atlassian after the ten-minute attempt deadline. What is valid?",
        "options": [
          "The application server rejects the expired oauth_attempts state before any connection exists.",
          "The application server accepts state because the browser still has its session.",
          "The worker extends oauth_attempts.expires_at when the browser callback arrives from Atlassian.",
          "The database creates connections with a pending grant until the user selects a site."
        ],
        "answer": 0,
        "explanation": "The attempt deadline applies to callback use, independently of browser session life."
      },
      {
        "prompt": "An attacker sees oauth_attempts.state_hash in a database read. What can they send?",
        "options": [
          "The digest itself is accepted as the raw OAuth state by the callback.",
          "The digest can replace an Atlassian authorization code during token exchange.",
          "The digest is insufficient to recreate the raw state required in the callback.",
          "The digest directly grants access to every Confluence site in resources."
        ],
        "answer": 2,
        "explanation": "Only the raw random state travels through the redirect; the database stores its hash."
      },
      {
        "prompt": "An authenticated member starts Confluence authorization. What role check applies now?",
        "options": [
          "The application server requires owner role before inserting any oauth_attempts row.",
          "The worker upgrades the member role while generating Atlassian scopes.",
          "The browser must first create an import_runs row to prove ownership.",
          "The application server accepts an authenticated member; import queueing later requires owner role."
        ],
        "answer": 3,
        "explanation": "This route permits an authenticated user; the import endpoint has its own owner gate."
      },
      {
        "prompt": "The user closes the authorization tab without returning. What persists?",
        "options": [
          "A permanent connections row stores empty credentials until the user retries.",
          "A temporary oauth_attempts row expires without creating a selected connections grant.",
          "A jobs row waits for the worker to finish the OAuth callback.",
          "The memberships role is reset after the ten-minute authorization deadline."
        ],
        "answer": 1,
        "explanation": "Starting OAuth persists only a short-lived attempt, not a selected site."
      },
      {
        "prompt": "OAuth configuration is missing when the user clicks Connect. Which write occurs?",
        "options": [
          "The application server rejects the start before a usable oauth_attempts row is created.",
          "The application server inserts connections with grant_status invalid as a placeholder.",
          "The worker stores a refresh token supplied by the browser as fallback.",
          "The database inserts oauth_attempts and lets the callback discover missing configuration."
        ],
        "answer": 0,
        "explanation": "The route validates configuration and key suitability before starting the handshake."
      }
    ]
  },
  "exchange-oauth-callback": {
    "basic": [
      {
        "prompt": "Atlassian sends a code and state back to the browser. What locates the pending attempt?",
        "options": [
          "The application server uses the returned authorization code to locate the pending oauth_attempts row after Atlassian returns.",
          "The application server uses the returned state value to locate the pending oauth_attempts row after Atlassian returns.",
          "The application server uses the browser's selected site ID to locate the pending oauth_attempts row after Atlassian returns.",
          "The application server uses the user's session cookie to locate the pending oauth_attempts row after Atlassian returns."
        ],
        "answer": 1,
        "explanation": "The server hashes callback state and matches it to a pending oauth_attempts row."
      },
      {
        "prompt": "Two callback requests race with the same state. Which write makes it one-time?",
        "options": [
          "oauth_attempts.expires_at is extended makes a matching oauth_attempts state usable only once in competing callbacks.",
          "oauth_attempts.state_hash is rotated makes a matching oauth_attempts state usable only once in competing callbacks.",
          "connections.grant_status becomes active makes a matching oauth_attempts state usable only once in competing callbacks.",
          "oauth_attempts.consumed_at is set makes a matching oauth_attempts state usable only once in competing callbacks."
        ],
        "answer": 3,
        "explanation": "The state is consumed before the outbound token exchange begins."
      },
      {
        "prompt": "Which service exchanges the authorization code for tokens?",
        "options": [
          "The frontend browser exchanges the authorization code for Atlassian access and refresh tokens.",
          "The import worker exchanges the authorization code for Atlassian access and refresh tokens.",
          "The application server exchanges the authorization code for Atlassian access and refresh tokens.",
          "The database trigger exchanges the authorization code for Atlassian access and refresh tokens."
        ],
        "answer": 2,
        "explanation": "The server posts the code to Atlassian and validates the returned credentials."
      },
      {
        "prompt": "Tokens arrive, but the user has not chosen a site. Where are they kept?",
        "options": [
          "Before site selection, the encrypted token pair is held encrypted fields on oauth_attempts.",
          "Before site selection, the encrypted token pair is held encrypted fields on connections.",
          "Before site selection, the encrypted token pair is held plain fields on oauth_attempts.",
          "Before site selection, the encrypted token pair is held raw values in browser storage."
        ],
        "answer": 0,
        "explanation": "The callback encrypts credentials on the attempt pending site selection."
      },
      {
        "prompt": "What does the browser receive for later site selection?",
        "options": [
          "The browser receives the original OAuth state value to identify the pending, verified site-selection step.",
          "The browser receives a separate random selection handle to identify the pending, verified site-selection step.",
          "The browser receives the selected connection ID to identify the pending, verified site-selection step.",
          "The browser receives the encrypted refresh token to identify the pending, verified site-selection step."
        ],
        "answer": 1,
        "explanation": "The selection handle is returned while only its hash is saved."
      },
      {
        "prompt": "In exchange oauth callback, Browser callback has completed the action 'Code and raw state'. Which actor or table acts next?",
        "options": [
          "oauth_attempts carries out \"Consume matching state\" after Browser callback completes \"Code and raw state\".",
          "Browser callback begins the flow with the operation \"Code and raw state\" before oauth_attempts starts.",
          "Atlassian token API carries out \"Exchange code\" after oauth_attempts completes \"Consume matching state\".",
          "Accessible resources carries out \"Filter valid sites\" after Atlassian token API completes \"Exchange code\"."
        ],
        "answer": 0,
        "explanation": "The next documented stage is oauth_attempts: Consume matching state. This follows Browser callback in the execution path."
      },
      {
        "prompt": "In exchange oauth callback, oauth_attempts has completed the action 'Consume matching state'. Which actor or table acts next?",
        "options": [
          "oauth_attempts carries out \"Consume matching state\" after Browser callback completes \"Code and raw state\".",
          "Accessible resources carries out \"Filter valid sites\" after Atlassian token API completes \"Exchange code\".",
          "Atlassian token API carries out \"Exchange code\" after oauth_attempts completes \"Consume matching state\".",
          "oauth_attempts carries out \"Save encrypted pair and selection hash\" after Accessible resources completes \"Filter valid sites\"."
        ],
        "answer": 2,
        "explanation": "The next documented stage is Atlassian token API: Exchange code. This follows oauth_attempts in the execution path."
      },
      {
        "prompt": "In exchange oauth callback, Atlassian token API has completed the action 'Exchange code'. Which actor or table acts next?",
        "options": [
          "Atlassian token API carries out \"Exchange code\" after oauth_attempts completes \"Consume matching state\".",
          "oauth_attempts carries out \"Save encrypted pair and selection hash\" after Accessible resources completes \"Filter valid sites\".",
          "Browser carries out \"Receive selection handle\" after oauth_attempts completes \"Save encrypted pair and selection hash\".",
          "Accessible resources carries out \"Filter valid sites\" after Atlassian token API completes \"Exchange code\"."
        ],
        "answer": 3,
        "explanation": "The next documented stage is Accessible resources: Filter valid sites. This follows Atlassian token API in the execution path."
      },
      {
        "prompt": "In exchange oauth callback, Accessible resources has completed the action 'Filter valid sites'. Which actor or table acts next?",
        "options": [
          "Accessible resources carries out \"Filter valid sites\" after Atlassian token API completes \"Exchange code\".",
          "oauth_attempts carries out \"Save encrypted pair and selection hash\" after Accessible resources completes \"Filter valid sites\".",
          "Browser carries out \"Receive selection handle\" after oauth_attempts completes \"Save encrypted pair and selection hash\".",
          "Browser callback begins the flow with the operation \"Code and raw state\" before oauth_attempts starts."
        ],
        "answer": 1,
        "explanation": "The next documented stage is oauth_attempts: Save encrypted pair and selection hash. This follows Accessible resources in the execution path."
      },
      {
        "prompt": "In exchange oauth callback, oauth_attempts has completed the action 'Save encrypted pair and selection hash'. Which actor or table acts next?",
        "options": [
          "Browser carries out \"Receive selection handle\" after oauth_attempts completes \"Save encrypted pair and selection hash\".",
          "oauth_attempts carries out \"Save encrypted pair and selection hash\" after Accessible resources completes \"Filter valid sites\".",
          "Browser callback begins the flow with the operation \"Code and raw state\" before oauth_attempts starts.",
          "oauth_attempts carries out \"Consume matching state\" after Browser callback completes \"Code and raw state\"."
        ],
        "answer": 0,
        "explanation": "The next documented stage is Browser: Receive selection handle. This follows oauth_attempts in the execution path."
      }
    ],
    "medium": [
      {
        "prompt": "Why is the attempt marked consumed before calling Atlassian?",
        "options": [
          "The callback marks oauth_attempts consumed to renew the browser session before contacting the Atlassian token API.",
          "The callback marks oauth_attempts consumed to publish document versions before contacting the Atlassian token API.",
          "The callback marks oauth_attempts consumed to prevent callback replay before contacting the Atlassian token API.",
          "The callback marks oauth_attempts consumed to claim the selected site before contacting the Atlassian token API."
        ],
        "answer": 2,
        "explanation": "A second callback cannot reuse the state while the first exchange is in progress."
      },
      {
        "prompt": "What is filtered when available resources are returned?",
        "options": [
          "The application server filters site URLs and product scopes before saving resources for later site selection.",
          "The application server filters workspace note titles before saving resources for later site selection.",
          "The application server filters worker attempt numbers before saving resources for later site selection.",
          "The application server filters chat citation labels before saving resources for later site selection."
        ],
        "answer": 0,
        "explanation": "Only suitable HTTPS Atlassian sites with required product scopes are offered for selection."
      },
      {
        "prompt": "What does selection_hash identify after the callback?",
        "options": [
          "After callback, selection_hash identifies the original browser password rather than a permanent connection.",
          "After callback, selection_hash identifies a Confluence page cursor rather than a permanent connection.",
          "After callback, selection_hash identifies a worker lease generation rather than a permanent connection.",
          "After callback, selection_hash identifies a later site-selection request rather than a permanent connection."
        ],
        "answer": 3,
        "explanation": "A new handle separates site choice from the consumed callback state."
      },
      {
        "prompt": "Which row is still temporary after credentials arrive?",
        "options": [
          "The conversations row remains temporary after Atlassian supplies credentials but before site selection.",
          "The oauth_attempts row remains temporary after Atlassian supplies credentials but before site selection.",
          "The sync_schedules row remains temporary after Atlassian supplies credentials but before site selection.",
          "The document_versions row remains temporary after Atlassian supplies credentials but before site selection."
        ],
        "answer": 1,
        "explanation": "Credentials and resource choices remain on the attempt until a site is selected."
      },
      {
        "prompt": "What happens if the token response lacks renewable credentials?",
        "options": [
          "If the token exchange lacks renewable credentials, a connection is saved with no refresh token instead of creating a grant.",
          "If the token exchange lacks renewable credentials, the worker claims a grant instead of creating a grant.",
          "If the token exchange lacks renewable credentials, the callback rejects it instead of creating a grant.",
          "If the token exchange lacks renewable credentials, the state expiry is extended instead of creating a grant."
        ],
        "answer": 2,
        "explanation": "The server requires a valid access/refresh pair and positive expiry before recording selection state."
      },
      {
        "prompt": "At the oauth_attempts.consumed_at checkpoint in exchange oauth callback, which database operation matches the documented field map?",
        "options": [
          "The application server reads oauth_attempts.consumed_at as a guard while leaving its persisted value unchanged.",
          "The application server updates oauth_attempts.consumed_at on an existing row after the required checks.",
          "The application server inserts oauth_attempts.consumed_at as part of a newly committed database row.",
          "The application server deletes the oauth_attempts row carrying consumed_at after the operation succeeds."
        ],
        "answer": 1,
        "explanation": "The field map describes oauth_attempts.consumed_at as 'null to time'. In this flow that is a update operation."
      },
      {
        "prompt": "At the oauth_attempts.selection_hash checkpoint in exchange oauth callback, which database operation matches the documented field map?",
        "options": [
          "The application server reads oauth_attempts.selection_hash as a guard while leaving its persisted value unchanged.",
          "The application server inserts oauth_attempts.selection_hash as part of a newly committed database row.",
          "The application server deletes the oauth_attempts row carrying selection_hash after the operation succeeds.",
          "The application server updates oauth_attempts.selection_hash on an existing row after the required checks."
        ],
        "answer": 3,
        "explanation": "The field map describes oauth_attempts.selection_hash as 'null to digest'. In this flow that is a update operation."
      },
      {
        "prompt": "At the oauth_attempts.access_cipher checkpoint in exchange oauth callback, which database operation matches the documented field map?",
        "options": [
          "The application server updates oauth_attempts.access_cipher on an existing row after the required checks.",
          "The application server reads oauth_attempts.access_cipher as a guard while leaving its persisted value unchanged.",
          "The application server inserts oauth_attempts.access_cipher as part of a newly committed database row.",
          "The application server deletes the oauth_attempts row carrying access_cipher after the operation succeeds."
        ],
        "answer": 0,
        "explanation": "The field map describes oauth_attempts.access_cipher as 'null to ciphertext'. In this flow that is a update operation."
      },
      {
        "prompt": "At the oauth_attempts.refresh_cipher checkpoint in exchange oauth callback, which database operation matches the documented field map?",
        "options": [
          "The application server reads oauth_attempts.refresh_cipher as a guard while leaving its persisted value unchanged.",
          "The application server inserts oauth_attempts.refresh_cipher as part of a newly committed database row.",
          "The application server updates oauth_attempts.refresh_cipher on an existing row after the required checks.",
          "The application server deletes the oauth_attempts row carrying refresh_cipher after the operation succeeds."
        ],
        "answer": 2,
        "explanation": "The field map describes oauth_attempts.refresh_cipher as 'null to ciphertext'. In this flow that is a update operation."
      },
      {
        "prompt": "At the oauth_attempts.resources checkpoint in exchange oauth callback, which database operation matches the documented field map?",
        "options": [
          "The application server reads oauth_attempts.resources as a guard while leaving its persisted value unchanged.",
          "The application server updates oauth_attempts.resources on an existing row after the required checks.",
          "The application server inserts oauth_attempts.resources as part of a newly committed database row.",
          "The application server deletes the oauth_attempts row carrying resources after the operation succeeds."
        ],
        "answer": 1,
        "explanation": "The field map describes oauth_attempts.resources as 'null to filtered sites and expiry'. In this flow that is a update operation."
      }
    ],
    "hard": [
      {
        "prompt": "If Atlassian fails after state consumption, can the same state be replayed?",
        "options": [
          "After Atlassian fails, yes, until the original expiry because consumed_at was committed before the exchange.",
          "After Atlassian fails, yes, after a worker lease ends because consumed_at was committed before the exchange.",
          "After Atlassian fails, yes, by choosing another site because consumed_at was committed before the exchange.",
          "After Atlassian fails, no, a fresh authorization start is needed because consumed_at was committed before the exchange."
        ],
        "answer": 3,
        "explanation": "Consumed state is a one-use guard; an exchange failure does not reset it."
      },
      {
        "prompt": "How is a callback from a different logged-in user handled?",
        "options": [
          "A callback from a different logged-in user it inherits the attempt's workspace during oauth_attempts lookup.",
          "A callback from a different logged-in user it cannot consume the other's attempt during oauth_attempts lookup.",
          "A callback from a different logged-in user it becomes an anonymous connection during oauth_attempts lookup.",
          "A callback from a different logged-in user it transfers the browser session during oauth_attempts lookup."
        ],
        "answer": 1,
        "explanation": "The update matches state, current user, unconsumed status, and unexpired deadline."
      },
      {
        "prompt": "Why does fetching resources not yet create a connection?",
        "options": [
          "Resource discovery does not insert connections because the user must choose one eligible site still requires user selection.",
          "Resource discovery does not insert connections because the worker must embed a page first still requires user selection.",
          "Resource discovery does not insert connections because the session must expire first still requires user selection.",
          "Resource discovery does not insert connections because a note must be created first still requires user selection."
        ],
        "answer": 0,
        "explanation": "The callback stores eligible choices and encrypted tokens temporarily for explicit site selection."
      },
      {
        "prompt": "Which token value should not appear in a permanent plaintext column?",
        "options": [
          "The resource's display name must remain encrypted rather than appearing in a plaintext database column.",
          "The product identifier must remain encrypted rather than appearing in a plaintext database column.",
          "The Atlassian access token must remain encrypted rather than appearing in a plaintext database column.",
          "The attempt expiry timestamp must remain encrypted rather than appearing in a plaintext database column."
        ],
        "answer": 2,
        "explanation": "Credential fields are encrypted before persistence; visible site labels are metadata."
      },
      {
        "prompt": "What guards a second callback racing the same state?",
        "options": [
          "A random page ordinal guards against two callbacks consuming the same OAuth state.",
          "A chat history citation check guards against two callbacks consuming the same OAuth state.",
          "A daily schedule timestamp guards against two callbacks consuming the same OAuth state.",
          "Conditional consumption of consumed_at guards against two callbacks consuming the same OAuth state."
        ],
        "answer": 3,
        "explanation": "Only the first valid conditional update can mark an unconsumed attempt consumed."
      },
      {
        "prompt": "Two callbacks present the same state at nearly the same time. Which one proceeds?",
        "options": [
          "Both callbacks exchange codes because oauth_attempts remains unmodified until site selection.",
          "The worker merges both token pairs into one connections row immediately.",
          "Only the callback that atomically sets oauth_attempts.consumed_at can exchange the code.",
          "The browser chooses which callback owns the state after both return."
        ],
        "answer": 2,
        "explanation": "The conditional consumption update makes the temporary state one-time."
      },
      {
        "prompt": "Atlassian token exchange fails after the state was consumed. What can be retried?",
        "options": [
          "A fresh authorization start is needed because the consumed state cannot be reused.",
          "The same callback state can be replayed because no connection was created.",
          "The worker resets oauth_attempts.consumed_at when it sees an HTTP failure.",
          "The browser sends the original code directly to the site-selection endpoint."
        ],
        "answer": 0,
        "explanation": "State consumption commits before the outbound token request."
      },
      {
        "prompt": "The code exchange returns access but no refresh token. What is stored?",
        "options": [
          "The application server saves access_cipher and leaves refresh_cipher null for later repair.",
          "The application server rejects the incomplete renewable pair before saving selection credentials.",
          "The worker inserts connections with grant_status active using the access token alone.",
          "The browser stores the missing refresh token in its session cookie."
        ],
        "answer": 1,
        "explanation": "The callback requires a renewable access and refresh pair and positive expiry."
      },
      {
        "prompt": "Accessible resources include a site without Confluence scopes. What reaches selection?",
        "options": [
          "Every resource is kept because the user can choose scopes later in the browser.",
          "The worker writes unscoped sites to connections and marks them invalid.",
          "The browser directly edits oauth_attempts.resources before choosing a cloud ID.",
          "Only filtered HTTPS sites with required product scopes enter oauth_attempts.resources."
        ],
        "answer": 3,
        "explanation": "The callback filters resource URLs and scopes before presenting site choices."
      },
      {
        "prompt": "The callback returns a selection handle, then the browser reloads. Where are credentials?",
        "options": [
          "The raw access and refresh tokens remain in browser local storage until selection.",
          "Connections already contains the permanent site grant before a site was chosen.",
          "Encrypted tokens and selection_hash remain in oauth_attempts until site selection or expiry.",
          "The worker claims a jobs row and recovers tokens from import_runs."
        ],
        "answer": 2,
        "explanation": "The callback stores encrypted temporary credentials, not a permanent connection."
      }
    ]
  },
  "select-an-atlassian-site": {
    "basic": [
      {
        "prompt": "The browser sends its site choice after the callback. What identifies that pending choice?",
        "options": [
          "The browser supplies the original state handle to locate the pending oauth_attempts site choice.",
          "The browser supplies the selection handle to locate the pending oauth_attempts site choice.",
          "The browser supplies the access token value to locate the pending oauth_attempts site choice.",
          "The browser supplies the chosen cloud ID to locate the pending oauth_attempts site choice."
        ],
        "answer": 1,
        "explanation": "The server hashes the browser's handle and finds the matching oauth_attempts row."
      },
      {
        "prompt": "A site choice succeeds and will support later imports. Where is its durable grant stored?",
        "options": [
          "The application stores the durable selected-site grant oauth_attempts after verifying current Atlassian resource access.",
          "The application stores the durable selected-site grant sessions after verifying current Atlassian resource access.",
          "The application stores the durable selected-site grant import_runs after verifying current Atlassian resource access.",
          "The application stores the durable selected-site grant connections after verifying current Atlassian resource access."
        ],
        "answer": 3,
        "explanation": "Site selection inserts or updates the durable connection for the selected cloud site."
      },
      {
        "prompt": "What happens to the selection attempt after success?",
        "options": [
          "After a successful connections upsert, its consumed_at is reset for the consumed selection attempt.",
          "After a successful connections upsert, its selection_hash is rotated for the consumed selection attempt.",
          "After a successful connections upsert, its oauth_attempts row is deleted for the consumed selection attempt.",
          "After a successful connections upsert, its expiry is extended for the consumed selection attempt."
        ],
        "answer": 2,
        "explanation": "Selection consumes and removes the one-time temporary attempt."
      },
      {
        "prompt": "A later import must target the selected Atlassian site. Which connection field supplies that key?",
        "options": [
          "The selected Atlassian site is keyed by the cloud_id field in the connections row.",
          "The selected Atlassian site is keyed by the site_name field in the connections row.",
          "The selected Atlassian site is keyed by the product field in the connections row.",
          "The selected Atlassian site is keyed by the connection ID field in the connections row."
        ],
        "answer": 0,
        "explanation": "The cloud ID is the durable site key for the selected grant."
      },
      {
        "prompt": "Who performs this site selection persistence?",
        "options": [
          "The frontend browser performs the live site validation and connections write.",
          "The application server performs the live site validation and connections write.",
          "The import worker performs the live site validation and connections write.",
          "The OAuth provider performs the live site validation and connections write."
        ],
        "answer": 1,
        "explanation": "The authenticated browser request is handled by the server, not by a background crawl."
      },
      {
        "prompt": "In select an atlassian site, Browser has completed the action 'Sends selection handle and cloud ID'. Which actor or table acts next?",
        "options": [
          "oauth_attempts carries out \"Lock temporary row\" after Browser completes \"Sends selection handle and cloud ID\".",
          "Browser begins the flow with the operation \"Sends selection handle and cloud ID\" before oauth_attempts starts.",
          "Atlassian resources carries out \"Recheck live grant and scopes\" after oauth_attempts completes \"Lock temporary row\".",
          "connections carries out \"Upsert selected site\" after Atlassian resources completes \"Recheck live grant and scopes\"."
        ],
        "answer": 0,
        "explanation": "The next documented stage is oauth_attempts: Lock temporary row. This follows Browser in the execution path."
      },
      {
        "prompt": "In select an atlassian site, oauth_attempts has completed the action 'Lock temporary row'. Which actor or table acts next?",
        "options": [
          "oauth_attempts carries out \"Lock temporary row\" after Browser completes \"Sends selection handle and cloud ID\".",
          "connections carries out \"Upsert selected site\" after Atlassian resources completes \"Recheck live grant and scopes\".",
          "Atlassian resources carries out \"Recheck live grant and scopes\" after oauth_attempts completes \"Lock temporary row\".",
          "oauth_attempts carries out \"Delete consumed selection\" after connections completes \"Upsert selected site\"."
        ],
        "answer": 2,
        "explanation": "The next documented stage is Atlassian resources: Recheck live grant and scopes. This follows oauth_attempts in the execution path."
      },
      {
        "prompt": "In select an atlassian site, Atlassian resources has completed the action 'Recheck live grant and scopes'. Which actor or table acts next?",
        "options": [
          "Atlassian resources carries out \"Recheck live grant and scopes\" after oauth_attempts completes \"Lock temporary row\".",
          "oauth_attempts carries out \"Delete consumed selection\" after connections completes \"Upsert selected site\".",
          "Browser begins the flow with the operation \"Sends selection handle and cloud ID\" before oauth_attempts starts.",
          "connections carries out \"Upsert selected site\" after Atlassian resources completes \"Recheck live grant and scopes\"."
        ],
        "answer": 3,
        "explanation": "The next documented stage is connections: Upsert selected site. This follows Atlassian resources in the execution path."
      },
      {
        "prompt": "In select an atlassian site, connections has completed the action 'Upsert selected site'. Which actor or table acts next?",
        "options": [
          "connections carries out \"Upsert selected site\" after Atlassian resources completes \"Recheck live grant and scopes\".",
          "oauth_attempts carries out \"Delete consumed selection\" after connections completes \"Upsert selected site\".",
          "Browser begins the flow with the operation \"Sends selection handle and cloud ID\" before oauth_attempts starts.",
          "oauth_attempts carries out \"Lock temporary row\" after Browser completes \"Sends selection handle and cloud ID\"."
        ],
        "answer": 1,
        "explanation": "The next documented stage is oauth_attempts: Delete consumed selection. This follows connections in the execution path."
      },
      {
        "prompt": "After select an atlassian site reaches its final stage, what operation is visible on oauth_attempts.id?",
        "options": [
          "The application server deletes the oauth_attempts row carrying id after the operation succeeds.",
          "The application server reads oauth_attempts.id as a guard while leaving its persisted value unchanged.",
          "The application server inserts oauth_attempts.id as part of a newly committed database row.",
          "The application server updates oauth_attempts.id on an existing row after the required checks."
        ],
        "answer": 0,
        "explanation": "The field map labels oauth_attempts.id as delete after selection at the final stage."
      }
    ],
    "medium": [
      {
        "prompt": "Why does the server recheck eligible resources?",
        "options": [
          "The application server rechecks eligible resources to regenerate the browser password before committing connections.",
          "The application server rechecks eligible resources to extend every worker lease before committing connections.",
          "The application server rechecks eligible resources to prevent choosing an unavailable site before committing connections.",
          "The application server rechecks eligible resources to alter the workspace role before committing connections."
        ],
        "answer": 2,
        "explanation": "A stale or forged cloud ID must not be accepted merely because it appears in a browser request."
      },
      {
        "prompt": "What must match when updating an existing connection?",
        "options": [
          "An existing connections row is updated only when tenant, user, product, and cloud site matches the selected site identity.",
          "An existing connections row is updated only when page ordinal and chunk offset matches the selected site identity.",
          "An existing connections row is updated only when job attempt and lease expiry matches the selected site identity.",
          "An existing connections row is updated only when conversation ID and citation label matches the selected site identity."
        ],
        "answer": 0,
        "explanation": "The uniqueness boundary prevents unrelated grants from being overwritten."
      },
      {
        "prompt": "What becomes of encrypted credentials from the attempt?",
        "options": [
          "Encrypted credentials from oauth_attempts they become plain browser storage after site validation succeeds.",
          "Encrypted credentials from oauth_attempts they are copied into every chunk after site validation succeeds.",
          "Encrypted credentials from oauth_attempts they are discarded before site choice after site validation succeeds.",
          "Encrypted credentials from oauth_attempts they move into the connection row after site validation succeeds."
        ],
        "answer": 3,
        "explanation": "The durable selected connection stores encrypted access and refresh tokens."
      },
      {
        "prompt": "Does site selection immediately crawl Confluence pages?",
        "options": [
          "Site selection yes, all spaces are scanned first because page crawling belongs to a later worker import.",
          "Site selection no, import work is queued separately because page crawling belongs to a later worker import.",
          "Site selection yes, the callback embeds every page because page crawling belongs to a later worker import.",
          "Site selection no, pages are stored in sessions because page crawling belongs to a later worker import."
        ],
        "answer": 1,
        "explanation": "Selecting a site creates the grant; a later import request starts page processing."
      },
      {
        "prompt": "What does a successful response need to identify?",
        "options": [
          "The selection response returns a completed source page batch for later import requests.",
          "The selection response returns a new account password for later import requests.",
          "The selection response returns the selected durable connection for later import requests.",
          "The selection response returns an evaluation capture file for later import requests."
        ],
        "answer": 2,
        "explanation": "The connection is the persisted resource needed for later space listing and imports."
      },
      {
        "prompt": "At the oauth_attempts.selection_hash checkpoint in select an atlassian site, which database operation matches the documented field map?",
        "options": [
          "The application server inserts oauth_attempts.selection_hash as part of a newly committed database row.",
          "The application server reads oauth_attempts.selection_hash as a guard while leaving its persisted value unchanged.",
          "The application server updates oauth_attempts.selection_hash on an existing row after the required checks.",
          "The application server deletes the oauth_attempts row carrying selection_hash after the operation succeeds."
        ],
        "answer": 1,
        "explanation": "The field map describes oauth_attempts.selection_hash as 'read and lock'. In this flow that is a read operation."
      },
      {
        "prompt": "At the oauth_attempts.access_expires_at checkpoint in select an atlassian site, which database operation matches the documented field map?",
        "options": [
          "The application server inserts oauth_attempts.access_expires_at as part of a newly committed database row.",
          "The application server updates oauth_attempts.access_expires_at on an existing row after the required checks.",
          "The application server deletes the oauth_attempts row carrying access_expires_at after the operation succeeds.",
          "The application server reads oauth_attempts.access_expires_at as a guard while leaving its persisted value unchanged."
        ],
        "answer": 3,
        "explanation": "The field map describes oauth_attempts.access_expires_at as 'read and lock'. In this flow that is a read operation."
      },
      {
        "prompt": "At the connections.cloud_id checkpoint in select an atlassian site, which database operation matches the documented field map?",
        "options": [
          "The application server inserts or updates connections.cloud_id according to the row identity and source state.",
          "The application server reads connections.cloud_id as a guard while leaving its persisted value unchanged.",
          "The application server inserts connections.cloud_id as part of a newly committed database row.",
          "The application server updates connections.cloud_id on an existing row after the required checks."
        ],
        "answer": 0,
        "explanation": "The field map describes connections.cloud_id as 'insert or update'. In this flow that is a upsert operation."
      },
      {
        "prompt": "At the connections.site_name checkpoint in select an atlassian site, which database operation matches the documented field map?",
        "options": [
          "The application server reads connections.site_name as a guard while leaving its persisted value unchanged.",
          "The application server inserts connections.site_name as part of a newly committed database row.",
          "The application server inserts or updates connections.site_name according to the row identity and source state.",
          "The application server updates connections.site_name on an existing row after the required checks."
        ],
        "answer": 2,
        "explanation": "The field map describes connections.site_name as 'insert or update'. In this flow that is a upsert operation."
      },
      {
        "prompt": "At the connections.site_url checkpoint in select an atlassian site, which database operation matches the documented field map?",
        "options": [
          "The application server reads connections.site_url as a guard while leaving its persisted value unchanged.",
          "The application server inserts or updates connections.site_url according to the row identity and source state.",
          "The application server inserts connections.site_url as part of a newly committed database row.",
          "The application server updates connections.site_url on an existing row after the required checks."
        ],
        "answer": 1,
        "explanation": "The field map describes connections.site_url as 'insert or update'. In this flow that is a upsert operation."
      }
    ],
    "hard": [
      {
        "prompt": "What should happen if a selection handle is reused?",
        "options": [
          "If a selection handle is reused, a duplicate worker claim starts after its oauth_attempts row was deleted.",
          "If a selection handle is reused, the same state is unconsumed after its oauth_attempts row was deleted.",
          "If a selection handle is reused, an old page version is republished after its oauth_attempts row was deleted.",
          "If a selection handle is reused, the attempt is gone, so selection fails after its oauth_attempts row was deleted."
        ],
        "answer": 3,
        "explanation": "Deleting the attempt makes the one-time handle unusable after success."
      },
      {
        "prompt": "If the selected cloud ID is absent from authorized resources, what happens?",
        "options": [
          "When the selected cloud ID is no longer authorized, a connection is marked active anyway in the selection transaction.",
          "When the selected cloud ID is no longer authorized, no connection is committed in the selection transaction.",
          "When the selected cloud ID is no longer authorized, the nearest site is chosen in the selection transaction.",
          "When the selected cloud ID is no longer authorized, a worker decides later in the selection transaction."
        ],
        "answer": 1,
        "explanation": "Selection validates the requested site against eligible resources before writing the grant."
      },
      {
        "prompt": "Why are site selection and OAuth callback separate?",
        "options": [
          "OAuth callback and site selection are separate because a user may choose among authorized sites between the two steps.",
          "OAuth callback and site selection are separate because a worker must own the browser cookie between the two steps.",
          "OAuth callback and site selection are separate because a page scan must precede token exchange between the two steps.",
          "OAuth callback and site selection are separate because a note must hold the token temporarily between the two steps."
        ],
        "answer": 0,
        "explanation": "The callback acquires credentials and candidate sites; selection chooses the durable connection."
      },
      {
        "prompt": "If the connection write fails, what happens to attempt deletion?",
        "options": [
          "If the connections write fails, the attempt is deleted regardless as the database transaction rolls back.",
          "If the connections write fails, a job replaces the connection as the database transaction rolls back.",
          "If the connections write fails, the transaction rolls back both changes as the database transaction rolls back.",
          "If the connections write fails, the browser stores the grant instead as the database transaction rolls back."
        ],
        "answer": 2,
        "explanation": "The selection writes and one-time attempt cleanup are committed together."
      },
      {
        "prompt": "Can another user select this attempt using its cloud ID?",
        "options": [
          "Another user cannot select this attempt because yes, if they share a workspace during the locked lookup.",
          "Another user cannot select this attempt because yes, if the cloud ID is known during the locked lookup.",
          "Another user cannot select this attempt because only if a worker leases the job during the locked lookup.",
          "Another user cannot select this attempt because no, the attempt is bound to its user during the locked lookup."
        ],
        "answer": 3,
        "explanation": "The selection handle and attempt ownership must match the authenticated initiator."
      },
      {
        "prompt": "The browser selects a cloud ID from yesterday's resource snapshot. Atlassian no longer lists it. What happens?",
        "options": [
          "The application server trusts the snapshot and creates an active connections row.",
          "The worker inserts a placeholder imported_pages row for the lost site.",
          "The application server rejects selection without inserting connections or deleting oauth_attempts.",
          "The database deletes oauth_attempts before the application checks current Atlassian resources."
        ],
        "answer": 2,
        "explanation": "Site selection rechecks live resource visibility and scopes inside the transaction."
      },
      {
        "prompt": "Two browser tabs submit the same selection handle. What can commit?",
        "options": [
          "One locked selection can upsert connections and delete oauth_attempts; the other loses the handle.",
          "Both tabs create independent connections rows with identical tenant and cloud IDs.",
          "Both tabs reuse oauth_attempts because deletion occurs only after import completion.",
          "The worker arbitrates the two tabs by claiming their jobs rows first."
        ],
        "answer": 0,
        "explanation": "The locked attempt and deletion make the handoff one-time."
      },
      {
        "prompt": "Alex reconnects an existing site using a fresh OAuth grant. Which ID persists?",
        "options": [
          "A new connections.id must be created and the old source pages duplicated.",
          "The existing connections.id can remain while ciphertext, expiry, and metadata are refreshed.",
          "The oauth_attempts.id becomes the new connection ID after site selection.",
          "The worker changes cloud_id to avoid the unique connection constraint."
        ],
        "answer": 1,
        "explanation": "The upsert targets tenant, user, product, and cloud ID and returns the actual connection ID."
      },
      {
        "prompt": "The connections upsert fails after a valid site check. What happens to the attempt?",
        "options": [
          "The oauth_attempts row is deleted although no permanent connection was created.",
          "The worker inserts a replacement connection from an import_run checkpoint.",
          "The browser's session is deleted to release the selection handle.",
          "The same transaction rolls back oauth_attempts deletion along with the failed connections write."
        ],
        "answer": 3,
        "explanation": "The upsert and temporary-attempt deletion share one database transaction."
      },
      {
        "prompt": "Another user knows a cloud ID but not the attempt owner. Can they select it?",
        "options": [
          "The cloud ID alone lets any workspace member claim the temporary tokens.",
          "The worker assigns the attempt to whichever user owns the current browser tab.",
          "The application locks oauth_attempts by selection hash and user ID, rejecting the other user.",
          "The database selects the oldest attempt with the same product and cloud ID."
        ],
        "answer": 2,
        "explanation": "Selection is bound to the original user and temporary handle, not cloud ID alone."
      }
    ]
  },
  "refresh-an-expired-grant": {
    "basic": [
      {
        "prompt": "A page check finds an expired access token. Which credential enables renewal?",
        "options": [
          "The application server or worker uses the encrypted refresh token to renew an expired Atlassian access token.",
          "The application server or worker uses the expired access token to renew an expired Atlassian access token.",
          "The application server or worker uses the browser session token to renew an expired Atlassian access token.",
          "The application server or worker uses the original OAuth state to renew an expired Atlassian access token."
        ],
        "answer": 0,
        "explanation": "The refresh token is decrypted in memory and exchanged with Atlassian for new credentials."
      },
      {
        "prompt": "Refresh succeeds for an existing site. Which row receives the rotated credentials?",
        "options": [
          "After a successful Atlassian refresh, oauth_attempts receives the newly rotated encrypted credential pair.",
          "After a successful Atlassian refresh, sessions receives the newly rotated encrypted credential pair.",
          "After a successful Atlassian refresh, connections receives the newly rotated encrypted credential pair.",
          "After a successful Atlassian refresh, import_runs receives the newly rotated encrypted credential pair."
        ],
        "answer": 2,
        "explanation": "An existing connection is updated with new encrypted tokens and access expiry."
      },
      {
        "prompt": "Who can trigger token refresh when needed?",
        "options": [
          "Only the application server can trigger refresh when the existing connections token has expired.",
          "Application server or worker can trigger refresh when the existing connections token has expired.",
          "Only the import worker can trigger refresh when the existing connections token has expired.",
          "Only the browser client can trigger refresh when the existing connections token has expired."
        ],
        "answer": 1,
        "explanation": "Both request-time access checks and background imports may need a current token."
      },
      {
        "prompt": "New Atlassian credentials have a new lifetime. Which timestamp tracks it?",
        "options": [
          "The new token lifetime is stored sessions.expires_at on the existing connections row.",
          "The new token lifetime is stored oauth_attempts.expires_at on the existing connections row.",
          "The new token lifetime is stored jobs.lease_until on the existing connections row.",
          "The new token lifetime is stored connections.access_expires_at on the existing connections row."
        ],
        "answer": 3,
        "explanation": "The new token lifetime is stored on the connection, separate from local session expiry."
      },
      {
        "prompt": "Does a successful refresh create a new connection?",
        "options": [
          "A successful credential refresh no, it rotates the existing grant for the same selected Atlassian site.",
          "A successful credential refresh yes, one per page request for the same selected Atlassian site.",
          "A successful credential refresh yes, one per worker attempt for the same selected Atlassian site.",
          "A successful credential refresh no, it deletes the grant for the same selected Atlassian site."
        ],
        "answer": 0,
        "explanation": "Refresh updates encrypted credentials on the selected existing site connection."
      },
      {
        "prompt": "In refresh an expired grant, Server or worker has completed the action 'Detect expired access token'. Which actor or table acts next?",
        "options": [
          "Server or worker begins the flow with the operation \"Detect expired access token\" before connections starts.",
          "Atlassian token API carries out \"Rotate credential pair\" after connections completes \"Lock and read refresh ciphertext\".",
          "Accessible resources carries out \"Confirm site and scopes\" after Atlassian token API completes \"Rotate credential pair\".",
          "connections carries out \"Lock and read refresh ciphertext\" after Server or worker completes \"Detect expired access token\"."
        ],
        "answer": 3,
        "explanation": "The next documented stage is connections: Lock and read refresh ciphertext. This follows Server or worker in the execution path."
      },
      {
        "prompt": "In refresh an expired grant, connections has completed the action 'Lock and read refresh ciphertext'. Which actor or table acts next?",
        "options": [
          "connections carries out \"Lock and read refresh ciphertext\" after Server or worker completes \"Detect expired access token\".",
          "Atlassian token API carries out \"Rotate credential pair\" after connections completes \"Lock and read refresh ciphertext\".",
          "Accessible resources carries out \"Confirm site and scopes\" after Atlassian token API completes \"Rotate credential pair\".",
          "connections carries out \"Save ciphertext, expiry, site, status\" after Accessible resources completes \"Confirm site and scopes\"."
        ],
        "answer": 1,
        "explanation": "The next documented stage is Atlassian token API: Rotate credential pair. This follows connections in the execution path."
      },
      {
        "prompt": "In refresh an expired grant, Atlassian token API has completed the action 'Rotate credential pair'. Which actor or table acts next?",
        "options": [
          "Atlassian token API carries out \"Rotate credential pair\" after connections completes \"Lock and read refresh ciphertext\".",
          "connections carries out \"Save ciphertext, expiry, site, status\" after Accessible resources completes \"Confirm site and scopes\".",
          "Accessible resources carries out \"Confirm site and scopes\" after Atlassian token API completes \"Rotate credential pair\".",
          "Server or worker begins the flow with the operation \"Detect expired access token\" before connections starts."
        ],
        "answer": 2,
        "explanation": "The next documented stage is Accessible resources: Confirm site and scopes. This follows Atlassian token API in the execution path."
      },
      {
        "prompt": "In refresh an expired grant, Accessible resources has completed the action 'Confirm site and scopes'. Which actor or table acts next?",
        "options": [
          "connections carries out \"Save ciphertext, expiry, site, status\" after Accessible resources completes \"Confirm site and scopes\".",
          "Accessible resources carries out \"Confirm site and scopes\" after Atlassian token API completes \"Rotate credential pair\".",
          "Server or worker begins the flow with the operation \"Detect expired access token\" before connections starts.",
          "connections carries out \"Lock and read refresh ciphertext\" after Server or worker completes \"Detect expired access token\"."
        ],
        "answer": 0,
        "explanation": "The next documented stage is connections: Save ciphertext, expiry, site, status. This follows Accessible resources in the execution path."
      },
      {
        "prompt": "After refresh an expired grant reaches its final stage, what operation is visible on connections.site_name?",
        "options": [
          "The application server or worker reads connections.site_name as a guard while leaving its persisted value unchanged.",
          "The application server or worker inserts connections.site_name as part of a newly committed database row.",
          "The application server or worker deletes the connections row carrying site_name after the operation succeeds.",
          "The application server or worker updates connections.site_name on an existing row after the required checks."
        ],
        "answer": 3,
        "explanation": "The field map labels connections.site_name as refresh verified metadata and active state at the final stage."
      }
    ],
    "medium": [
      {
        "prompt": "Why check access_expires_at before using the token?",
        "options": [
          "Checking access_expires_at to order import page results before a caller uses connections.access_cipher.",
          "Checking access_expires_at to avoid sending an expired credential before a caller uses connections.access_cipher.",
          "Checking access_expires_at to set chunk source offsets before a caller uses connections.access_cipher.",
          "Checking access_expires_at to select an owner membership before a caller uses connections.access_cipher."
        ],
        "answer": 1,
        "explanation": "The server or worker refreshes a grant before an operation requiring a usable Atlassian token."
      },
      {
        "prompt": "Where is the refresh token plaintext used?",
        "options": [
          "The plaintext refresh token is used in the browser schema table rather than stored in a database column.",
          "The plaintext refresh token is used in a document_chunks row rather than stored in a database column.",
          "The plaintext refresh token is used in a job_key string rather than stored in a database column.",
          "The plaintext refresh token is used in memory during token exchange rather than stored in a database column."
        ],
        "answer": 3,
        "explanation": "Encrypted credentials are decrypted only while constructing the outbound refresh request."
      },
      {
        "prompt": "After a successful token rotation, which grant state lets later requests continue?",
        "options": [
          "The refreshed connection uses an invalid grant to let later Confluence requests proceed.",
          "The refreshed connection uses a cancelled grant to let later Confluence requests proceed.",
          "The refreshed connection uses an active grant to let later Confluence requests proceed.",
          "The refreshed connection uses a partial grant to let later Confluence requests proceed."
        ],
        "answer": 2,
        "explanation": "A successful token exchange keeps the selected connection usable."
      },
      {
        "prompt": "Does refresh update indexed chunk text?",
        "options": [
          "Credential refresh no, it changes connection credentials because indexed page content is a separate worker operation.",
          "Credential refresh yes, it recomputes every vector because indexed page content is a separate worker operation.",
          "Credential refresh yes, it deletes all page versions because indexed page content is a separate worker operation.",
          "Credential refresh no, it reassigns chunk ordinals because indexed page content is a separate worker operation."
        ],
        "answer": 0,
        "explanation": "Credential rotation is separate from page crawling and indexing."
      },
      {
        "prompt": "Why write both access and refresh ciphertext?",
        "options": [
          "The application server writes both ciphertexts the workspace name changed when Atlassian rotates the credential pair.",
          "The application server writes both ciphertexts the provider may rotate either credential when Atlassian rotates the credential pair.",
          "The application server writes both ciphertexts the job ID must match the run ID when Atlassian rotates the credential pair.",
          "The application server writes both ciphertexts the page title may be stale when Atlassian rotates the credential pair."
        ],
        "answer": 1,
        "explanation": "The application persists the returned credential pair rather than relying on an old refresh token."
      },
      {
        "prompt": "At the connections.refresh_cipher checkpoint in refresh an expired grant, which database operation matches the documented field map?",
        "options": [
          "The application server or worker reads connections.refresh_cipher as a guard while leaving its persisted value unchanged.",
          "The application server or worker inserts connections.refresh_cipher as part of a newly committed database row.",
          "The application server or worker updates connections.refresh_cipher on an existing row after the required checks.",
          "The application server or worker deletes the connections row carrying refresh_cipher after the operation succeeds."
        ],
        "answer": 0,
        "explanation": "The field map describes connections.refresh_cipher as 'read old ciphertext'. In this flow that is a read operation."
      },
      {
        "prompt": "At the connections.access_cipher checkpoint in refresh an expired grant, which database operation matches the documented field map?",
        "options": [
          "The application server or worker reads connections.access_cipher as a guard while leaving its persisted value unchanged.",
          "The application server or worker inserts connections.access_cipher as part of a newly committed database row.",
          "The application server or worker updates connections.access_cipher on an existing row after the required checks.",
          "The application server or worker deletes the connections row carrying access_cipher after the operation succeeds."
        ],
        "answer": 2,
        "explanation": "The field map describes connections.access_cipher as 'rotate encrypted pair'. In this flow that is a update operation."
      },
      {
        "prompt": "At the connections.access_expires_at checkpoint in refresh an expired grant, which database operation matches the documented field map?",
        "options": [
          "The application server or worker reads connections.access_expires_at as a guard while leaving its persisted value unchanged.",
          "The application server or worker inserts connections.access_expires_at as part of a newly committed database row.",
          "The application server or worker deletes the connections row carrying access_expires_at after the operation succeeds.",
          "The application server or worker updates connections.access_expires_at on an existing row after the required checks."
        ],
        "answer": 3,
        "explanation": "The field map describes connections.access_expires_at as 'set new expiry'. In this flow that is a update operation."
      },
      {
        "prompt": "At the connections.site_name checkpoint in refresh an expired grant, which database operation matches the documented field map?",
        "options": [
          "The application server or worker reads connections.site_name as a guard while leaving its persisted value unchanged.",
          "The application server or worker updates connections.site_name on an existing row after the required checks.",
          "The application server or worker inserts connections.site_name as part of a newly committed database row.",
          "The application server or worker deletes the connections row carrying site_name after the operation succeeds."
        ],
        "answer": 1,
        "explanation": "The field map describes connections.site_name as 'refresh verified metadata and active state'. In this flow that is a update operation."
      },
      {
        "prompt": "At the connections.site_url checkpoint in refresh an expired grant, which database operation matches the documented field map?",
        "options": [
          "The application server or worker updates connections.site_url on an existing row after the required checks.",
          "The application server or worker reads connections.site_url as a guard while leaving its persisted value unchanged.",
          "The application server or worker inserts connections.site_url as part of a newly committed database row.",
          "The application server or worker deletes the connections row carrying site_url after the operation succeeds."
        ],
        "answer": 0,
        "explanation": "The field map describes connections.site_url as 'refresh verified metadata and active state'. In this flow that is a update operation."
      }
    ],
    "hard": [
      {
        "prompt": "If refresh is rejected by Atlassian, what protects search results?",
        "options": [
          "If Atlassian rejects refresh, the old expiry is ignored so retrieval excludes inaccessible evidence.",
          "If Atlassian rejects refresh, chunks are copied to a new tenant so retrieval excludes inaccessible evidence.",
          "If Atlassian rejects refresh, the grant can be quarantined so retrieval excludes inaccessible evidence.",
          "If Atlassian rejects refresh, the browser invents a new token so retrieval excludes inaccessible evidence."
        ],
        "answer": 2,
        "explanation": "A failed grant can be marked invalid and its indexed evidence deactivated."
      },
      {
        "prompt": "Why must concurrent refreshes coordinate on the connection?",
        "options": [
          "Concurrent refreshes coordinate on connections to avoid overwriting newer rotated tokens across rotating token pairs.",
          "Concurrent refreshes coordinate on connections to rebalance page chunk sizes across rotating token pairs.",
          "Concurrent refreshes coordinate on connections to hide duplicate chat turns across rotating token pairs.",
          "Concurrent refreshes coordinate on connections to reset all import cursors across rotating token pairs."
        ],
        "answer": 0,
        "explanation": "A stale refresh response should not replace a newer credential state on the same grant."
      },
      {
        "prompt": "A worker sees an expired token mid-import. What is the safe sequence?",
        "options": [
          "With an expired token mid-import, the worker use the expired token, then commit before fetching the next batch.",
          "With an expired token mid-import, the worker create another connection, then crawl before fetching the next batch.",
          "With an expired token mid-import, the worker advance the cursor before refresh before fetching the next batch.",
          "With an expired token mid-import, the worker refresh, then use the current grant before fetching the next batch."
        ],
        "answer": 3,
        "explanation": "The worker needs a valid current access token before fetching and committing the next batch."
      },
      {
        "prompt": "Why does a refresh not extend the browser session?",
        "options": [
          "Refresh does not extend a browser session because both always share one expiry field.",
          "Refresh does not extend a browser session because OAuth and local sessions have distinct expiries.",
          "Refresh does not extend a browser session because the browser session is a worker lease.",
          "Refresh does not extend a browser session because refreshing deletes all sessions."
        ],
        "answer": 1,
        "explanation": "connections.access_expires_at controls Atlassian access; sessions.expires_at controls local identity."
      },
      {
        "prompt": "What should remain unchanged after a credential-only refresh?",
        "options": [
          "After a credential-only refresh, connection token ciphertext while connection tokens and expiry change.",
          "After a credential-only refresh, connection access expiry while connection tokens and expiry change.",
          "After a credential-only refresh, imported page and chunk content while connection tokens and expiry change.",
          "After a credential-only refresh, connection grant status while connection tokens and expiry change."
        ],
        "answer": 2,
        "explanation": "The refresh path changes credentials, not the indexed source data."
      },
      {
        "prompt": "The worker finds access_expires_at in the past before a page request. What happens first?",
        "options": [
          "The worker sends the expired access token and updates expiry only after a 401.",
          "The worker refreshes connections credentials, then rereads current access ciphertext for the page call.",
          "The application creates a new connections row before the worker resumes.",
          "The browser session is extended to make the old Atlassian token valid."
        ],
        "answer": 1,
        "explanation": "The source request needs a current Atlassian token; refresh precedes page fetching."
      },
      {
        "prompt": "Two workers try to refresh the same connection. What prevents stale rotation?",
        "options": [
          "Both workers update refresh_cipher independently and the last write always wins safely.",
          "The jobs lease serializes all token refreshes even across different runs.",
          "The browser chooses the newest Atlassian token by comparing sessions.expires_at values.",
          "A FOR UPDATE lock serializes refreshes so one rotated refresh token is not overwritten."
        ],
        "answer": 3,
        "explanation": "Refresh locks the connection row because Atlassian may rotate refresh tokens."
      },
      {
        "prompt": "Atlassian rotates tokens, then resource lookup has a server error. What can persist?",
        "options": [
          "The application may commit the rotated encrypted pair before surfacing the later lookup error.",
          "The application must erase both ciphertexts because resource lookup failed transiently.",
          "The worker creates a second connection so the first token pair is preserved.",
          "The browser receives plaintext refresh credentials to retry resource lookup."
        ],
        "answer": 0,
        "explanation": "Preserving the newly rotated refresh token can keep a future retry possible."
      },
      {
        "prompt": "Atlassian rejects refresh because the grant is revoked. What happens to indexed evidence?",
        "options": [
          "The worker keeps document_chunks.active true until the next scheduled import succeeds.",
          "The application deletes imported_pages but leaves active document chunks searchable.",
          "The connection becomes invalid and related versions and chunks are deactivated for retrieval.",
          "The browser updates sessions.expires_at so search can continue with cached pages."
        ],
        "answer": 2,
        "explanation": "A revoked grant triggers quarantine and removes evidence from active retrieval."
      },
      {
        "prompt": "Refresh succeeds without a page import. Which identity remains stable?",
        "options": [
          "The connections.id changes to the latest access token digest after refresh.",
          "The connections.id and cloud_id remain the same while encrypted credentials and expiry rotate.",
          "The import_runs.id becomes the new connection ID for later page calls.",
          "The workspaces.id changes whenever Atlassian returns a rotated refresh token."
        ],
        "answer": 1,
        "explanation": "Refresh updates a grant in place; it does not create a new source identity."
      }
    ]
  },
  "invalidate-a-revoked-grant": {
    "basic": [
      {
        "prompt": "Confluence rejects the stored grant. Which response suggests authorization was revoked?",
        "options": [
          "Confluence 429 with retry delay is the Confluence response that signals loss of source authorization.",
          "Confluence 500 during outage is the Confluence response that signals loss of source authorization.",
          "Confluence 200 with empty list is the Confluence response that signals loss of source authorization.",
          "Confluence 401 or 403 is the Confluence response that signals loss of source authorization."
        ],
        "answer": 3,
        "explanation": "Unauthorized or forbidden source responses indicate the grant cannot be trusted for access."
      },
      {
        "prompt": "A revoked grant must stop search immediately. Which connection change does that?",
        "options": [
          "The application or worker changes access_expires_at is shortened to stop relying on the stored grant.",
          "The application or worker changes grant_status becomes invalid to stop relying on the stored grant.",
          "The application or worker changes site_name becomes unavailable to stop relying on the stored grant.",
          "The application or worker changes refresh_cipher is replaced to stop relying on the stored grant."
        ],
        "answer": 1,
        "explanation": "Quarantine marks the grant invalid before retrieval can consider it usable."
      },
      {
        "prompt": "What happens to chunks tied to the grant?",
        "options": [
          "Quarantine changes their active flags become false for chunks derived from this connection.",
          "Quarantine changes their active flags stay true for chunks derived from this connection.",
          "Quarantine changes their version numbers advance for chunks derived from this connection.",
          "Quarantine changes their connection IDs are reassigned for chunks derived from this connection."
        ],
        "answer": 0,
        "explanation": "Deactivation prevents indexed passages from being served as current evidence."
      },
      {
        "prompt": "What happens to source rows during quarantine?",
        "options": [
          "During quarantine, they are immediately cascade-deleted rather than deleting the cached source rows.",
          "During quarantine, they become failed outcome rows rather than deleting the cached source rows.",
          "During quarantine, they remain stored but inaccessible rather than deleting the cached source rows.",
          "During quarantine, they are copied to another grant rather than deleting the cached source rows."
        ],
        "answer": 2,
        "explanation": "Invalidation is a visibility change, unlike disconnect, which deletes the connection."
      },
      {
        "prompt": "Which caller may quarantine a revoked grant?",
        "options": [
          "Only the application server may quarantine the connection after a source authorization failure.",
          "Only the import worker may quarantine the connection after a source authorization failure.",
          "Only the connection owner may quarantine the connection after a source authorization failure.",
          "Application server or worker may quarantine the connection after a source authorization failure."
        ],
        "answer": 3,
        "explanation": "Either a request-time permission check or a worker import can discover revocation."
      },
      {
        "prompt": "In invalidate a revoked grant, Confluence API has completed the action 'Return 401 or 403'. Which actor or table acts next?",
        "options": [
          "Confluence API begins the flow with the operation \"Return 401 or 403\" before Server or worker starts.",
          "connections carries out \"Lock and mark invalid\" after Server or worker completes \"Call quarantine\".",
          "Server or worker carries out \"Call quarantine\" after Confluence API completes \"Return 401 or 403\".",
          "document_chunks carries out \"Set active false\" after connections completes \"Lock and mark invalid\"."
        ],
        "answer": 2,
        "explanation": "The next documented stage is Server or worker: Call quarantine. This follows Confluence API in the execution path."
      },
      {
        "prompt": "In invalidate a revoked grant, Server or worker has completed the action 'Call quarantine'. Which actor or table acts next?",
        "options": [
          "connections carries out \"Lock and mark invalid\" after Server or worker completes \"Call quarantine\".",
          "Server or worker carries out \"Call quarantine\" after Confluence API completes \"Return 401 or 403\".",
          "document_chunks carries out \"Set active false\" after connections completes \"Lock and mark invalid\".",
          "document_versions carries out \"Set active false\" after document_chunks completes \"Set active false\"."
        ],
        "answer": 0,
        "explanation": "The next documented stage is connections: Lock and mark invalid. This follows Server or worker in the execution path."
      },
      {
        "prompt": "In invalidate a revoked grant, connections has completed the action 'Lock and mark invalid'. Which actor or table acts next?",
        "options": [
          "connections carries out \"Lock and mark invalid\" after Server or worker completes \"Call quarantine\".",
          "document_chunks carries out \"Set active false\" after connections completes \"Lock and mark invalid\".",
          "document_versions carries out \"Set active false\" after document_chunks completes \"Set active false\".",
          "Search carries out \"Exclude invalid evidence\" after document_versions completes \"Set active false\"."
        ],
        "answer": 1,
        "explanation": "The next documented stage is document_chunks: Set active false. This follows connections in the execution path."
      },
      {
        "prompt": "In invalidate a revoked grant, document_chunks has completed the action 'Set active false'. Which actor or table acts next?",
        "options": [
          "document_chunks carries out \"Set active false\" after connections completes \"Lock and mark invalid\".",
          "Search carries out \"Exclude invalid evidence\" after document_versions completes \"Set active false\".",
          "Confluence API begins the flow with the operation \"Return 401 or 403\" before Server or worker starts.",
          "document_versions carries out \"Set active false\" after document_chunks completes \"Set active false\"."
        ],
        "answer": 3,
        "explanation": "The next documented stage is document_versions: Set active false. This follows document_chunks in the execution path."
      },
      {
        "prompt": "In invalidate a revoked grant, document_versions has completed the action 'Set active false'. Which actor or table acts next?",
        "options": [
          "document_versions carries out \"Set active false\" after document_chunks completes \"Set active false\".",
          "Confluence API begins the flow with the operation \"Return 401 or 403\" before Server or worker starts.",
          "Search carries out \"Exclude invalid evidence\" after document_versions completes \"Set active false\".",
          "Server or worker carries out \"Call quarantine\" after Confluence API completes \"Return 401 or 403\"."
        ],
        "answer": 2,
        "explanation": "The next documented stage is Search: Exclude invalid evidence. This follows document_versions in the execution path."
      }
    ],
    "medium": [
      {
        "prompt": "Why deactivate document_versions as well as chunks?",
        "options": [
          "Document versions are deactivated both are searchable-state gates after the connection loses source access.",
          "Document versions are deactivated version titles hold OAuth secrets after the connection loses source access.",
          "Document versions are deactivated chunks cannot have active flags after the connection loses source access.",
          "Document versions are deactivated the worker must change page IDs after the connection loses source access."
        ],
        "answer": 0,
        "explanation": "Retrieval requires active versions and active chunks, so both are closed on revocation."
      },
      {
        "prompt": "What does a 429 rate limit imply for this path?",
        "options": [
          "A Confluence HTTP 429 means permanently delete the connection rather than a revoked authorization grant.",
          "A Confluence HTTP 429 means deactivate all versions as revoked rather than a revoked authorization grant.",
          "A Confluence HTTP 429 means delay retry without invalidating grant rather than a revoked authorization grant.",
          "A Confluence HTTP 429 means create a new workspace owner rather than a revoked authorization grant."
        ],
        "answer": 2,
        "explanation": "Rate limiting is a temporary quota condition, distinct from lost authorization."
      },
      {
        "prompt": "How does retrieval treat an invalid connection?",
        "options": [
          "Retrieval handles an invalid connections row by it uses the last cached token.",
          "Retrieval handles an invalid connections row by it excludes its indexed evidence.",
          "Retrieval handles an invalid connections row by it copies chunks to another site.",
          "Retrieval handles an invalid connections row by it marks them active again."
        ],
        "answer": 1,
        "explanation": "An active chunk alone is not sufficient; the grant must also be active."
      },
      {
        "prompt": "If no matching connection row exists, what does quarantine do?",
        "options": [
          "With no matching connections row, quarantine insert a replacement invalid grant without creating a replacement.",
          "With no matching connections row, quarantine delete every tenant page without creating a replacement.",
          "With no matching connections row, quarantine start a new OAuth callback without creating a replacement.",
          "With no matching connections row, quarantine return without creating a grant without creating a replacement."
        ],
        "answer": 3,
        "explanation": "The routine targets an existing connection and has no row to lock or update otherwise."
      },
      {
        "prompt": "What remains necessary after an owner repairs the grant?",
        "options": [
          "After the owner repairs the grant, reimport or republish source content before old content is trusted again.",
          "After the owner repairs the grant, merely reread old active flags before old content is trusted again.",
          "After the owner repairs the grant, only rename the workspace before old content is trusted again.",
          "After the owner repairs the grant, only refresh a browser session before old content is trusted again."
        ],
        "answer": 0,
        "explanation": "Quarantine leaves versions and chunks inactive until a later import restores visibility."
      },
      {
        "prompt": "At the connections.grant_status checkpoint in invalidate a revoked grant, which database operation matches the documented field map?",
        "options": [
          "The application server or worker reads connections.grant_status as a guard while leaving its persisted value unchanged.",
          "The application server or worker inserts connections.grant_status as part of a newly committed database row.",
          "The application server or worker deletes the connections row carrying grant_status after the operation succeeds.",
          "The application server or worker updates connections.grant_status on an existing row after the required checks."
        ],
        "answer": 3,
        "explanation": "The field map describes connections.grant_status as 'active to invalid'. In this flow that is a update operation."
      },
      {
        "prompt": "At the document_chunks.active checkpoint in invalidate a revoked grant, which database operation matches the documented field map?",
        "options": [
          "The application server or worker reads document_chunks.active as a guard while leaving its persisted value unchanged.",
          "The application server or worker updates document_chunks.active on an existing row after the required checks.",
          "The application server or worker inserts document_chunks.active as part of a newly committed database row.",
          "The application server or worker deletes the document_chunks row carrying active after the operation succeeds."
        ],
        "answer": 1,
        "explanation": "The field map describes document_chunks.active as 'true to false'. In this flow that is a update operation."
      },
      {
        "prompt": "At the document_versions.active checkpoint in invalidate a revoked grant, which database operation matches the documented field map?",
        "options": [
          "The application server or worker reads document_versions.active as a guard while leaving its persisted value unchanged.",
          "The application server or worker inserts document_versions.active as part of a newly committed database row.",
          "The application server or worker updates document_versions.active on an existing row after the required checks.",
          "The application server or worker deletes the document_versions row carrying active after the operation succeeds."
        ],
        "answer": 2,
        "explanation": "The field map describes document_versions.active as 'true to false'. In this flow that is a update operation."
      },
      {
        "prompt": "At the import_runs.status checkpoint in invalidate a revoked grant, which database operation matches the documented field map?",
        "options": [
          "The application server or worker reads import_runs.status and may update it after a later validation or checkpoint.",
          "The application server or worker reads import_runs.status as a guard while leaving its persisted value unchanged.",
          "The application server or worker inserts import_runs.status as part of a newly committed database row.",
          "The application server or worker updates import_runs.status on an existing row after the required checks."
        ],
        "answer": 0,
        "explanation": "The field map describes import_runs.status as 'worker failure path when applicable'. In this flow that is a conditional operation."
      },
      {
        "prompt": "At the import_runs.last_error checkpoint in invalidate a revoked grant, which database operation matches the documented field map?",
        "options": [
          "The application server or worker reads import_runs.last_error as a guard while leaving its persisted value unchanged.",
          "The application server or worker inserts import_runs.last_error as part of a newly committed database row.",
          "The application server or worker updates import_runs.last_error on an existing row after the required checks.",
          "The application server or worker reads import_runs.last_error and may update it after a later validation or checkpoint."
        ],
        "answer": 3,
        "explanation": "The field map describes import_runs.last_error as 'worker failure path when applicable'. In this flow that is a conditional operation."
      }
    ],
    "hard": [
      {
        "prompt": "Why do the grant and active-flag changes share a transaction?",
        "options": [
          "The grant and active-flag updates share a transaction to assign a new cloud ID.",
          "The grant and active-flag updates share a transaction to avoid a partially visible commit.",
          "The grant and active-flag updates share a transaction to create an owner membership.",
          "The grant and active-flag updates share a transaction to shorten page text before indexing."
        ],
        "answer": 1,
        "explanation": "The intended committed state invalidates the grant and deactivates its evidence together."
      },
      {
        "prompt": "If a temporary network timeout occurs, should it imply revocation?",
        "options": [
          "A temporary network timeout yes, mark all grants invalid because it is not proof of revoked permission.",
          "A temporary network timeout yes, delete every source row because it is not proof of revoked permission.",
          "A temporary network timeout no, publish old chunks as current because it is not proof of revoked permission.",
          "A temporary network timeout no, use retry or failure handling because it is not proof of revoked permission."
        ],
        "answer": 3,
        "explanation": "A transport error does not establish that Atlassian rejected the grant."
      },
      {
        "prompt": "What is the difference between invalidation and disconnect?",
        "options": [
          "Compared with disconnect, grant invalidation invalidation deletes source rows; disconnect only hides them in the database.",
          "Compared with disconnect, grant invalidation both retain source rows but clear their active flags in the database.",
          "Compared with disconnect, grant invalidation invalidation retains source rows; disconnect deletes them in the database.",
          "Compared with disconnect, grant invalidation both replace the grant while preserving source rows in the database."
        ],
        "answer": 2,
        "explanation": "Quarantine preserves rows but blocks use, while disconnect removes the grant and dependent data."
      },
      {
        "prompt": "Why must later search still check grant_status?",
        "options": [
          "Search still checks connections.grant_status an active flag alone can be stale alongside active chunk flags.",
          "Search still checks connections.grant_status chunk vectors encode current permission alongside active chunk flags.",
          "Search still checks connections.grant_status a page title carries the owner's role alongside active chunk flags.",
          "Search still checks connections.grant_status a session cookie authorizes every site alongside active chunk flags."
        ],
        "answer": 0,
        "explanation": "The connection status is a separate authorization gate for indexed candidates."
      },
      {
        "prompt": "What does the worker's admin connection change about quarantine?",
        "options": [
          "The worker uses an admin connection it makes invalid grants searchable while quarantining cross-tenant work.",
          "The worker uses an admin connection it allows cross-tenant queue operations while quarantining cross-tenant work.",
          "The worker uses an admin connection it bypasses Confluence authorization while quarantining cross-tenant work.",
          "The worker uses an admin connection it changes the browser's membership while quarantining cross-tenant work."
        ],
        "answer": 1,
        "explanation": "Admin access enables worker maintenance, but the grant remains invalid to application retrieval."
      },
      {
        "prompt": "Confluence returns 403 for a stored page while an import is running. What becomes searchable?",
        "options": [
          "The application or worker invalidates connections and deactivates its versions and chunks.",
          "The worker retains active document_chunks until every page in the batch is retried.",
          "The application deletes only sessions and leaves source evidence available to retrieval.",
          "The database advances import_runs.cursor while marking the revoked Confluence grant active."
        ],
        "answer": 0,
        "explanation": "A permission rejection quarantines the grant and removes indexed evidence from active search."
      },
      {
        "prompt": "Confluence returns 429 instead of 403. Which recovery path fits?",
        "options": [
          "The application marks connections.grant_status invalid and deactivates every indexed document chunk.",
          "The worker deletes imported_pages because the rate limit proves access was revoked.",
          "The worker delays jobs availability and leaves the run checkpoint unchanged for retry.",
          "The browser restarts OAuth before the current page batch can be retried."
        ],
        "answer": 2,
        "explanation": "Rate limiting is temporary and follows delayed retry, not grant quarantine."
      },
      {
        "prompt": "A connection has three active chunks when its grant is revoked. What state commits together?",
        "options": [
          "The connection becomes invalid while the three chunks stay active until a later scan.",
          "Only document_chunks become inactive while connections remains an active grant.",
          "The database deletes the three chunks but leaves the old versions marked active.",
          "The connection becomes invalid and its related document_versions and document_chunks become inactive."
        ],
        "answer": 3,
        "explanation": "Quarantine changes grant and evidence visibility atomically."
      },
      {
        "prompt": "The owner reconnects after quarantine. Why might old chunks still be absent?",
        "options": [
          "The application automatically reactivates all chunks when sessions.token_hash is refreshed.",
          "A new active grant alone does not republish previously deactivated document versions and chunks.",
          "The browser can mark document_chunks.active true without a worker reimport.",
          "The database treats imported_pages ciphertext as already published search evidence."
        ],
        "answer": 1,
        "explanation": "The quarantine path leaves active flags false; later indexing must republish appropriately."
      },
      {
        "prompt": "A network timeout occurs without a 401 or 403. What should quarantine infer?",
        "options": [
          "The timeout does not prove revocation, so connection grant_status should not be invalidated.",
          "The timeout proves every source page was removed and must deactivate chunks.",
          "The worker deletes connections to prevent another HTTP attempt from failing.",
          "The application updates memberships.role because the owner lost network connectivity."
        ],
        "answer": 0,
        "explanation": "Transient transport failure differs from an authorization rejection."
      }
    ]
  },
  "disconnect-a-site": {
    "basic": [
      {
        "prompt": "A workspace has grants owned by two users. Who may remove one specific grant?",
        "options": [
          "Its authenticated owner may remove a specific connections row from a shared workspace.",
          "Any workspace member may remove a specific connections row from a shared workspace.",
          "Any workspace owner may remove a specific connections row from a shared workspace.",
          "Any viewer with a session may remove a specific connections row from a shared workspace."
        ],
        "answer": 0,
        "explanation": "The delete predicate requires the current user to own that connection."
      },
      {
        "prompt": "What happens to active import runs for that connection?",
        "options": [
          "Active import_runs for the selected connection they are marked completed during disconnect.",
          "Active import_runs for the selected connection they are copied to another grant during disconnect.",
          "Active import_runs for the selected connection they are marked cancelled during disconnect.",
          "Active import_runs for the selected connection they are restarted from zero during disconnect."
        ],
        "answer": 2,
        "explanation": "The server cancels active runs before removing their parent connection."
      },
      {
        "prompt": "What happens to paired jobs during disconnect?",
        "options": [
          "The application server changes paired jobs they remain running until lease expiry before deleting the connection.",
          "The application server changes paired jobs they are closed and marked done before deleting the connection.",
          "The application server changes paired jobs they are retried from the first space before deleting the connection.",
          "The application server changes paired jobs they become failed with old lease before deleting the connection."
        ],
        "answer": 1,
        "explanation": "The server stops paired queue work and clears the lease before deletion."
      },
      {
        "prompt": "Disconnect must cascade source data under one site. Which parent row is deleted?",
        "options": [
          "The users row is deleted so dependent imported and indexed source rows cascade away.",
          "The workspaces row is deleted so dependent imported and indexed source rows cascade away.",
          "The sessions row is deleted so dependent imported and indexed source rows cascade away.",
          "The connections row is deleted so dependent imported and indexed source rows cascade away."
        ],
        "answer": 3,
        "explanation": "Disconnect deletes the owned site connection; dependent source data cascades from it."
      },
      {
        "prompt": "What may happen to evaluation captures after a successful delete?",
        "options": [
          "Following a successful connections delete, workspace captures are purged at workspace scope.",
          "Following a successful connections delete, only this connection's captures are purged at workspace scope.",
          "Following a successful connections delete, their retention deadline is extended at workspace scope.",
          "Following a successful connections delete, they stay until scheduled expiry at workspace scope."
        ],
        "answer": 0,
        "explanation": "Captures may contain excerpts from the disconnected source, so the workspace's captures are removed."
      },
      {
        "prompt": "In disconnect a site, Owner browser has completed the action 'Request disconnect'. Which actor or table acts next?",
        "options": [
          "Owner browser begins the flow with the operation \"Request disconnect\" before import_runs starts.",
          "jobs carries out \"Close paired work\" after import_runs completes \"Cancel active runs\".",
          "connections carries out \"Delete owned grant\" after jobs completes \"Close paired work\".",
          "import_runs carries out \"Cancel active runs\" after Owner browser completes \"Request disconnect\"."
        ],
        "answer": 3,
        "explanation": "The next documented stage is import_runs: Cancel active runs. This follows Owner browser in the execution path."
      },
      {
        "prompt": "In disconnect a site, import_runs has completed the action 'Cancel active runs'. Which actor or table acts next?",
        "options": [
          "import_runs carries out \"Cancel active runs\" after Owner browser completes \"Request disconnect\".",
          "jobs carries out \"Close paired work\" after import_runs completes \"Cancel active runs\".",
          "connections carries out \"Delete owned grant\" after jobs completes \"Close paired work\".",
          "Dependent rows carries out \"Foreign-key cascade\" after connections completes \"Delete owned grant\"."
        ],
        "answer": 1,
        "explanation": "The next documented stage is jobs: Close paired work. This follows import_runs in the execution path."
      },
      {
        "prompt": "In disconnect a site, jobs has completed the action 'Close paired work'. Which actor or table acts next?",
        "options": [
          "jobs carries out \"Close paired work\" after import_runs completes \"Cancel active runs\".",
          "Dependent rows carries out \"Foreign-key cascade\" after connections completes \"Delete owned grant\".",
          "connections carries out \"Delete owned grant\" after jobs completes \"Close paired work\".",
          "evaluation_captures carries out \"Purge workspace captures\" after Dependent rows completes \"Foreign-key cascade\"."
        ],
        "answer": 2,
        "explanation": "The next documented stage is connections: Delete owned grant. This follows jobs in the execution path."
      },
      {
        "prompt": "In disconnect a site, connections has completed the action 'Delete owned grant'. Which actor or table acts next?",
        "options": [
          "Dependent rows carries out \"Foreign-key cascade\" after connections completes \"Delete owned grant\".",
          "connections carries out \"Delete owned grant\" after jobs completes \"Close paired work\".",
          "evaluation_captures carries out \"Purge workspace captures\" after Dependent rows completes \"Foreign-key cascade\".",
          "Owner browser begins the flow with the operation \"Request disconnect\" before import_runs starts."
        ],
        "answer": 0,
        "explanation": "The next documented stage is Dependent rows: Foreign-key cascade. This follows connections in the execution path."
      },
      {
        "prompt": "In disconnect a site, Dependent rows has completed the action 'Foreign-key cascade'. Which actor or table acts next?",
        "options": [
          "Dependent rows carries out \"Foreign-key cascade\" after connections completes \"Delete owned grant\".",
          "Owner browser begins the flow with the operation \"Request disconnect\" before import_runs starts.",
          "import_runs carries out \"Cancel active runs\" after Owner browser completes \"Request disconnect\".",
          "evaluation_captures carries out \"Purge workspace captures\" after Dependent rows completes \"Foreign-key cascade\"."
        ],
        "answer": 3,
        "explanation": "The next documented stage is evaluation_captures: Purge workspace captures. This follows Dependent rows in the execution path."
      }
    ],
    "medium": [
      {
        "prompt": "Why does the delete include user_id in its predicate?",
        "options": [
          "The delete predicate includes user_id to select the oldest import run for the selected connections row.",
          "The delete predicate includes user_id to enforce grant ownership for the selected connections row.",
          "The delete predicate includes user_id to calculate page embedding for the selected connections row.",
          "The delete predicate includes user_id to identify the current session token for the selected connections row."
        ],
        "answer": 1,
        "explanation": "A shared-workspace user must not remove another user's connection."
      },
      {
        "prompt": "What does ON DELETE CASCADE do here?",
        "options": [
          "ON DELETE CASCADE change the owner's email after the application deletes its parent connection.",
          "ON DELETE CASCADE refresh the Atlassian token after the application deletes its parent connection.",
          "ON DELETE CASCADE create a new import schedule after the application deletes its parent connection.",
          "ON DELETE CASCADE remove dependent source and work rows after the application deletes its parent connection."
        ],
        "answer": 3,
        "explanation": "Foreign keys remove rows such as runs, pages, versions, and chunks under the deleted connection."
      },
      {
        "prompt": "What happens if the connection is not owned by the requester?",
        "options": [
          "For a connection owned by another user, a different connection is chosen during this request.",
          "For a connection owned by another user, the owner's role is downgraded during this request.",
          "For a connection owned by another user, no connection row is deleted during this request.",
          "For a connection owned by another user, a page batch is retried during this request."
        ],
        "answer": 2,
        "explanation": "The ownership-constrained delete affects zero rows and reports failure."
      },
      {
        "prompt": "Why are captures purged at workspace scope?",
        "options": [
          "Evaluation captures are purged for the workspace they may combine text from several sources after source removal.",
          "Evaluation captures are purged for the workspace they are always one row per connection after source removal.",
          "Evaluation captures are purged for the workspace they contain only worker lease data after source removal.",
          "Evaluation captures are purged for the workspace they duplicate the session cookie after source removal."
        ],
        "answer": 0,
        "explanation": "The capture schema lacks a safe per-connection subset for mixed-source evaluation traces."
      },
      {
        "prompt": "What should remain untouched when Alex disconnects one site?",
        "options": [
          "When Alex disconnects one site, every capture in other workspaces should remain outside that deletion path.",
          "When Alex disconnects one site, other users' and other site grants should remain outside that deletion path.",
          "When Alex disconnects one site, the deleted site's imported pages should remain outside that deletion path.",
          "When Alex disconnects one site, its paired active run should remain outside that deletion path."
        ],
        "answer": 1,
        "explanation": "The operation targets the owned connection; unrelated connections are not selected."
      },
      {
        "prompt": "At the import_runs.status checkpoint in disconnect a site, which database operation matches the documented field map?",
        "options": [
          "The application server updates import_runs.status on an existing row after the required checks.",
          "The application server reads import_runs.status as a guard while leaving its persisted value unchanged.",
          "The application server inserts import_runs.status as part of a newly committed database row.",
          "The application server deletes the import_runs row carrying status after the operation succeeds."
        ],
        "answer": 0,
        "explanation": "The field map describes import_runs.status as 'active to cancelled'. In this flow that is a update operation."
      },
      {
        "prompt": "At the import_runs.updated_at checkpoint in disconnect a site, which database operation matches the documented field map?",
        "options": [
          "The application server reads import_runs.updated_at as a guard while leaving its persisted value unchanged.",
          "The application server inserts import_runs.updated_at as part of a newly committed database row.",
          "The application server updates import_runs.updated_at on an existing row after the required checks.",
          "The application server deletes the import_runs row carrying updated_at after the operation succeeds."
        ],
        "answer": 2,
        "explanation": "The field map describes import_runs.updated_at as 'active to cancelled'. In this flow that is a update operation."
      },
      {
        "prompt": "At the jobs.status checkpoint in disconnect a site, which database operation matches the documented field map?",
        "options": [
          "The application server reads jobs.status as a guard while leaving its persisted value unchanged.",
          "The application server inserts jobs.status as part of a newly committed database row.",
          "The application server deletes the jobs row carrying status after the operation succeeds.",
          "The application server updates jobs.status on an existing row after the required checks."
        ],
        "answer": 3,
        "explanation": "The field map describes jobs.status as 'done and null'. In this flow that is a update operation."
      },
      {
        "prompt": "At the jobs.lease_until checkpoint in disconnect a site, which database operation matches the documented field map?",
        "options": [
          "The application server reads jobs.lease_until as a guard while leaving its persisted value unchanged.",
          "The application server updates jobs.lease_until on an existing row after the required checks.",
          "The application server inserts jobs.lease_until as part of a newly committed database row.",
          "The application server deletes the jobs row carrying lease_until after the operation succeeds."
        ],
        "answer": 1,
        "explanation": "The field map describes jobs.lease_until as 'done and null'. In this flow that is a update operation."
      },
      {
        "prompt": "At the connections.id checkpoint in disconnect a site, which database operation matches the documented field map?",
        "options": [
          "The application server deletes the connections row carrying id after the operation succeeds.",
          "The application server reads connections.id as a guard while leaving its persisted value unchanged.",
          "The application server inserts connections.id as part of a newly committed database row.",
          "The application server updates connections.id on an existing row after the required checks."
        ],
        "answer": 0,
        "explanation": "The field map describes connections.id as 'delete'. In this flow that is a delete operation."
      }
    ],
    "hard": [
      {
        "prompt": "A worker returns from an HTTP fetch after disconnect. What blocks stale commit?",
        "options": [
          "A worker returning after disconnect cannot commit because it trusts the old access token before batch persistence.",
          "A worker returning after disconnect cannot commit because it advances the saved cursor first before batch persistence.",
          "A worker returning after disconnect cannot commit because it rechecks connection and run state before batch persistence.",
          "A worker returning after disconnect cannot commit because it restores the deleted connection before batch persistence."
        ],
        "answer": 2,
        "explanation": "The worker validates grant and claim ownership again before writing the fetched batch."
      },
      {
        "prompt": "Why mark active work stopped before deleting the connection?",
        "options": [
          "Active runs and jobs are stopped first to prevent new commits during removal before connections is removed.",
          "Active runs and jobs are stopped first to preserve a future page cursor before connections is removed.",
          "Active runs and jobs are stopped first to assign a fresh job key before connections is removed.",
          "Active runs and jobs are stopped first to reactivate indexed chunks before connections is removed."
        ],
        "answer": 0,
        "explanation": "The server cancels runs and closes jobs before the parent row and descendants are removed."
      },
      {
        "prompt": "If the delete affects zero rows, what happens to captures?",
        "options": [
          "If DELETE affects zero connections rows, they are all purged anyway in evaluation_captures.",
          "If DELETE affects zero connections rows, their expiry becomes one hour in evaluation_captures.",
          "If DELETE affects zero connections rows, they become inaccessible jobs in evaluation_captures.",
          "If DELETE affects zero connections rows, they are not purged in evaluation_captures."
        ],
        "answer": 3,
        "explanation": "Capture cleanup is conditional on actually removing the owned connection."
      },
      {
        "prompt": "Why can a run disappear after being marked cancelled?",
        "options": [
          "A cancelled import run can disappear because the worker hides all cancelled rows after its parent deletion.",
          "A cancelled import run can disappear because its connection deletion cascades to it after its parent deletion.",
          "A cancelled import run can disappear because the browser filters its status after its parent deletion.",
          "A cancelled import run can disappear because the schedule changes its ID after its parent deletion."
        ],
        "answer": 1,
        "explanation": "The cancellation update precedes a parent delete whose foreign key cascade removes the run."
      },
      {
        "prompt": "Which result distinguishes disconnect from grant quarantine?",
        "options": [
          "Disconnect differs from quarantine because only grant_status becomes invalid for the selected source.",
          "Disconnect differs from quarantine because only chunk active flags change for the selected source.",
          "Disconnect differs from quarantine because dependent imported data is deleted for the selected source.",
          "Disconnect differs from quarantine because a rate-limit delay is scheduled for the selected source."
        ],
        "answer": 2,
        "explanation": "Disconnect removes the connection parent and its dependent rows, rather than only hiding them."
      },
      {
        "prompt": "A worker's Confluence response arrives after the owner disconnects its site. Can it write pages?",
        "options": [
          "The worker can recreate imported_pages because its earlier HTTP request had succeeded.",
          "The worker rechecks the connection and run before committing, so the stale response cannot persist.",
          "The browser session keeps the deleted connections row valid until cookie expiry.",
          "The database advances import_runs.cursor even though its parent connection was removed."
        ],
        "answer": 1,
        "explanation": "The worker checks current durable ownership after HTTP before committing page state."
      },
      {
        "prompt": "Alex requests deletion of a connection owned by another user. What changes?",
        "options": [
          "The application deletes the shared connection because Alex has workspace membership.",
          "The worker removes imported_pages while preserving the other user's grant.",
          "The database purges every workspace capture even though deletion affected zero rows.",
          "The application deletes no connections row and leaves evaluation_captures untouched."
        ],
        "answer": 3,
        "explanation": "The delete predicate includes both connection ID and owner user ID."
      },
      {
        "prompt": "An active run is cancelled just before its parent connection is deleted. Why can it disappear?",
        "options": [
          "The connection's foreign-key cascade removes dependent import_runs after their cancellation update.",
          "The worker sets import_runs.status back to pending after the connection delete.",
          "The browser hides cancelled runs but the database keeps them indefinitely.",
          "The schedule recreates a replacement run with the same ID during cascade."
        ],
        "answer": 0,
        "explanation": "Cancellation stops work, then ON DELETE CASCADE can remove dependent rows."
      },
      {
        "prompt": "Why are evaluation captures purged for the workspace after successful disconnection?",
        "options": [
          "Each capture is a child of the removed connections row with automatic cascade.",
          "The browser session cannot read captures after any site is disconnected.",
          "A capture can contain excerpts from multiple sources without a safe per-connection subset.",
          "The worker requires empty captures before closing the paired jobs row."
        ],
        "answer": 2,
        "explanation": "The code clears workspace captures because it cannot isolate one source's excerpts safely."
      },
      {
        "prompt": "Which state distinguishes disconnection from merely invalidating a grant?",
        "options": [
          "Disconnect only changes connections.grant_status while quarantine deletes all related imported_pages rows.",
          "Disconnect deletes connections and dependent source rows; quarantine retains rows with inactive evidence.",
          "Disconnect extends jobs.lease_until while quarantine cancels all browser sessions for the workspace.",
          "Disconnect preserves active document_chunks while quarantine copies them to another tenant."
        ],
        "answer": 1,
        "explanation": "The two paths have different durability and visibility outcomes."
      }
    ]
  },
  "queue-a-manual-import": {
    "basic": [
      {
        "prompt": "A member and an owner share a site. Who may queue its manual import?",
        "options": [
          "The workspace owner with access can ask the application server to queue an import for the selected connection.",
          "Any signed-in member with access can ask the application server to queue an import for the selected connection.",
          "The connection owner with any role can ask the application server to queue an import for the selected connection.",
          "Any viewer of the Confluence site can ask the application server to queue an import for the selected connection."
        ],
        "answer": 0,
        "explanation": "The start endpoint checks the owner's role before queuing a run."
      },
      {
        "prompt": "What is stored in a new import_runs row?",
        "options": [
          "The new import_runs row stores selected spaces and completed counters before the worker fetches any pages.",
          "The new import_runs row stores fetched pages and initial checkpoint before the worker fetches any pages.",
          "The new import_runs row stores selected spaces and initial checkpoint before the worker fetches any pages.",
          "The new import_runs row stores selected pages and current cursor before the worker fetches any pages."
        ],
        "answer": 2,
        "explanation": "The run carries space_ids, zero progress, pending status, and a null cursor."
      },
      {
        "prompt": "What accompanies the run in the queue?",
        "options": [
          "The application inserts a jobs row with a new unrelated ID alongside import_runs so the worker can claim work.",
          "The application inserts a jobs row with matching ID alongside import_runs so the worker can claim work.",
          "The application inserts a sync_schedules row with matching ID alongside import_runs so the worker can claim work.",
          "The application inserts an outcomes row for every selected space alongside import_runs so the worker can claim work."
        ],
        "answer": 1,
        "explanation": "The server inserts a paired job so a worker can claim the new run."
      },
      {
        "prompt": "When are source pages first downloaded?",
        "options": [
          "Source pages are first downloaded during selected-space validation after durable queue creation.",
          "Source pages are first downloaded before the queue transaction commits after durable queue creation.",
          "Source pages are first downloaded when the initial cursor is written after durable queue creation.",
          "Source pages are first downloaded after a worker claims the job after durable queue creation."
        ],
        "answer": 3,
        "explanation": "Queuing persists intent; the worker performs the later page crawl."
      },
      {
        "prompt": "What does the server validate about selected spaces?",
        "options": [
          "The application server checks that they are live accessible spaces before inserting import_runs and jobs.",
          "The application server checks that they were imported in a prior run before inserting import_runs and jobs.",
          "The application server checks that they have active document chunks before inserting import_runs and jobs.",
          "The application server checks that they belong to any tenant connection before inserting import_runs and jobs."
        ],
        "answer": 0,
        "explanation": "The server lists current spaces for the active grant and checks the requested IDs."
      },
      {
        "prompt": "In queue a manual import, Owner browser has completed the action 'Submit selected spaces'. Which actor or table acts next?",
        "options": [
          "Owner browser begins the flow with the operation \"Submit selected spaces\" before Application server starts.",
          "Confluence spaces API carries out \"Confirm accessible spaces\" after Application server completes \"Validate role and IDs\".",
          "connections carries out \"Lock owned grant\" after Confluence spaces API completes \"Confirm accessible spaces\".",
          "Application server carries out \"Validate role and IDs\" after Owner browser completes \"Submit selected spaces\"."
        ],
        "answer": 3,
        "explanation": "The next documented stage is Application server: Validate role and IDs. This follows Owner browser in the execution path."
      },
      {
        "prompt": "In queue a manual import, Application server has completed the action 'Validate role and IDs'. Which actor or table acts next?",
        "options": [
          "Application server carries out \"Validate role and IDs\" after Owner browser completes \"Submit selected spaces\".",
          "Confluence spaces API carries out \"Confirm accessible spaces\" after Application server completes \"Validate role and IDs\".",
          "connections carries out \"Lock owned grant\" after Confluence spaces API completes \"Confirm accessible spaces\".",
          "import_runs carries out \"Insert pending checkpoint\" after connections completes \"Lock owned grant\"."
        ],
        "answer": 1,
        "explanation": "The next documented stage is Confluence spaces API: Confirm accessible spaces. This follows Application server in the execution path."
      },
      {
        "prompt": "In queue a manual import, Confluence spaces API has completed the action 'Confirm accessible spaces'. Which actor or table acts next?",
        "options": [
          "Confluence spaces API carries out \"Confirm accessible spaces\" after Application server completes \"Validate role and IDs\".",
          "import_runs carries out \"Insert pending checkpoint\" after connections completes \"Lock owned grant\".",
          "connections carries out \"Lock owned grant\" after Confluence spaces API completes \"Confirm accessible spaces\".",
          "jobs carries out \"Insert paired pending task\" after import_runs completes \"Insert pending checkpoint\"."
        ],
        "answer": 2,
        "explanation": "The next documented stage is connections: Lock owned grant. This follows Confluence spaces API in the execution path."
      },
      {
        "prompt": "In queue a manual import, connections has completed the action 'Lock owned grant'. Which actor or table acts next?",
        "options": [
          "import_runs carries out \"Insert pending checkpoint\" after connections completes \"Lock owned grant\".",
          "connections carries out \"Lock owned grant\" after Confluence spaces API completes \"Confirm accessible spaces\".",
          "jobs carries out \"Insert paired pending task\" after import_runs completes \"Insert pending checkpoint\".",
          "Owner browser begins the flow with the operation \"Submit selected spaces\" before Application server starts."
        ],
        "answer": 0,
        "explanation": "The next documented stage is import_runs: Insert pending checkpoint. This follows connections in the execution path."
      },
      {
        "prompt": "In queue a manual import, import_runs has completed the action 'Insert pending checkpoint'. Which actor or table acts next?",
        "options": [
          "import_runs carries out \"Insert pending checkpoint\" after connections completes \"Lock owned grant\".",
          "Owner browser begins the flow with the operation \"Submit selected spaces\" before Application server starts.",
          "Application server carries out \"Validate role and IDs\" after Owner browser completes \"Submit selected spaces\".",
          "jobs carries out \"Insert paired pending task\" after import_runs completes \"Insert pending checkpoint\"."
        ],
        "answer": 3,
        "explanation": "The next documented stage is jobs: Insert paired pending task. This follows import_runs in the execution path."
      }
    ],
    "medium": [
      {
        "prompt": "Why do import_runs.id and jobs.id match?",
        "options": [
          "Matching import_runs.id and jobs.id exist to identify a source page version during worker claim and progress lookup.",
          "Matching import_runs.id and jobs.id exist to pair business progress with queue work during worker claim and progress lookup.",
          "Matching import_runs.id and jobs.id exist to reuse a browser session token during worker claim and progress lookup.",
          "Matching import_runs.id and jobs.id exist to encode the selected space list during worker claim and progress lookup."
        ],
        "answer": 1,
        "explanation": "The worker can use a claimed job ID to find its corresponding run."
      },
      {
        "prompt": "What blocks a second active import for one connection?",
        "options": [
          "The application server relies on a chunk ordinal uniqueness rule to prevent another active import_runs row for the same connection.",
          "The application server relies on a session expiry threshold to prevent another active import_runs row for the same connection.",
          "The application server relies on a citation label comparison to prevent another active import_runs row for the same connection.",
          "The application server relies on an active-run check and unique index to prevent another active import_runs row for the same connection."
        ],
        "answer": 3,
        "explanation": "The endpoint checks existing active statuses, backed by a partial unique index."
      },
      {
        "prompt": "Why fetch available spaces before queuing?",
        "options": [
          "The application lists current Confluence spaces to embed source pages immediately before a queue transaction.",
          "The application lists current Confluence spaces to refresh every browser session before a queue transaction.",
          "The application lists current Confluence spaces to reject inaccessible or stale choices before a queue transaction.",
          "The application lists current Confluence spaces to delete old document versions before a queue transaction."
        ],
        "answer": 2,
        "explanation": "Current Confluence space visibility is validated before the durable run/job transaction."
      },
      {
        "prompt": "Which row is locked before the queue inserts?",
        "options": [
          "The application server locks the selected connection while checking active work and inserting import_runs and jobs.",
          "The application server locks the newest document chunk while checking active work and inserting import_runs and jobs.",
          "The application server locks the current conversation while checking active work and inserting import_runs and jobs.",
          "The application server locks the browser session cookie while checking active work and inserting import_runs and jobs."
        ],
        "answer": 0,
        "explanation": "The server locks the owned connection while checking active work and creating the run."
      },
      {
        "prompt": "What does pending mean just after the transaction?",
        "options": [
          "A pending import_runs row means every page has been indexed at the end of the queue transaction.",
          "A pending import_runs row means work is queued but no page is fetched at the end of the queue transaction.",
          "A pending import_runs row means the grant is waiting for callback at the end of the queue transaction.",
          "A pending import_runs row means the worker lease has expired at the end of the queue transaction."
        ],
        "answer": 1,
        "explanation": "The initial run and job are durable instructions for later processing."
      },
      {
        "prompt": "At the connections.id checkpoint in queue a manual import, which database operation matches the documented field map?",
        "options": [
          "The application server reads connections.id as a guard while leaving its persisted value unchanged.",
          "The application server inserts connections.id as part of a newly committed database row.",
          "The application server updates connections.id on an existing row after the required checks.",
          "The application server deletes the connections row carrying id after the operation succeeds."
        ],
        "answer": 0,
        "explanation": "The field map describes connections.id as 'read and lock'. In this flow that is a read operation."
      },
      {
        "prompt": "At the connections.user_id checkpoint in queue a manual import, which database operation matches the documented field map?",
        "options": [
          "The application server inserts connections.user_id as part of a newly committed database row.",
          "The application server updates connections.user_id on an existing row after the required checks.",
          "The application server reads connections.user_id as a guard while leaving its persisted value unchanged.",
          "The application server deletes the connections row carrying user_id after the operation succeeds."
        ],
        "answer": 2,
        "explanation": "The field map describes connections.user_id as 'read and lock'. In this flow that is a read operation."
      },
      {
        "prompt": "At the connections.grant_status checkpoint in queue a manual import, which database operation matches the documented field map?",
        "options": [
          "The application server inserts connections.grant_status as part of a newly committed database row.",
          "The application server updates connections.grant_status on an existing row after the required checks.",
          "The application server deletes the connections row carrying grant_status after the operation succeeds.",
          "The application server reads connections.grant_status as a guard while leaving its persisted value unchanged."
        ],
        "answer": 3,
        "explanation": "The field map describes connections.grant_status as 'read and lock'. In this flow that is a read operation."
      },
      {
        "prompt": "At the import_runs.space_ids checkpoint in queue a manual import, which database operation matches the documented field map?",
        "options": [
          "The application server reads import_runs.space_ids as a guard while leaving its persisted value unchanged.",
          "The application server inserts import_runs.space_ids as part of a newly committed database row.",
          "The application server updates import_runs.space_ids on an existing row after the required checks.",
          "The application server deletes the import_runs row carrying space_ids after the operation succeeds."
        ],
        "answer": 1,
        "explanation": "The field map describes import_runs.space_ids as 'insert initial run'. In this flow that is a insert operation."
      },
      {
        "prompt": "At the import_runs.space_index checkpoint in queue a manual import, which database operation matches the documented field map?",
        "options": [
          "The application server inserts import_runs.space_index as part of a newly committed database row.",
          "The application server reads import_runs.space_index as a guard while leaving its persisted value unchanged.",
          "The application server updates import_runs.space_index on an existing row after the required checks.",
          "The application server deletes the import_runs row carrying space_index after the operation succeeds."
        ],
        "answer": 0,
        "explanation": "The field map describes import_runs.space_index as 'insert initial run'. In this flow that is a insert operation."
      }
    ],
    "hard": [
      {
        "prompt": "If the jobs insert fails, what becomes of import_runs?",
        "options": [
          "If the jobs insert fails, the run remains pending alone for the attempted queue transaction.",
          "If the jobs insert fails, the run is marked partial for the attempted queue transaction.",
          "If the jobs insert fails, the new run rolls back too for the attempted queue transaction.",
          "If the jobs insert fails, a schedule creates a replacement job for the attempted queue transaction."
        ],
        "answer": 2,
        "explanation": "The paired inserts share one transaction so the run is not orphaned."
      },
      {
        "prompt": "What protects concurrent requests racing to start the same connection?",
        "options": [
          "The partial unique active-run index prevents two concurrent manual requests creating active runs for one connection.",
          "The latest chunk source_hash prevents two concurrent manual requests creating active runs for one connection.",
          "The OAuth state digest prevents two concurrent manual requests creating active runs for one connection.",
          "The next schedule timestamp prevents two concurrent manual requests creating active runs for one connection."
        ],
        "answer": 0,
        "explanation": "The database index backs up application checks against duplicate active runs."
      },
      {
        "prompt": "What happens if selected spaces are not in the live listing?",
        "options": [
          "When selected spaces are absent from the live listing, a worker silently skips those spaces before queue inserts.",
          "When selected spaces are absent from the live listing, the run stores them as failed outcomes before queue inserts.",
          "When selected spaces are absent from the live listing, the browser retries as a schedule before queue inserts.",
          "When selected spaces are absent from the live listing, the request is rejected before queueing before queue inserts."
        ],
        "answer": 3,
        "explanation": "The owner cannot queue spaces the selected grant cannot currently access."
      },
      {
        "prompt": "A member has an active site connection. Can they start the import?",
        "options": [
          "With member role, yes, if the token has not expired even if the user can view the connection.",
          "With member role, no, the start action requires owner role even if the user can view the connection.",
          "With member role, yes, if the space ID is numeric even if the user can view the connection.",
          "With member role, only after claiming a worker lease even if the user can view the connection."
        ],
        "answer": 1,
        "explanation": "Connection visibility does not override the endpoint's separate owner authorization."
      },
      {
        "prompt": "If source authorization is revoked during space listing, what may occur?",
        "options": [
          "If Confluence returns revoked authorization while listing spaces, the run begins with active chunks before queueing.",
          "If Confluence returns revoked authorization while listing spaces, the cursor advances to the next space before queueing.",
          "If Confluence returns revoked authorization while listing spaces, the grant is quarantined instead of queued before queueing.",
          "If Confluence returns revoked authorization while listing spaces, the job becomes a probe before queueing."
        ],
        "answer": 2,
        "explanation": "A 401/403 can invalidate the grant before any new import work is committed."
      },
      {
        "prompt": "Two owner requests pass the active-run check at nearly the same time. What stops overlap?",
        "options": [
          "The browser session token serializes requests before the database is opened.",
          "The partial unique index rejects a second active import_runs row for the same connection.",
          "The worker lease prevents either application request from inserting jobs.",
          "The imported_pages version key rejects duplicate import_runs and jobs queue transactions."
        ],
        "answer": 1,
        "explanation": "The index is a database backstop when application checks race."
      },
      {
        "prompt": "The application server validates selected space 123, then the paired jobs insert fails. What is durable?",
        "options": [
          "The import_runs row remains pending and waits for a worker to recreate jobs.",
          "The jobs row remains pending while import_runs is marked partial.",
          "The application stores imported_pages for space 123 before returning an error.",
          "Neither the new import_runs row nor its jobs row commits from that failed transaction."
        ],
        "answer": 3,
        "explanation": "Run and job inserts share one transaction."
      },
      {
        "prompt": "The owner selects space 123, but the live grant now lists only space 456. What is queued?",
        "options": [
          "No run or job is inserted because current Confluence visibility rejects space 123.",
          "The application server queues space 123 and lets the worker mark its pages failed.",
          "The application server changes connections.cloud_id to make Confluence space 123 accessible.",
          "The worker inserts a schedule that retries space 123 without permission."
        ],
        "answer": 0,
        "explanation": "The selected IDs must be a subset of currently accessible spaces."
      },
      {
        "prompt": "A queued run is pending while no worker has claimed it. Which rows have changed?",
        "options": [
          "The worker inserted imported_pages and document_chunks before taking a jobs lease.",
          "The application marked document_versions.active true while the paired jobs row remained absent.",
          "The application inserted paired import_runs and jobs; imported_pages remains untouched so far.",
          "The browser stored space IDs only in sessions until the first worker poll."
        ],
        "answer": 2,
        "explanation": "Queueing persists intent; source page writes happen after a worker claim and fetch."
      },
      {
        "prompt": "Confluence returns 401 while the application server lists spaces before queueing. What follows?",
        "options": [
          "The application server inserts pending jobs and lets the worker repair the revoked grant.",
          "The grant may be quarantined, and no new import_runs or jobs transaction is committed.",
          "The browser session expiry is extended so space listing can resume.",
          "The database advances import_runs.cursor despite never creating the manual import run."
        ],
        "answer": 1,
        "explanation": "A revoked grant can trigger quarantine during pre-queue live validation."
      }
    ]
  },
  "queue-a-scheduled-import": {
    "basic": [
      {
        "prompt": "A due time arrives while the queue is idle. Which process creates the next run?",
        "options": [
          "The owner browser session creates the next import_runs row after finding a due sync_schedules entry.",
          "The previous run handler creates the next import_runs row after finding a due sync_schedules entry.",
          "The OAuth site selector creates the next import_runs row after finding a due sync_schedules entry.",
          "The worker scheduler creates the next import_runs row after finding a due sync_schedules entry."
        ],
        "answer": 3,
        "explanation": "The worker checks due schedules when it has no claimable queue job."
      },
      {
        "prompt": "A completed crawl must be repeated later with the same spaces. Where is that intent stored?",
        "options": [
          "The recurring space selection and due time are stored the import_runs row.",
          "The recurring space selection and due time are stored the sync_schedules row.",
          "The recurring space selection and due time are stored the jobs row.",
          "The recurring space selection and due time are stored the connections row."
        ],
        "answer": 1,
        "explanation": "The schedule row holds space_ids and next_run_at for recurring crawls."
      },
      {
        "prompt": "A due schedule creates a run before any page fetch. What status should that run have?",
        "options": [
          "A scheduled import_runs row begins a pending state before Confluence pages are fetched.",
          "A scheduled import_runs row begins a completed state before Confluence pages are fetched.",
          "A scheduled import_runs row begins a partial state before Confluence pages are fetched.",
          "A scheduled import_runs row begins a rate-limited state before Confluence pages are fetched."
        ],
        "answer": 0,
        "explanation": "The scheduler inserts a fresh run using default pending state and zero progress."
      },
      {
        "prompt": "What happens to next_run_at when work is queued?",
        "options": [
          "When a due schedule queues work, it waits for the run to complete in sync_schedules.next_run_at.",
          "When a due schedule queues work, it resets to the last run's start in sync_schedules.next_run_at.",
          "When a due schedule queues work, it advances about thirty minutes in sync_schedules.next_run_at.",
          "When a due schedule queues work, it is cleared while work is pending in sync_schedules.next_run_at."
        ],
        "answer": 2,
        "explanation": "The scheduler moves the due time forward in the same transaction as run and job creation."
      },
      {
        "prompt": "Does the schedule reuse the prior run ID?",
        "options": [
          "The worker yes, it resets the prior run when it queues a later scheduled crawl.",
          "The worker yes, it copies the old cursor when it queues a later scheduled crawl.",
          "The worker only if the prior run was partial when it queues a later scheduled crawl.",
          "The worker no, it creates a fresh run and job when it queues a later scheduled crawl."
        ],
        "answer": 3,
        "explanation": "Each scheduled crawl gets a new run ID and paired queue job."
      },
      {
        "prompt": "In queue a scheduled import, Worker loop has completed the action 'No claimable job'. Which actor or table acts next?",
        "options": [
          "Worker loop begins the flow with the operation \"No claimable job\" before sync_schedules starts.",
          "connections carries out \"Require active grant and lock\" after sync_schedules completes \"Find due spaces\".",
          "sync_schedules carries out \"Find due spaces\" after Worker loop completes \"No claimable job\".",
          "import_runs carries out \"Insert fresh pending run\" after connections completes \"Require active grant and lock\"."
        ],
        "answer": 2,
        "explanation": "The next documented stage is sync_schedules: Find due spaces. This follows Worker loop in the execution path."
      },
      {
        "prompt": "In queue a scheduled import, sync_schedules has completed the action 'Find due spaces'. Which actor or table acts next?",
        "options": [
          "connections carries out \"Require active grant and lock\" after sync_schedules completes \"Find due spaces\".",
          "sync_schedules carries out \"Find due spaces\" after Worker loop completes \"No claimable job\".",
          "import_runs carries out \"Insert fresh pending run\" after connections completes \"Require active grant and lock\".",
          "jobs carries out \"Insert matching task\" after import_runs completes \"Insert fresh pending run\"."
        ],
        "answer": 0,
        "explanation": "The next documented stage is connections: Require active grant and lock. This follows sync_schedules in the execution path."
      },
      {
        "prompt": "In queue a scheduled import, connections has completed the action 'Require active grant and lock'. Which actor or table acts next?",
        "options": [
          "connections carries out \"Require active grant and lock\" after sync_schedules completes \"Find due spaces\".",
          "import_runs carries out \"Insert fresh pending run\" after connections completes \"Require active grant and lock\".",
          "jobs carries out \"Insert matching task\" after import_runs completes \"Insert fresh pending run\".",
          "sync_schedules carries out \"Move next_run_at\" after jobs completes \"Insert matching task\"."
        ],
        "answer": 1,
        "explanation": "The next documented stage is import_runs: Insert fresh pending run. This follows connections in the execution path."
      },
      {
        "prompt": "In queue a scheduled import, import_runs has completed the action 'Insert fresh pending run'. Which actor or table acts next?",
        "options": [
          "import_runs carries out \"Insert fresh pending run\" after connections completes \"Require active grant and lock\".",
          "sync_schedules carries out \"Move next_run_at\" after jobs completes \"Insert matching task\".",
          "Worker loop begins the flow with the operation \"No claimable job\" before sync_schedules starts.",
          "jobs carries out \"Insert matching task\" after import_runs completes \"Insert fresh pending run\"."
        ],
        "answer": 3,
        "explanation": "The next documented stage is jobs: Insert matching task. This follows import_runs in the execution path."
      },
      {
        "prompt": "In queue a scheduled import, jobs has completed the action 'Insert matching task'. Which actor or table acts next?",
        "options": [
          "jobs carries out \"Insert matching task\" after import_runs completes \"Insert fresh pending run\".",
          "Worker loop begins the flow with the operation \"No claimable job\" before sync_schedules starts.",
          "sync_schedules carries out \"Move next_run_at\" after jobs completes \"Insert matching task\".",
          "sync_schedules carries out \"Find due spaces\" after Worker loop completes \"No claimable job\"."
        ],
        "answer": 2,
        "explanation": "The next documented stage is sync_schedules: Move next_run_at. This follows jobs in the execution path."
      }
    ],
    "medium": [
      {
        "prompt": "Which connection is eligible for a due schedule?",
        "options": [
          "A due schedule may use an active grant with no active run before creating a new import_runs row.",
          "A due schedule may use an invalid grant with a failed run before creating a new import_runs row.",
          "A due schedule may use any connection with a recent page before creating a new import_runs row.",
          "A due schedule may use any account with a session before creating a new import_runs row."
        ],
        "answer": 0,
        "explanation": "The scheduler requires an active grant and excludes pending, running, or rate-limited runs."
      },
      {
        "prompt": "Why use SKIP LOCKED while selecting due work?",
        "options": [
          "SKIP LOCKED is used to sort pages by Confluence cursor as workers inspect due connections.",
          "SKIP LOCKED is used to hide old source versions as workers inspect due connections.",
          "SKIP LOCKED is used to avoid a duplicate connection claim as workers inspect due connections.",
          "SKIP LOCKED is used to prevent owner logout as workers inspect due connections."
        ],
        "answer": 2,
        "explanation": "Concurrent schedulers can move past a connection row locked by another worker."
      },
      {
        "prompt": "What happens if the queue is not idle?",
        "options": [
          "When the queue already has claimable work, every schedule is deleted before scheduling due imports.",
          "When the queue already has claimable work, claimable jobs are processed first before scheduling due imports.",
          "When the queue already has claimable work, all due times reset to now before scheduling due imports.",
          "When the queue already has claimable work, the owner must restart OAuth before scheduling due imports."
        ],
        "answer": 1,
        "explanation": "The worker checks schedules after finding no claimable work in the main queue."
      },
      {
        "prompt": "What does the new jobs row represent?",
        "options": [
          "The new jobs row represents a completed page outcome for the scheduled import run.",
          "The new jobs row represents a browser session record for the scheduled import run.",
          "The new jobs row represents a viewer access proof for the scheduled import run.",
          "The new jobs row represents a claimable import task for the scheduled import run."
        ],
        "answer": 3,
        "explanation": "The job carries queue status and lease ownership for the scheduled run."
      },
      {
        "prompt": "What if no due eligible schedule exists?",
        "options": [
          "With no eligible due schedule, no new run is inserted in import_runs or jobs.",
          "With no eligible due schedule, an empty run is inserted in import_runs or jobs.",
          "With no eligible due schedule, an invalid grant is refreshed in import_runs or jobs.",
          "With no eligible due schedule, all existing runs are retried in import_runs or jobs."
        ],
        "answer": 0,
        "explanation": "schedule_due returns no ID and the worker may sleep briefly."
      },
      {
        "prompt": "At the sync_schedules.space_ids checkpoint in queue a scheduled import, which database operation matches the documented field map?",
        "options": [
          "The worker scheduler inserts sync_schedules.space_ids as part of a newly committed database row.",
          "The worker scheduler updates sync_schedules.space_ids on an existing row after the required checks.",
          "The worker scheduler deletes the sync_schedules row carrying space_ids after the operation succeeds.",
          "The worker scheduler reads sync_schedules.space_ids as a guard while leaving its persisted value unchanged."
        ],
        "answer": 3,
        "explanation": "The field map describes sync_schedules.space_ids as 'read due values'. In this flow that is a read operation."
      },
      {
        "prompt": "At the sync_schedules.next_run_at checkpoint in queue a scheduled import, which database operation matches the documented field map?",
        "options": [
          "The worker scheduler inserts sync_schedules.next_run_at as part of a newly committed database row.",
          "The worker scheduler reads sync_schedules.next_run_at as a guard while leaving its persisted value unchanged.",
          "The worker scheduler updates sync_schedules.next_run_at on an existing row after the required checks.",
          "The worker scheduler deletes the sync_schedules row carrying next_run_at after the operation succeeds."
        ],
        "answer": 1,
        "explanation": "The field map describes sync_schedules.next_run_at as 'read due values'. In this flow that is a read operation."
      },
      {
        "prompt": "At the connections.grant_status checkpoint in queue a scheduled import, which database operation matches the documented field map?",
        "options": [
          "The worker scheduler inserts connections.grant_status as part of a newly committed database row.",
          "The worker scheduler updates connections.grant_status on an existing row after the required checks.",
          "The worker scheduler reads connections.grant_status as a guard while leaving its persisted value unchanged.",
          "The worker scheduler deletes the connections row carrying grant_status after the operation succeeds."
        ],
        "answer": 2,
        "explanation": "The field map describes connections.grant_status as 'read active and lock'. In this flow that is a read operation."
      },
      {
        "prompt": "At the import_runs.id checkpoint in queue a scheduled import, which database operation matches the documented field map?",
        "options": [
          "The worker scheduler inserts import_runs.id as part of a newly committed database row.",
          "The worker scheduler reads import_runs.id as a guard while leaving its persisted value unchanged.",
          "The worker scheduler updates import_runs.id on an existing row after the required checks.",
          "The worker scheduler deletes the import_runs row carrying id after the operation succeeds."
        ],
        "answer": 0,
        "explanation": "The field map describes import_runs.id as 'insert'. In this flow that is a insert operation."
      },
      {
        "prompt": "At the import_runs.connection_id checkpoint in queue a scheduled import, which database operation matches the documented field map?",
        "options": [
          "The worker scheduler reads import_runs.connection_id as a guard while leaving its persisted value unchanged.",
          "The worker scheduler updates import_runs.connection_id on an existing row after the required checks.",
          "The worker scheduler deletes the import_runs row carrying connection_id after the operation succeeds.",
          "The worker scheduler inserts import_runs.connection_id as part of a newly committed database row."
        ],
        "answer": 3,
        "explanation": "The field map describes import_runs.connection_id as 'insert'. In this flow that is a insert operation."
      }
    ],
    "hard": [
      {
        "prompt": "If another run is already rate limited, what happens to its schedule?",
        "options": [
          "A rate-limited existing run means a duplicate active run starts for that connection’s schedule.",
          "A rate-limited existing run means it is skipped for now for that connection’s schedule.",
          "A rate-limited existing run means the old run is deleted for that connection’s schedule.",
          "A rate-limited existing run means its pages are immediately removed for that connection’s schedule."
        ],
        "answer": 1,
        "explanation": "Rate-limited is one of the active states excluded from scheduled overlap."
      },
      {
        "prompt": "If the transaction fails after inserting the run, what happens?",
        "options": [
          "If the scheduler transaction fails, only the due time remains advanced for the run, job, and due timestamp.",
          "If the scheduler transaction fails, the job commits without its run for the run, job, and due timestamp.",
          "If the scheduler transaction fails, the run becomes completed automatically for the run, job, and due timestamp.",
          "If the scheduler transaction fails, run, job, and due-time change roll back for the run, job, and due timestamp."
        ],
        "answer": 3,
        "explanation": "The scheduler performs related inserts and schedule advance atomically."
      },
      {
        "prompt": "Why advance the due time when queueing, not after crawling?",
        "options": [
          "Advancing next_run_at at queue time exists to erase failed page outcomes while the pending job waits.",
          "Advancing next_run_at at queue time exists to renew all access tokens while the pending job waits.",
          "Advancing next_run_at at queue time exists to avoid immediate duplicate queueing while the pending job waits.",
          "Advancing next_run_at at queue time exists to publish inactive versions while the pending job waits."
        ],
        "answer": 2,
        "explanation": "The schedule should not remain continuously due while its pending job awaits a worker."
      },
      {
        "prompt": "How does the active-run unique index help the scheduler?",
        "options": [
          "The active-run unique index it guards a race against overlapping runs when concurrent schedulers race.",
          "The active-run unique index it guarantees every page is accessible when concurrent schedulers race.",
          "The active-run unique index it proves a token was refreshed when concurrent schedulers race.",
          "The active-run unique index it stores the last successful cursor when concurrent schedulers race."
        ],
        "answer": 0,
        "explanation": "The index prevents two active runs for one connection even if concurrent checks race."
      },
      {
        "prompt": "Which data does schedule_due avoid touching?",
        "options": [
          "The schedule_due path leaves the schedule's due timestamp to the later page-fetching worker.",
          "The schedule_due path leaves fetched pages and embeddings to the later page-fetching worker.",
          "The schedule_due path leaves the new import run row to the later page-fetching worker.",
          "The schedule_due path leaves the paired jobs row to the later page-fetching worker."
        ],
        "answer": 1,
        "explanation": "The scheduler creates work; the later claimed worker performs page fetching and indexing."
      },
      {
        "prompt": "Two idle workers inspect the same due schedule concurrently. What prevents duplicate queueing?",
        "options": [
          "Connection-row locking and the active-run index keep one scheduled import active for the site.",
          "Both workers insert import_runs rows because sync_schedules.next_run_at is treated as only advisory.",
          "The browser session serializes the worker loop through its cookie token.",
          "The imported_pages primary key rejects one worker after both jobs commit."
        ],
        "answer": 0,
        "explanation": "The scheduler uses SKIP LOCKED and a unique active-run backstop."
      },
      {
        "prompt": "A due schedule has an existing rate-limited run. What does the idle worker do?",
        "options": [
          "The scheduler creates a fresh run because the old worker is sleeping.",
          "The scheduler deletes the rate-limited run before copying its cursor.",
          "The scheduler skips that connection instead of creating another active import run.",
          "The scheduler marks the grant invalid solely due to rate limiting."
        ],
        "answer": 2,
        "explanation": "Rate-limited is an active run state excluded from scheduled overlap."
      },
      {
        "prompt": "The schedule update fails after the run and job inserts in one transaction. What remains?",
        "options": [
          "The run and job commit while next_run_at remains immediately due.",
          "The due time advances even though the new jobs row disappears.",
          "The worker creates imported_pages to compensate for the failed schedule update.",
          "The transaction rolls back both queue rows and leaves next_run_at unchanged."
        ],
        "answer": 3,
        "explanation": "The run, job, and due-time change are atomic."
      },
      {
        "prompt": "Why advance next_run_at when the scheduled run is queued rather than completed?",
        "options": [
          "The source page cursor must be encoded inside next_run_at before fetching.",
          "The new pending job should not leave the schedule continuously due to another worker.",
          "The browser must see a new owner membership before the job can be claimed.",
          "The grant expiry is extended by thirty minutes whenever the queue is idle."
        ],
        "answer": 1,
        "explanation": "Advancing at queue time prevents immediate duplicate scheduling."
      },
      {
        "prompt": "An idle worker finds no due schedule with an active grant. What does it persist?",
        "options": [
          "No new import_runs or jobs row is inserted; the worker can sleep and poll again.",
          "The worker inserts an empty completed run to record the idle check.",
          "The application creates a new connections row with grant_status pending for the schedule.",
          "The database clears every sync_schedules.space_ids value until a grant returns."
        ],
        "answer": 0,
        "explanation": "No eligible due work means schedule_due returns no run ID."
      }
    ]
  },
  "claim-an-import-job": {
    "basic": [
      {
        "prompt": "Several jobs exist, but only one is ready now. Which one can the worker claim?",
        "options": [
          "The worker may claim a pending job due now from jobs when its availability and lease permit.",
          "The worker may claim a pending job due tomorrow from jobs when its availability and lease permit.",
          "The worker may claim a running job with live lease from jobs when its availability and lease permit.",
          "The worker may claim a completed job from yesterday from jobs when its availability and lease permit."
        ],
        "answer": 0,
        "explanation": "The claim query selects due pending work or an expired running lease."
      },
      {
        "prompt": "A worker's lease expires. Which row holds the lease and claim count?",
        "options": [
          "The lease expiry and claim count are stored the import run row.",
          "The lease expiry and claim count are stored the sync schedule row.",
          "The lease expiry and claim count are stored the queue jobs row.",
          "The lease expiry and claim count are stored the imported page row."
        ],
        "answer": 2,
        "explanation": "Queue ownership and claim generation live on the jobs row."
      },
      {
        "prompt": "What happens to attempts when a claim succeeds?",
        "options": [
          "When a worker claims jobs, it stays at the prior value for the new claim generation.",
          "When a worker claims jobs, it increments by one for the new claim generation.",
          "When a worker claims jobs, it resets to the first attempt for the new claim generation.",
          "When a worker claims jobs, it copies the run retry count for the new claim generation."
        ],
        "answer": 1,
        "explanation": "Each claim receives a new attempt number to fence stale workers."
      },
      {
        "prompt": "A worker claims a job at 10:00. Which initial lease duration does it receive?",
        "options": [
          "At claim time, jobs.lease_until advances ten minutes from the database clock.",
          "At claim time, jobs.lease_until advances thirty minutes from the database clock.",
          "At claim time, jobs.lease_until advances seven days from the database clock.",
          "At claim time, jobs.lease_until advances sixty seconds from the database clock."
        ],
        "answer": 3,
        "explanation": "Claim sets lease_until to now plus sixty seconds."
      },
      {
        "prompt": "The worker has claimed the job and started its run. Which run state reflects that?",
        "options": [
          "After a successful claim, import_runs.status becomes a running state for processing.",
          "After a successful claim, import_runs.status becomes a completed state for processing.",
          "After a successful claim, import_runs.status becomes a cancelled state for processing.",
          "After a successful claim, import_runs.status becomes a partial state for processing."
        ],
        "answer": 0,
        "explanation": "The worker reads its checkpoint and marks an eligible import run running."
      },
      {
        "prompt": "In claim an import job, Worker has completed the action 'Poll queue'. Which actor or table acts next?",
        "options": [
          "Worker begins the flow with the operation \"Poll queue\" before jobs candidate starts.",
          "jobs carries out \"Set running, attempt +1, lease\" after jobs candidate completes \"Due or expired lease\".",
          "import_runs carries out \"Read checkpoint and mark running\" after jobs completes \"Set running, attempt +1, lease\".",
          "jobs candidate carries out \"Due or expired lease\" after Worker completes \"Poll queue\"."
        ],
        "answer": 3,
        "explanation": "The next documented stage is jobs candidate: Due or expired lease. This follows Worker in the execution path."
      },
      {
        "prompt": "In claim an import job, jobs candidate has completed the action 'Due or expired lease'. Which actor or table acts next?",
        "options": [
          "jobs candidate carries out \"Due or expired lease\" after Worker completes \"Poll queue\".",
          "jobs carries out \"Set running, attempt +1, lease\" after jobs candidate completes \"Due or expired lease\".",
          "import_runs carries out \"Read checkpoint and mark running\" after jobs completes \"Set running, attempt +1, lease\".",
          "connections carries out \"Read active grant\" after import_runs completes \"Read checkpoint and mark running\"."
        ],
        "answer": 1,
        "explanation": "The next documented stage is jobs: Set running, attempt +1, lease. This follows jobs candidate in the execution path."
      },
      {
        "prompt": "In claim an import job, jobs has completed the action 'Set running, attempt +1, lease'. Which actor or table acts next?",
        "options": [
          "jobs carries out \"Set running, attempt +1, lease\" after jobs candidate completes \"Due or expired lease\".",
          "connections carries out \"Read active grant\" after import_runs completes \"Read checkpoint and mark running\".",
          "import_runs carries out \"Read checkpoint and mark running\" after jobs completes \"Set running, attempt +1, lease\".",
          "Confluence API carries out \"Subsequent fetch\" after connections completes \"Read active grant\"."
        ],
        "answer": 2,
        "explanation": "The next documented stage is import_runs: Read checkpoint and mark running. This follows jobs in the execution path."
      },
      {
        "prompt": "In claim an import job, import_runs has completed the action 'Read checkpoint and mark running'. Which actor or table acts next?",
        "options": [
          "connections carries out \"Read active grant\" after import_runs completes \"Read checkpoint and mark running\".",
          "import_runs carries out \"Read checkpoint and mark running\" after jobs completes \"Set running, attempt +1, lease\".",
          "Confluence API carries out \"Subsequent fetch\" after connections completes \"Read active grant\".",
          "Worker begins the flow with the operation \"Poll queue\" before jobs candidate starts."
        ],
        "answer": 0,
        "explanation": "The next documented stage is connections: Read active grant. This follows import_runs in the execution path."
      },
      {
        "prompt": "In claim an import job, connections has completed the action 'Read active grant'. Which actor or table acts next?",
        "options": [
          "connections carries out \"Read active grant\" after import_runs completes \"Read checkpoint and mark running\".",
          "Worker begins the flow with the operation \"Poll queue\" before jobs candidate starts.",
          "jobs candidate carries out \"Due or expired lease\" after Worker completes \"Poll queue\".",
          "Confluence API carries out \"Subsequent fetch\" after connections completes \"Read active grant\"."
        ],
        "answer": 3,
        "explanation": "The next documented stage is Confluence API: Subsequent fetch. This follows connections in the execution path."
      }
    ],
    "medium": [
      {
        "prompt": "Why does the claim query use FOR UPDATE SKIP LOCKED?",
        "options": [
          "FOR UPDATE SKIP LOCKED exists to avoid refreshing an expired grant when workers select jobs concurrently.",
          "FOR UPDATE SKIP LOCKED exists to avoid claiming a row another worker locked when workers select jobs concurrently.",
          "FOR UPDATE SKIP LOCKED exists to skip chunks lacking embeddings when workers select jobs concurrently.",
          "FOR UPDATE SKIP LOCKED exists to skip old chat citations when workers select jobs concurrently."
        ],
        "answer": 1,
        "explanation": "Concurrent workers can claim different jobs without waiting for the same row."
      },
      {
        "prompt": "What does the worker read from import_runs after claim?",
        "options": [
          "After claim, the worker reads the browser's raw OAuth state from import_runs for its page checkpoint.",
          "After claim, the worker reads the answer provider's prompt from import_runs for its page checkpoint.",
          "After claim, the worker reads the user's password hash from import_runs for its page checkpoint.",
          "After claim, the worker reads saved space index and cursor from import_runs for its page checkpoint."
        ],
        "answer": 3,
        "explanation": "The run stores business progress independently from the queue job."
      },
      {
        "prompt": "Why read the connection row at this stage?",
        "options": [
          "The worker reads connections to determine the session cookie expiry before attempting Confluence page requests.",
          "The worker reads connections to choose a note title before attempting Confluence page requests.",
          "The worker reads connections to obtain the active grant and cloud site before attempting Confluence page requests.",
          "The worker reads connections to export capture payloads before attempting Confluence page requests."
        ],
        "answer": 2,
        "explanation": "The worker needs the selected site and encrypted credentials for later Confluence requests."
      },
      {
        "prompt": "What happens if no eligible job is found?",
        "options": [
          "If jobs has no eligible work, the worker checks due schedules in the worker loop.",
          "If jobs has no eligible work, it marks all runs completed in the worker loop.",
          "If jobs has no eligible work, it inserts an empty page in the worker loop.",
          "If jobs has no eligible work, it resets each job attempt in the worker loop."
        ],
        "answer": 0,
        "explanation": "The worker's idle path may schedule a due import and otherwise sleep."
      },
      {
        "prompt": "Does claiming alone create imported_pages rows?",
        "options": [
          "Claiming a job yes, one per selected space because page fetching occurs afterward.",
          "Claiming a job no, fetching follows the claim because page fetching occurs afterward.",
          "Claiming a job yes, one for each old cursor because page fetching occurs afterward.",
          "Claiming a job only when the lease is sixty seconds because page fetching occurs afterward."
        ],
        "answer": 1,
        "explanation": "The claim changes queue and run state; page writes happen after HTTP fetch and validation."
      },
      {
        "prompt": "At the jobs.status checkpoint in claim an import job, which database operation matches the documented field map?",
        "options": [
          "The worker updates jobs.status on an existing row after the required checks.",
          "The worker reads jobs.status as a guard while leaving its persisted value unchanged.",
          "The worker inserts jobs.status as part of a newly committed database row.",
          "The worker deletes the jobs row carrying status after the operation succeeds."
        ],
        "answer": 0,
        "explanation": "The field map describes jobs.status as 'claim update'. In this flow that is a update operation."
      },
      {
        "prompt": "At the jobs.attempts checkpoint in claim an import job, which database operation matches the documented field map?",
        "options": [
          "The worker reads jobs.attempts as a guard while leaving its persisted value unchanged.",
          "The worker inserts jobs.attempts as part of a newly committed database row.",
          "The worker updates jobs.attempts on an existing row after the required checks.",
          "The worker deletes the jobs row carrying attempts after the operation succeeds."
        ],
        "answer": 2,
        "explanation": "The field map describes jobs.attempts as 'claim update'. In this flow that is a update operation."
      },
      {
        "prompt": "At the jobs.lease_until checkpoint in claim an import job, which database operation matches the documented field map?",
        "options": [
          "The worker reads jobs.lease_until as a guard while leaving its persisted value unchanged.",
          "The worker inserts jobs.lease_until as part of a newly committed database row.",
          "The worker deletes the jobs row carrying lease_until after the operation succeeds.",
          "The worker updates jobs.lease_until on an existing row after the required checks."
        ],
        "answer": 3,
        "explanation": "The field map describes jobs.lease_until as 'claim update'. In this flow that is a update operation."
      },
      {
        "prompt": "At the jobs.available_at checkpoint in claim an import job, which database operation matches the documented field map?",
        "options": [
          "The worker inserts jobs.available_at as part of a newly committed database row.",
          "The worker reads jobs.available_at as a guard while leaving its persisted value unchanged.",
          "The worker updates jobs.available_at on an existing row after the required checks.",
          "The worker deletes the jobs row carrying available_at after the operation succeeds."
        ],
        "answer": 1,
        "explanation": "The field map describes jobs.available_at as 'eligibility/order read'. In this flow that is a read operation."
      },
      {
        "prompt": "At the jobs.created_at checkpoint in claim an import job, which database operation matches the documented field map?",
        "options": [
          "The worker reads jobs.created_at as a guard while leaving its persisted value unchanged.",
          "The worker inserts jobs.created_at as part of a newly committed database row.",
          "The worker updates jobs.created_at on an existing row after the required checks.",
          "The worker deletes the jobs row carrying created_at after the operation succeeds."
        ],
        "answer": 0,
        "explanation": "The field map describes jobs.created_at as 'eligibility/order read'. In this flow that is a read operation."
      }
    ],
    "hard": [
      {
        "prompt": "Worker A loses its lease and B claims attempt 2. What blocks A's stale write?",
        "options": [
          "A stale worker write fails because a's browser session expires no longer matches the current jobs claim.",
          "A stale worker write fails because the page title changes no longer matches the current jobs claim.",
          "A stale worker write fails because a's attempt 1 no longer matches no longer matches the current jobs claim.",
          "A stale worker write fails because the schedule due time advances no longer matches the current jobs claim."
        ],
        "answer": 2,
        "explanation": "Guarded writes require the current jobs.attempts value and running status."
      },
      {
        "prompt": "Does a lease expiry mean the import finished?",
        "options": [
          "A jobs lease expiry no, it makes the job reclaimable rather than completing import_runs.",
          "A jobs lease expiry yes, the run becomes completed rather than completing import_runs.",
          "A jobs lease expiry yes, chunks are activated rather than completing import_runs.",
          "A jobs lease expiry no, it cancels the connection rather than completing import_runs."
        ],
        "answer": 0,
        "explanation": "Expiry is a recovery mechanism, not an import completion signal."
      },
      {
        "prompt": "Why separate jobs from import_runs?",
        "options": [
          "Separate jobs and import_runs rows mean one stores cookies; one stores passwords across execution and crawl state.",
          "Separate jobs and import_runs rows mean one owns embeddings; one owns citations across execution and crawl state.",
          "Separate jobs and import_runs rows mean one stores grant scopes; one stores sites across execution and crawl state.",
          "Separate jobs and import_runs rows mean one tracks claim ownership; one tracks crawl progress across execution and crawl state."
        ],
        "answer": 3,
        "explanation": "Lease and attempts belong to queue execution, while cursor and counts belong to the run."
      },
      {
        "prompt": "A cancelled run's job is claimed. What should processing do?",
        "options": [
          "When a cancelled run’s job is claimed, processing reopen the run automatically before page crawling.",
          "When a cancelled run’s job is claimed, processing stop instead of crawling pages before page crawling.",
          "When a cancelled run’s job is claimed, processing ignore the cancelled status before page crawling.",
          "When a cancelled run’s job is claimed, processing create a new source version before page crawling."
        ],
        "answer": 1,
        "explanation": "process_claimed checks run and connection state before external page work."
      },
      {
        "prompt": "Which value identifies the claim generation used in later checks?",
        "options": [
          "import_runs.space_index identifies the jobs claim generation used to fence stale writes.",
          "connections.cloud_id identifies the jobs claim generation used to fence stale writes.",
          "jobs.attempts identifies the jobs claim generation used to fence stale writes.",
          "jobs.created_at identifies the jobs claim generation used to fence stale writes."
        ],
        "answer": 2,
        "explanation": "The attempt number fences a worker after another worker reclaims the same job."
      },
      {
        "prompt": "Worker A claims attempt one, stalls past its lease, and B claims attempt two. Can A commit?",
        "options": [
          "A may commit because its earlier HTTP request began before B claimed.",
          "A's guarded write fails because jobs.attempts no longer equals its claim generation.",
          "Worker A resets jobs.attempts to one and overwrites worker B's saved run checkpoint.",
          "The browser session chooses which worker's page response is newer."
        ],
        "answer": 1,
        "explanation": "The attempt predicate fences stale workers after a reclaim."
      },
      {
        "prompt": "Two workers poll the queue at the same instant. How is one jobs row protected?",
        "options": [
          "Both workers claim the same row and compare response timestamps later.",
          "The application server grants one worker an owner browser session first.",
          "The imported_pages unique key serializes claims before jobs is updated.",
          "FOR UPDATE SKIP LOCKED lets one worker lock it while the other selects another row."
        ],
        "answer": 3,
        "explanation": "Row locking prevents duplicate claim of one queue item."
      },
      {
        "prompt": "A job lease expires while its Confluence request is still in flight. What does expiry mean?",
        "options": [
          "The jobs row is reclaimable, but import_runs is not automatically completed.",
          "The import_runs row becomes completed solely because the sixty-second jobs lease elapsed.",
          "The worker deletes the connections row before another jobs claim can occur.",
          "The browser sees every Confluence page indexed when jobs.lease_until passes."
        ],
        "answer": 0,
        "explanation": "Lease expiry is recovery eligibility, not business completion."
      },
      {
        "prompt": "A job is claimed but its paired import_run was cancelled. What should processing do?",
        "options": [
          "The worker resets import_runs.status to pending and restarts the crawl.",
          "The application inserts imported_pages immediately because the queue jobs.status is running.",
          "The worker stops before crawling pages after checking the cancelled run state.",
          "The database creates a replacement run with the same ID automatically."
        ],
        "answer": 2,
        "explanation": "The claim does not override cancellation; process_claimed verifies run state."
      },
      {
        "prompt": "The worker claims jobs, then crashes before fetching pages. What changed durably?",
        "options": [
          "imported_pages and document_chunks were inserted as part of claiming jobs.",
          "jobs.attempts and lease state changed, and import_runs may be running; pages remain untouched.",
          "The application removed sync_schedules because no Confluence page batch had returned.",
          "The browser's sessions row was updated to reflect worker ownership."
        ],
        "answer": 1,
        "explanation": "A claim changes execution state; page storage happens after HTTP and validation."
      }
    ]
  },
  "fetch-a-confluence-page-batch": {
    "basic": [
      {
        "prompt": "A run restarts after a worker crash. Which fields tell it where to fetch next?",
        "options": [
          "The worker reads attempts and lease_until on jobs to choose the next Confluence page-list request.",
          "The worker reads space_ids and grant_status on connections to choose the next Confluence page-list request.",
          "The worker reads space_index and cursor on import_runs to choose the next Confluence page-list request.",
          "The worker reads page_id and version on imported_pages to choose the next Confluence page-list request."
        ],
        "answer": 2,
        "explanation": "The run checkpoint selects the space and opaque pagination cursor."
      },
      {
        "prompt": "Which external endpoint supplies the page batch?",
        "options": [
          "The batch comes from Confluence spaces pages API before any imported_pages rows are committed.",
          "The batch comes from Confluence spaces listing API before any imported_pages rows are committed.",
          "The batch comes from Confluence individual page API before any imported_pages rows are committed.",
          "The batch comes from Atlassian OAuth resources API before any imported_pages rows are committed."
        ],
        "answer": 0,
        "explanation": "The worker asks Confluence v2 for pages in the selected space."
      },
      {
        "prompt": "A run has many pages. What upper limit does one Confluence list request use?",
        "options": [
          "One page-list HTTP request asks Confluence for up to 10 pages at most.",
          "One page-list HTTP request asks Confluence for up to 1000 pages at most.",
          "One page-list HTTP request asks Confluence for up to 1 page at most.",
          "One page-list HTTP request asks Confluence for up to 100 pages at most."
        ],
        "answer": 3,
        "explanation": "The worker calls the pages endpoint with limit 100."
      },
      {
        "prompt": "A fetched page's storage HTML is encrypted. Where is that source copy retained?",
        "options": [
          "The encrypted storage HTML is retained the document_chunks row after source-page validation.",
          "The encrypted storage HTML is retained the imported_pages row after source-page validation.",
          "The encrypted storage HTML is retained the import_runs row after source-page validation.",
          "The encrypted storage HTML is retained the jobs row after source-page validation."
        ],
        "answer": 1,
        "explanation": "The source cache retains encrypted storage body, title, version, and page identity."
      },
      {
        "prompt": "One page fails while others import. Which row preserves that page-level result?",
        "options": [
          "A single page failure is recorded the run progress row while other batch pages may succeed.",
          "A single page failure is recorded the imported source row while other batch pages may succeed.",
          "A single page failure is recorded the page outcomes row while other batch pages may succeed.",
          "A single page failure is recorded the queue job status row while other batch pages may succeed."
        ],
        "answer": 2,
        "explanation": "Per-page outcomes capture imported or failed observations for the current run."
      },
      {
        "prompt": "In fetch a confluence page batch, import_runs has completed the action 'Read space_index and cursor'. Which actor or table acts next?",
        "options": [
          "import_runs begins the flow with the operation \"Read space_index and cursor\" before connections starts.",
          "connections carries out \"Read/refresh active token\" after import_runs completes \"Read space_index and cursor\".",
          "Confluence pages API carries out \"Fetch up to 100 pages\" after connections completes \"Read/refresh active token\".",
          "imported_pages carries out \"Upsert encrypted source\" after Confluence pages API completes \"Fetch up to 100 pages\"."
        ],
        "answer": 1,
        "explanation": "The next documented stage is connections: Read/refresh active token. This follows import_runs in the execution path."
      },
      {
        "prompt": "In fetch a confluence page batch, connections has completed the action 'Read/refresh active token'. Which actor or table acts next?",
        "options": [
          "connections carries out \"Read/refresh active token\" after import_runs completes \"Read space_index and cursor\".",
          "imported_pages carries out \"Upsert encrypted source\" after Confluence pages API completes \"Fetch up to 100 pages\".",
          "Document index carries out \"Version and chunks\" after imported_pages completes \"Upsert encrypted source\".",
          "Confluence pages API carries out \"Fetch up to 100 pages\" after connections completes \"Read/refresh active token\"."
        ],
        "answer": 3,
        "explanation": "The next documented stage is Confluence pages API: Fetch up to 100 pages. This follows connections in the execution path."
      },
      {
        "prompt": "In fetch a confluence page batch, Confluence pages API has completed the action 'Fetch up to 100 pages'. Which actor or table acts next?",
        "options": [
          "imported_pages carries out \"Upsert encrypted source\" after Confluence pages API completes \"Fetch up to 100 pages\".",
          "Confluence pages API carries out \"Fetch up to 100 pages\" after connections completes \"Read/refresh active token\".",
          "Document index carries out \"Version and chunks\" after imported_pages completes \"Upsert encrypted source\".",
          "import_page_outcomes carries out \"Record page result\" after Document index completes \"Version and chunks\"."
        ],
        "answer": 0,
        "explanation": "The next documented stage is imported_pages: Upsert encrypted source. This follows Confluence pages API in the execution path."
      },
      {
        "prompt": "In fetch a confluence page batch, imported_pages has completed the action 'Upsert encrypted source'. Which actor or table acts next?",
        "options": [
          "imported_pages carries out \"Upsert encrypted source\" after Confluence pages API completes \"Fetch up to 100 pages\".",
          "import_page_outcomes carries out \"Record page result\" after Document index completes \"Version and chunks\".",
          "Document index carries out \"Version and chunks\" after imported_pages completes \"Upsert encrypted source\".",
          "import_runs + jobs carries out \"Save cursor and release claim\" after import_page_outcomes completes \"Record page result\"."
        ],
        "answer": 2,
        "explanation": "The next documented stage is Document index: Version and chunks. This follows imported_pages in the execution path."
      },
      {
        "prompt": "In fetch a confluence page batch, Document index has completed the action 'Version and chunks'. Which actor or table acts next?",
        "options": [
          "Document index carries out \"Version and chunks\" after imported_pages completes \"Upsert encrypted source\".",
          "import_page_outcomes carries out \"Record page result\" after Document index completes \"Version and chunks\".",
          "import_runs + jobs carries out \"Save cursor and release claim\" after import_page_outcomes completes \"Record page result\".",
          "import_runs begins the flow with the operation \"Read space_index and cursor\" before connections starts."
        ],
        "answer": 1,
        "explanation": "The next documented stage is import_page_outcomes: Record page result. This follows Document index in the execution path."
      }
    ],
    "medium": [
      {
        "prompt": "Why is the cursor saved after processing the batch?",
        "options": [
          "The worker saves the next cursor to avoid reading the active grant with processed page rows.",
          "The worker saves the next cursor to change the browser session with processed page rows.",
          "The worker saves the next cursor to decide the account role with processed page rows.",
          "The worker saves the next cursor to align checkpoint with committed pages with processed page rows."
        ],
        "answer": 3,
        "explanation": "Page writes and the next cursor commit together, so retry does not skip uncommitted pages."
      },
      {
        "prompt": "What happens if the access token expired before HTTP?",
        "options": [
          "When access is expired, the cursor advances without a fetch before the worker issues its page-list HTTP call.",
          "When access is expired, the worker refreshes the grant before the worker issues its page-list HTTP call.",
          "When access is expired, the run is automatically completed before the worker issues its page-list HTTP call.",
          "When access is expired, the page title becomes unavailable before the worker issues its page-list HTTP call."
        ],
        "answer": 1,
        "explanation": "A current Atlassian credential is needed before requesting the next source batch."
      },
      {
        "prompt": "Why lock the connection and run after HTTP returns?",
        "options": [
          "After HTTP returns, the worker locks the run and connection to recheck grant and claim before commit.",
          "After HTTP returns, the worker locks the run and connection to renew the owner's browser cookie.",
          "After HTTP returns, the worker locks the run and connection to reorder stored chunks by title.",
          "After HTTP returns, the worker locks the run and connection to edit a workspace note."
        ],
        "answer": 0,
        "explanation": "An external response can arrive after cancellation, revocation, or another claim."
      },
      {
        "prompt": "What happens when a response has another next cursor?",
        "options": [
          "With another next cursor, the run starts the first space again in import_runs after batch commit.",
          "With another next cursor, the source page is marked removed in import_runs after batch commit.",
          "With another next cursor, the same space resumes from that cursor in import_runs after batch commit.",
          "With another next cursor, the job becomes an OAuth callback in import_runs after batch commit."
        ],
        "answer": 2,
        "explanation": "The next checkpoint retains the space index and stores the opaque cursor."
      },
      {
        "prompt": "What happens when a space has no next cursor?",
        "options": [
          "At the end of a space, the worker deletes its connection before the worker visits another selected space.",
          "At the end of a space, the cursor becomes a page ID before the worker visits another selected space.",
          "At the end of a space, the job becomes a probe before the worker visits another selected space.",
          "At the end of a space, the worker advances space_index before the worker visits another selected space."
        ],
        "answer": 3,
        "explanation": "End of pagination moves the run to the next selected space or completion."
      },
      {
        "prompt": "At the import_runs.space_index checkpoint in fetch a confluence page batch, which database operation matches the documented field map?",
        "options": [
          "The worker reads import_runs.space_index as a guard while leaving its persisted value unchanged.",
          "The worker inserts import_runs.space_index as part of a newly committed database row.",
          "The worker reads import_runs.space_index and may update it after a later validation or checkpoint.",
          "The worker updates import_runs.space_index on an existing row after the required checks."
        ],
        "answer": 2,
        "explanation": "The field map describes import_runs.space_index as 'read then checkpoint'. In this flow that is a conditional operation."
      },
      {
        "prompt": "At the import_runs.cursor checkpoint in fetch a confluence page batch, which database operation matches the documented field map?",
        "options": [
          "The worker reads import_runs.cursor and may update it after a later validation or checkpoint.",
          "The worker reads import_runs.cursor as a guard while leaving its persisted value unchanged.",
          "The worker inserts import_runs.cursor as part of a newly committed database row.",
          "The worker updates import_runs.cursor on an existing row after the required checks."
        ],
        "answer": 0,
        "explanation": "The field map describes import_runs.cursor as 'read then checkpoint'. In this flow that is a conditional operation."
      },
      {
        "prompt": "At the connections.cloud_id checkpoint in fetch a confluence page batch, which database operation matches the documented field map?",
        "options": [
          "The worker reads connections.cloud_id as a guard while leaving its persisted value unchanged.",
          "The worker reads connections.cloud_id and may update it after a later validation or checkpoint.",
          "The worker inserts connections.cloud_id as part of a newly committed database row.",
          "The worker updates connections.cloud_id on an existing row after the required checks."
        ],
        "answer": 1,
        "explanation": "The field map describes connections.cloud_id as 'read and maybe refresh'. In this flow that is a conditional operation."
      },
      {
        "prompt": "At the connections.access_cipher checkpoint in fetch a confluence page batch, which database operation matches the documented field map?",
        "options": [
          "The worker reads connections.access_cipher as a guard while leaving its persisted value unchanged.",
          "The worker inserts connections.access_cipher as part of a newly committed database row.",
          "The worker updates connections.access_cipher on an existing row after the required checks.",
          "The worker reads connections.access_cipher and may update it after a later validation or checkpoint."
        ],
        "answer": 3,
        "explanation": "The field map describes connections.access_cipher as 'read and maybe refresh'. In this flow that is a conditional operation."
      },
      {
        "prompt": "At the connections.grant_status checkpoint in fetch a confluence page batch, which database operation matches the documented field map?",
        "options": [
          "The worker reads connections.grant_status as a guard while leaving its persisted value unchanged.",
          "The worker inserts connections.grant_status as part of a newly committed database row.",
          "The worker reads connections.grant_status and may update it after a later validation or checkpoint.",
          "The worker updates connections.grant_status on an existing row after the required checks."
        ],
        "answer": 2,
        "explanation": "The field map describes connections.grant_status as 'read and maybe refresh'. In this flow that is a conditional operation."
      }
    ],
    "hard": [
      {
        "prompt": "Confluence returns 429. What happens to the checkpoint?",
        "options": [
          "A Confluence 429 means it stays at the prior cursor in import_runs until the delayed retry.",
          "A Confluence 429 means it advances to the next cursor in import_runs until the delayed retry.",
          "A Confluence 429 means it becomes the page ID in import_runs until the delayed retry.",
          "A Confluence 429 means it resets to the first space in import_runs until the delayed retry."
        ],
        "answer": 0,
        "explanation": "Rate limiting delays the job without claiming the current batch was committed."
      },
      {
        "prompt": "Confluence returns 401 during page fetch. What is the effect?",
        "options": [
          "A Confluence 401 means a normal next-page checkpoint instead of a normal page-batch commit.",
          "A Confluence 401 means an immediate new workspace instead of a normal page-batch commit.",
          "A Confluence 401 means grant quarantine and run failure instead of a normal page-batch commit.",
          "A Confluence 401 means a successful page outcome instead of a normal page-batch commit."
        ],
        "answer": 2,
        "explanation": "Unauthorized source access invalidates the grant instead of committing fetched pages."
      },
      {
        "prompt": "A worker's attempt is replaced during HTTP. What happens to its response?",
        "options": [
          "If another attempt owns the job, it overwrites the new attempt from the stale HTTP response.",
          "If another attempt owns the job, it is not committed as current work from the stale HTTP response.",
          "If another attempt owns the job, it advances the run cursor from the stale HTTP response.",
          "If another attempt owns the job, it creates a second connection from the stale HTTP response."
        ],
        "answer": 1,
        "explanation": "The worker rechecks attempts and running state before committing any response."
      },
      {
        "prompt": "One page is malformed but the list is valid. What happens?",
        "options": [
          "For one malformed page in a valid list, the whole grant is quarantined without failing every page.",
          "For one malformed page in a valid list, the cursor is always ignored without failing every page.",
          "For one malformed page in a valid list, every page is deleted without failing every page.",
          "For one malformed page in a valid list, that page gets a failed outcome without failing every page."
        ],
        "answer": 3,
        "explanation": "The per-page handler records failure while other pages in the batch may continue."
      },
      {
        "prompt": "Why are page rows and cursor in one transaction?",
        "options": [
          "Pages and cursor commit together a crash cannot advance past missing writes across a crash and retry.",
          "Pages and cursor commit together a browser can edit the cursor across a crash and retry.",
          "Pages and cursor commit together the page title controls job lease across a crash and retry.",
          "Pages and cursor commit together the OAuth state can be replayed across a crash and retry."
        ],
        "answer": 0,
        "explanation": "Atomic commitment makes replay possible without silently skipping source pages."
      },
      {
        "prompt": "Confluence returns 429 for the current cursor. What checkpoint should retry use?",
        "options": [
          "The worker advances import_runs.cursor because the application server returned an HTTP response.",
          "The application deletes connections and active chunks for every rate limit.",
          "The browser chooses a new space_index before the worker resumes.",
          "The worker retains import_runs.cursor and delays jobs availability without committing page progress."
        ],
        "answer": 3,
        "explanation": "A rate limit delays retry without claiming the batch was processed."
      },
      {
        "prompt": "Confluence returns 401 while a batch is being fetched. What happens to search evidence?",
        "options": [
          "The worker keeps connections active and advances import_runs.cursor normally after the rejected page request.",
          "The grant is quarantined and indexed versions and chunks are deactivated.",
          "The application publishes new document_chunks from the Confluence response rejected for authorization.",
          "The database treats 401 as a valid empty page-list result."
        ],
        "answer": 1,
        "explanation": "Authorization failure invalidates the source grant and hides indexed evidence."
      },
      {
        "prompt": "A newer worker claims the job during a slow HTTP call. What happens to the old response?",
        "options": [
          "The old worker commits because its request started before the newer claim.",
          "Both workers commit distinct cursors and the later timestamp wins.",
          "The old worker's attempt check fails, so it cannot commit pages or cursor.",
          "The browser session decides which worker owns the imported_pages batch commit."
        ],
        "answer": 2,
        "explanation": "Post-HTTP guards fence stale attempts before page-batch persistence."
      },
      {
        "prompt": "One returned page is malformed, but the list and other pages are valid. What persists?",
        "options": [
          "The worker records a failed import_page_outcomes row for that page while processing others.",
          "The worker invalidates connections because one page lacks a usable body.",
          "The application discards every valid page and advances no outcomes.",
          "The database marks all document_versions active despite the malformed page."
        ],
        "answer": 0,
        "explanation": "Per-page outcome handling isolates one bad page within a valid batch."
      },
      {
        "prompt": "The worker crashes after receiving a next cursor but before committing pages. Where does replay start?",
        "options": [
          "The next worker uses the new cursor from the uncommitted HTTP response.",
          "The browser submits the page ID as a replacement cursor.",
          "The database marks the run completed because Confluence returned a next link.",
          "The next worker uses the previous import_runs.cursor because page writes and checkpoint never committed."
        ],
        "answer": 3,
        "explanation": "Checkpoint and page writes commit together, so uncommitted progress is replayed."
      }
    ]
  },
  "resume-from-a-saved-cursor": {
    "basic": [
      {
        "prompt": "After a crash, the worker needs the last committed cursor. Which row holds it?",
        "options": [
          "After a crash, the worker reads the last committed cursor the jobs row.",
          "After a crash, the worker reads the last committed cursor the import_runs row.",
          "After a crash, the worker reads the last committed cursor the connections row.",
          "After a crash, the worker reads the last committed cursor the outcomes row."
        ],
        "answer": 1,
        "explanation": "The run checkpoint records the last committed next cursor."
      },
      {
        "prompt": "Does resuming create another import run?",
        "options": [
          "Resuming a batch yes, one per page batch because the same import_runs and jobs IDs continue.",
          "Resuming a batch yes, one per worker attempt because the same import_runs and jobs IDs continue.",
          "Resuming a batch only after a retry limit is reached because the same import_runs and jobs IDs continue.",
          "Resuming a batch no, it continues the same run because the same import_runs and jobs IDs continue."
        ],
        "answer": 3,
        "explanation": "The same run and job IDs persist across page batches and worker claims."
      },
      {
        "prompt": "What happens to jobs.attempts on a new claim?",
        "options": [
          "A fresh claim changes jobs.attempts it resets to zero to fence the previous worker.",
          "A fresh claim changes jobs.attempts it keeps the prior count to fence the previous worker.",
          "A fresh claim changes jobs.attempts it increases by one to fence the previous worker.",
          "A fresh claim changes jobs.attempts it copies the run retry count to fence the previous worker."
        ],
        "answer": 2,
        "explanation": "A new claim generation takes a fresh lease and attempt number."
      },
      {
        "prompt": "How is the saved cursor sent to Confluence?",
        "options": [
          "The saved cursor is sent as the next pages query parameter when requesting the next Confluence page list.",
          "The saved cursor is sent as a new run identifier when requesting the next Confluence page list.",
          "The saved cursor is sent as a page ID in the path when requesting the next Confluence page list.",
          "The saved cursor is sent as the job's key prefix when requesting the next Confluence page list."
        ],
        "answer": 0,
        "explanation": "The cursor is an opaque pagination token passed back to the pages endpoint."
      },
      {
        "prompt": "When is a new cursor made durable?",
        "options": [
          "A new import_runs.cursor is durable as soon as HTTP begins after page writes commit.",
          "A new import_runs.cursor is durable after batch writes validate and commit after page writes commit.",
          "A new import_runs.cursor is durable after the response is parsed but uncommitted after page writes commit.",
          "A new import_runs.cursor is durable before the page outcomes are written after page writes commit."
        ],
        "answer": 1,
        "explanation": "The cursor advances only with the processed page batch transaction."
      },
      {
        "prompt": "In resume from a saved cursor, jobs has completed the action 'Claim next attempt'. Which actor or table acts next?",
        "options": [
          "import_runs carries out \"Read cursor-2 and space 123\" after jobs completes \"Claim next attempt\".",
          "jobs begins the flow with the operation \"Claim next attempt\" before import_runs starts.",
          "Confluence API carries out \"Fetch next batch\" after import_runs completes \"Read cursor-2 and space 123\".",
          "imported_pages carries out \"Upsert returned pages\" after Confluence API completes \"Fetch next batch\"."
        ],
        "answer": 0,
        "explanation": "The next documented stage is import_runs: Read cursor-2 and space 123. This follows jobs in the execution path."
      },
      {
        "prompt": "In resume from a saved cursor, import_runs has completed the action 'Read cursor-2 and space 123'. Which actor or table acts next?",
        "options": [
          "import_runs carries out \"Read cursor-2 and space 123\" after jobs completes \"Claim next attempt\".",
          "imported_pages carries out \"Upsert returned pages\" after Confluence API completes \"Fetch next batch\".",
          "Confluence API carries out \"Fetch next batch\" after import_runs completes \"Read cursor-2 and space 123\".",
          "import_page_outcomes carries out \"Record observations\" after imported_pages completes \"Upsert returned pages\"."
        ],
        "answer": 2,
        "explanation": "The next documented stage is Confluence API: Fetch next batch. This follows import_runs in the execution path."
      },
      {
        "prompt": "In resume from a saved cursor, Confluence API has completed the action 'Fetch next batch'. Which actor or table acts next?",
        "options": [
          "Confluence API carries out \"Fetch next batch\" after import_runs completes \"Read cursor-2 and space 123\".",
          "import_page_outcomes carries out \"Record observations\" after imported_pages completes \"Upsert returned pages\".",
          "import_runs carries out \"Commit cursor-3 or next space\" after import_page_outcomes completes \"Record observations\".",
          "imported_pages carries out \"Upsert returned pages\" after Confluence API completes \"Fetch next batch\"."
        ],
        "answer": 3,
        "explanation": "The next documented stage is imported_pages: Upsert returned pages. This follows Confluence API in the execution path."
      },
      {
        "prompt": "In resume from a saved cursor, imported_pages has completed the action 'Upsert returned pages'. Which actor or table acts next?",
        "options": [
          "imported_pages carries out \"Upsert returned pages\" after Confluence API completes \"Fetch next batch\".",
          "import_page_outcomes carries out \"Record observations\" after imported_pages completes \"Upsert returned pages\".",
          "import_runs carries out \"Commit cursor-3 or next space\" after import_page_outcomes completes \"Record observations\".",
          "jobs begins the flow with the operation \"Claim next attempt\" before import_runs starts."
        ],
        "answer": 1,
        "explanation": "The next documented stage is import_page_outcomes: Record observations. This follows imported_pages in the execution path."
      },
      {
        "prompt": "In resume from a saved cursor, import_page_outcomes has completed the action 'Record observations'. Which actor or table acts next?",
        "options": [
          "import_runs carries out \"Commit cursor-3 or next space\" after import_page_outcomes completes \"Record observations\".",
          "import_page_outcomes carries out \"Record observations\" after imported_pages completes \"Upsert returned pages\".",
          "jobs begins the flow with the operation \"Claim next attempt\" before import_runs starts.",
          "import_runs carries out \"Read cursor-2 and space 123\" after jobs completes \"Claim next attempt\"."
        ],
        "answer": 0,
        "explanation": "The next documented stage is import_runs: Commit cursor-3 or next space. This follows import_page_outcomes in the execution path."
      }
    ],
    "medium": [
      {
        "prompt": "What stays constant when the next response has a cursor?",
        "options": [
          "When the response has another cursor, the job's attempt count for the current selected space.",
          "When the response has another cursor, the connection token expiry for the current selected space.",
          "When the response has another cursor, the selected space_index for the current selected space.",
          "When the response has another cursor, the page outcome count for the current selected space."
        ],
        "answer": 2,
        "explanation": "Another cursor means more pages in the same selected space."
      },
      {
        "prompt": "What changes when the current space ends?",
        "options": [
          "When a space ends, cursor clears and space_index advances as the worker moves through space_ids.",
          "When a space ends, the run ID becomes a page ID as the worker moves through space_ids.",
          "When a space ends, the connection is deleted as the worker moves through space_ids.",
          "When a space ends, the old job gains another ID as the worker moves through space_ids."
        ],
        "answer": 0,
        "explanation": "The worker moves to the next selected space when pagination ends."
      },
      {
        "prompt": "Why treat a cursor as opaque?",
        "options": [
          "The worker treats cursor as opaque because it encodes the page version number.",
          "The worker treats cursor as opaque because it is a local integer offset.",
          "The worker treats cursor as opaque because it is the worker attempt number.",
          "The worker treats cursor as opaque because it is a source-provided pagination token."
        ],
        "answer": 3,
        "explanation": "The application validates its shape but does not derive page numbers from it."
      },
      {
        "prompt": "What if a worker crashes before the batch transaction?",
        "options": [
          "If a worker crashes before batch commit, the next cursor is saved anyway for the next claim.",
          "If a worker crashes before batch commit, the previous cursor remains durable for the next claim.",
          "If a worker crashes before batch commit, the run becomes completed for the next claim.",
          "If a worker crashes before batch commit, all pages are marked missing for the next claim."
        ],
        "answer": 1,
        "explanation": "A retry starts from the last committed checkpoint, which may replay the batch."
      },
      {
        "prompt": "Why is replay manageable for a fetched page?",
        "options": [
          "A repeated fetched page is manageable because a new connection is always created during import replay.",
          "A repeated fetched page is manageable because the browser hides duplicate pages during import replay.",
          "A repeated fetched page is manageable because version-aware upsert targets its identity during import replay.",
          "A repeated fetched page is manageable because the cursor makes all writes read-only during import replay."
        ],
        "answer": 2,
        "explanation": "Repeated pages update the same identity and reject older source versions."
      },
      {
        "prompt": "At the jobs.attempts checkpoint in resume from a saved cursor, which database operation matches the documented field map?",
        "options": [
          "The worker reads jobs.attempts as a guard while leaving its persisted value unchanged.",
          "The worker updates jobs.attempts on an existing row after the required checks.",
          "The worker inserts jobs.attempts as part of a newly committed database row.",
          "The worker deletes the jobs row carrying attempts after the operation succeeds."
        ],
        "answer": 1,
        "explanation": "The field map describes jobs.attempts as 'new claim'. In this flow that is a update operation."
      },
      {
        "prompt": "At the jobs.lease_until checkpoint in resume from a saved cursor, which database operation matches the documented field map?",
        "options": [
          "The worker reads jobs.lease_until as a guard while leaving its persisted value unchanged.",
          "The worker inserts jobs.lease_until as part of a newly committed database row.",
          "The worker deletes the jobs row carrying lease_until after the operation succeeds.",
          "The worker updates jobs.lease_until on an existing row after the required checks."
        ],
        "answer": 3,
        "explanation": "The field map describes jobs.lease_until as 'new claim'. In this flow that is a update operation."
      },
      {
        "prompt": "At the jobs.status checkpoint in resume from a saved cursor, which database operation matches the documented field map?",
        "options": [
          "The worker updates jobs.status on an existing row after the required checks.",
          "The worker reads jobs.status as a guard while leaving its persisted value unchanged.",
          "The worker inserts jobs.status as part of a newly committed database row.",
          "The worker deletes the jobs row carrying status after the operation succeeds."
        ],
        "answer": 0,
        "explanation": "The field map describes jobs.status as 'new claim'. In this flow that is a update operation."
      },
      {
        "prompt": "At the import_runs.space_ids checkpoint in resume from a saved cursor, which database operation matches the documented field map?",
        "options": [
          "The worker inserts import_runs.space_ids as part of a newly committed database row.",
          "The worker updates import_runs.space_ids on an existing row after the required checks.",
          "The worker reads import_runs.space_ids as a guard while leaving its persisted value unchanged.",
          "The worker deletes the import_runs row carrying space_ids after the operation succeeds."
        ],
        "answer": 2,
        "explanation": "The field map describes import_runs.space_ids as 'read checkpoint'. In this flow that is a read operation."
      },
      {
        "prompt": "At the import_runs.space_index checkpoint in resume from a saved cursor, which database operation matches the documented field map?",
        "options": [
          "The worker inserts import_runs.space_index as part of a newly committed database row.",
          "The worker reads import_runs.space_index as a guard while leaving its persisted value unchanged.",
          "The worker updates import_runs.space_index on an existing row after the required checks.",
          "The worker deletes the import_runs row carrying space_index after the operation succeeds."
        ],
        "answer": 1,
        "explanation": "The field map describes import_runs.space_index as 'read checkpoint'. In this flow that is a read operation."
      }
    ],
    "hard": [
      {
        "prompt": "A stale worker returns after a newer attempt claims. What prevents commit?",
        "options": [
          "A stale worker cannot commit because the browser rejects its cookie after another jobs attempt claims.",
          "A stale worker cannot commit because the page title differs after another jobs attempt claims.",
          "A stale worker cannot commit because the schedule becomes due after another jobs attempt claims.",
          "A stale worker cannot commit because the guarded attempt check fails after another jobs attempt claims."
        ],
        "answer": 3,
        "explanation": "Only the current jobs.attempts generation can checkpoint the run."
      },
      {
        "prompt": "Why must a repeated next cursor be treated as an error?",
        "options": [
          "A repeated next cursor is an error because it proves the page was deleted for the worker.",
          "A repeated next cursor is an error because it could cause an endless page loop for the worker.",
          "A repeated next cursor is an error because it means the token is refreshed for the worker.",
          "A repeated next cursor is an error because it marks the import completed for the worker."
        ],
        "answer": 1,
        "explanation": "The worker detects nonprogress and keeps the prior checkpoint for retry handling."
      },
      {
        "prompt": "If a replay sees an already stored page outcome, what happens?",
        "options": [
          "On replay, an existing page outcome the run/page outcome is upserted for the same run and page.",
          "On replay, an existing page outcome a second run is created for the same run and page.",
          "On replay, an existing page outcome the browser must approve it for the same run and page.",
          "On replay, an existing page outcome the page is always tombstoned for the same run and page."
        ],
        "answer": 0,
        "explanation": "Outcomes use a run and page key, so repeated observation can update the same row."
      },
      {
        "prompt": "What does a saved cursor prove before the next fetch?",
        "options": [
          "The saved cursor proves that all later pages are stored before the next Confluence HTTP request.",
          "The saved cursor proves that every page is accessible before the next Confluence HTTP request.",
          "The saved cursor proves only where to request next before the next Confluence HTTP request.",
          "The saved cursor proves that the worker has a live lease before the next Confluence HTTP request."
        ],
        "answer": 2,
        "explanation": "The cursor records progress through the prior committed batch, not future page content."
      },
      {
        "prompt": "Why is this a recovery flow rather than a new import?",
        "options": [
          "This is recovery rather than a new import because it asks the owner for spaces again across attempts.",
          "This is recovery rather than a new import because it creates a second grant across attempts.",
          "This is recovery rather than a new import because it clears all prior outcomes across attempts.",
          "This is recovery rather than a new import because it reuses run, spaces, and checkpoint across attempts."
        ],
        "answer": 3,
        "explanation": "The same import_run and paired job continue across claims and batches."
      },
      {
        "prompt": "A worker crashes before committing a batch with cursor-3. What does the next claim read?",
        "options": [
          "The next worker reads cursor-3 from the crashed process memory.",
          "The browser sends a new selected space list to recreate the run.",
          "The next worker reads the last committed import_runs.cursor, such as cursor-2.",
          "The database marks all Confluence pages after cursor-2 as imported automatically."
        ],
        "answer": 2,
        "explanation": "The durable checkpoint stays at the prior committed batch."
      },
      {
        "prompt": "Worker B claims attempt two while A returns with attempt one. Can A advance the cursor?",
        "options": [
          "A cannot update import_runs.cursor because its jobs.attempts guard no longer matches.",
          "A can update the cursor if its HTTP response contains newer page versions.",
          "Both workers update separate import_runs rows for the same job ID.",
          "The browser chooses worker A's cursor because its HTTP request started first."
        ],
        "answer": 0,
        "explanation": "The claim-generation fence blocks stale checkpoint writes."
      },
      {
        "prompt": "A replay sees the same source page and run outcome again. What prevents duplicates?",
        "options": [
          "The worker creates a second import_runs row for every replayed page.",
          "Version-aware imported_pages upsert and run/page outcome upsert target existing identities.",
          "The browser deletes the earlier page before the worker can retry.",
          "The database ignores all page versions after the first Confluence response."
        ],
        "answer": 1,
        "explanation": "Page identity and outcome keys make replay update existing rows."
      },
      {
        "prompt": "Confluence returns the same next cursor as the request cursor. What should happen?",
        "options": [
          "The worker commits the same cursor repeatedly until Confluence changes it.",
          "The application deletes connections because a cursor repeat proves revocation.",
          "The database marks import_runs completed without checking the remaining selected Confluence spaces.",
          "The worker treats nonprogress as an error and retains the prior checkpoint."
        ],
        "answer": 3,
        "explanation": "A repeated cursor could loop forever, so it is rejected."
      },
      {
        "prompt": "The saved cursor points into space 123 after one committed batch. What does it prove?",
        "options": [
          "It proves every remaining page in space 123 passed source authorization.",
          "It proves the worker still owns a live jobs lease after a crash.",
          "It identifies where to request next, without proving future pages are already stored.",
          "It proves document_chunks for all later Confluence pages already have active embeddings."
        ],
        "answer": 2,
        "explanation": "A cursor is a durable request checkpoint, not evidence of future content."
      }
    ]
  }
};
  window.schemaFlowQuizzes = Object.assign(window.schemaFlowQuizzes || {}, quiz);
})();
