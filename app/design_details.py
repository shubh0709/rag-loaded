"""Plain-language explanations for every box in the development design guide."""


def detail(what: str, does: str, does_not: str, flow: str) -> dict[str, str]:
    return {"what": what, "does": does, "does_not": does_not, "flow": flow}


DETAILS = {
    "Browser session": detail(
        """A browser session is the application's way of remembering who is using this browser
        after sign-in. The browser holds a small cookie, which is an identifier sent back with
        later requests. The cookie is not a copy of your Confluence pages or your Atlassian
        password. In local development, opening the site can create a private guest workspace
        and session automatically.""",
        """When you open Chat, Connections, or another protected page, the browser includes the
        session cookie in its HTTP request. The server looks up that identifier, checks that it
        has not expired, and finds the associated user and selected workspace. This allows the
        same browser to move between pages without entering credentials for every request. The
        server can renew the browser cookie when it provisions a development session.""",
        """A session does not itself grant access to Confluence. A signed-in app user still needs a
        separate Atlassian connection for the relevant site. It also does not mean every user in
        the workspace can read the same pages. The server checks the individual viewer's
        Confluence grant and page visibility later, when a question is answered or old citations
        are shown.""",
        """Think of the session as the first checkpoint in a trip through the app. Your click
        starts a request, the cookie travels with it, and the identity code turns it into a user
        and workspace. The requested feature then continues with that identity. If the cookie is
        missing or expired outside development, the server asks you to sign in instead of
        guessing who you are.""",
    ),
    "FastAPI identity dependency": detail(
        """This is a reusable piece of server code that identifies the person making an API
        request. FastAPI is the Python web framework used by this application; a dependency is a
        function FastAPI runs before the route handler. Here that function reads the session
        cookie and returns a compact identity containing the user ID, workspace ID, role, email,
        and workspace name.""",
        """It checks the session against Postgres and confirms that the user still belongs to the
        selected workspace. Routes for chat, connections, imports, and data inspection ask for
        this identity instead of each implementing their own sign-in check. The role matters for
        owner-only actions such as starting an import. The workspace ID matters because records
        must be read from the correct workspace.""",
        """It does not contact Atlassian, read page bodies, or decide whether a particular
        Confluence page is visible. It only establishes who is asking inside this application. A
        valid app session cannot replace the viewer's Atlassian grant. This dependency also does
        not generate answers or choose search results; those jobs happen in later parts of the
        request path.""",
        """For example, when Chat sends POST /api/chat, FastAPI first runs this identity check. If
        it succeeds, the chat route receives the identity along with the question and passes
        both to the chat service. If it fails, the route does not run and the browser receives
        an authentication error. This ordering keeps unauthenticated questions away from the
        database search and model path.""",
    ),
    "Postgres tenant context": detail(
        """A tenant is one workspace whose data must stay separate from other workspaces. Postgres
        is the database used by this app. The tenant context is a workspace setting attached to
        a database transaction before workspace-owned rows are queried. It supports database
        row-level security, an extra boundary that helps prevent one workspace's records from
        appearing in another workspace.""",
        """Server code calls this step after resolving the viewer's identity and before reading or
        writing tenant-scoped records. Queries also include workspace IDs in their conditions.
        Together, these checks mean a conversation, connection, import, or document chunk is
        handled under the selected workspace. The context applies to the current database
        operation, so another request can safely use a different workspace.""",
        """This context does not tell the app which Confluence pages a viewer can currently open.
        That still requires a live check with Atlassian for candidate and cited pages. It is
        also not a place where page content is stored; it is a database access rule. It cannot
        rescue a request if the app has no valid browser session or workspace membership.""",
        """Imagine two teams using the same installation. When someone from Team A asks a question,
        their session resolves Team A and the database transaction is marked with Team A's
        workspace ID. Search and history queries then see Team A's rows. The transaction ends
        after the operation. A later request from Team B gets its own context, even though both
        use the same Postgres server.""",
    ),
    "Postgres": detail(
        """Postgres is the application's main database: a persistent store of structured records on
        the server. It holds accounts, workspace memberships, browser sessions, Atlassian
        connection metadata, import jobs, indexed document text, search vectors, and saved chat
        turns. The boxes labeled Postgres in this guide represent reads or writes to those
        tables, rather than a separate service for each feature.""",
        """When the API needs to know who a user is, which import is running, or which chunks might
        answer a question, it sends a database query. Postgres finds matching rows and returns
        them. The app uses full-text search and the pgvector extension for two kinds of document
        matching. Transactions help keep multi-step updates, such as indexing a page version,
        consistent.""",
        """Postgres does not browse Confluence by itself and does not decide whether a live viewer
        still has permission to open a page. It is a stored snapshot of data the app imported
        earlier. It also does not write the final answer; the chat service assembles evidence,
        calls the configured model, and saves the result. Stored pages may lag behind Confluence
        until another import or sync runs.""",
        """A typical trip is: an import worker reads a Confluence page and writes its text and
        search records to Postgres. Later, chat queries those records for possible evidence.
        Before using any returned page, the app checks current access with Atlassian. Finally,
        it writes the conversation turn to Postgres so the same viewer can reopen it. The
        database is the shared memory across those steps.""",
    ),
    "FastAPI route": detail(
        """A route is the server function assigned to a web address and HTTP method, such as GET
        /chat or POST /api/chat. FastAPI receives the network request and directs it to the
        matching route. Routes are thin entry points: they check the request shape, obtain the
        viewer identity, call feature code, and turn the result into HTML or JSON.""",
        """For a page request, a route renders a Jinja template so the browser can display a page.
        For an API request, it returns data for JavaScript to display. A route can return an
        error when a feature is unavailable, an ID is invalid, or an action is forbidden. The
        Design route itself exists only in development and returns this guide after resolving
        the browser identity.""",
        """The route does not usually contain the full workflow. It does not fetch all Confluence
        pages, rank search results, or write model prompts in one giant function. Those
        responsibilities live in connection, import, retrieval, and chat modules. A route also
        cannot make an unauthenticated request safe merely by accepting it; protected routes
        rely on the identity dependency before they run.""",
        """When the browser asks for a page, the route receives a Request object, gets the current
        identity, and passes values to a template. FastAPI sends the rendered HTML back with an
        HTTP status. When JavaScript posts a chat question, a different route validates its JSON
        body and calls chat.answer. The browser sees only the response, while the route
        coordinates the server-side work.""",
    ),
    "Browser": detail(
        """The browser is the program displaying the app on your screen, such as Chrome. It runs
        the HTML, CSS, and small JavaScript files served by FastAPI. In this diagram it is the
        place where the user sees pages, types questions, clicks buttons, and receives
        responses. It is separate from the Python server and from Atlassian's systems.""",
        """The browser sends requests when you navigate or interact. For example, the Chat page
        JavaScript sends a JSON request with your question and optional conversation ID, then
        turns the returned answer and citations into visible text and links. The Connections
        page starts the Atlassian authorization redirect and shows import progress. The browser
        also sends its session cookie automatically with same-site requests.""",
        """The browser does not hold the app's encrypted Atlassian tokens, run database searches,
        or call the model directly. It should not decide whether an answer is authorized; the
        server checks this before returning it. Displaying source links is not proof of
        permission either, because Atlassian still controls what opens when a link is followed.
        JavaScript only presents server-provided results.""",
        """Picture a question being submitted. The browser reads the text field, sends it to
        /api/chat, and shows a waiting message. The server performs identity, grant, search,
        model, and citation steps. When JSON returns, the browser adds a conversation turn to
        the page and creates links for allowed citations. A failure status is rendered as a
        message instead of a factual answer.""",
    ),
    "Connections page": detail(
        """The Connections page is the screen where a person links an Atlassian Cloud account to
        this app. It shows a Connect Confluence button, a Connect Jira button, and the sites
        already connected by the current viewer. Workspace owners also see controls for choosing
        Confluence spaces and starting an import. It is a browser interface, not the connection
        itself.""",
        """Clicking Connect Confluence starts the authorization trip through Atlassian. After
        consent, the page can display a site selector because one Atlassian account may reach
        several Cloud sites. Once a site is chosen, it shows its product, name, and grant
        status. For owners, it loads available spaces, sends the chosen spaces to the import
        API, and displays queued or completed import runs.""",
        """This page does not receive raw access or refresh tokens to store in browser storage. The
        server exchanges and encrypts them. It also does not automatically import every page as
        soon as a site is connected: an owner must select spaces and start an import. Seeing a
        connection listed does not prove that a particular page is searchable or that another
        viewer has access.""",
        """The sequence starts with your click, continues through Atlassian consent, returns to a
        site choice, and ends with a connection record on the server. For content to reach Chat,
        an owner chooses spaces and starts an import from this same screen. The page then polls
        the import status. If Chat reports unavailable access, this is the first screen to
        inspect for the current viewer.""",
    ),
    "Atlassian OAuth": detail(
        """Atlassian OAuth is the authorization system run by Atlassian, the company behind
        Confluence and Jira. It lets a user approve this app's requested access without typing
        an Atlassian password into our app. The technical name for this path is a three-legged
        authorization code flow: browser redirect, user consent, and a code exchanged by the
        server.""",
        """The app sends the browser to Atlassian with requested scopes, a callback address, and a
        one-time state value. Atlassian asks the user to approve access and redirects back with
        a short-lived code. The connection service checks the state, exchanges the code for
        access and refresh tokens, and asks Atlassian which sites are available. The viewer then
        selects the intended site.""",
        """OAuth does not override Confluence's page permissions. Even with an approved grant, a
        viewer may be unable to read a restricted page. OAuth also does not import content, keep
        an expired browser session alive, or grant every workspace member the same access. A
        grant can be revoked or expire, and the application must treat failed permission checks
        as unavailable evidence.""",
        """For a concrete example, you click Connect Confluence and land on Atlassian's own consent
        screen. After approval, the browser returns to the app. The server completes the token
        exchange without exposing the tokens in the page. You choose a Cloud site. Later, the
        app uses the stored grant to list spaces, import pages, and check whether your account
        can still open a cited page.""",
    ),
    "Connection service": detail(
        """The connection service is server-side Python code responsible for the life of an
        Atlassian link. It is the app's coordinator for starting authorization, validating the
        callback, checking available sites, saving the selected site, refreshing tokens, listing
        connections, and disconnecting. It works behind the Connections API; users do not call
        it directly from a browser.""",
        """It creates a random state value before sending you to Atlassian, checks that value on
        return, and exchanges the authorization code. It verifies that Atlassian returned the
        needed scopes for a site, encrypts tokens before storing them, and binds the connection
        to the current viewer and workspace. When an import needs an expired access token, it
        can exchange the refresh token for a new pair.""",
        """The connection service does not parse page bodies, decide search rank, or write chat
        answers. A saved connection is a permission path, not an indexed corpus. The service
        also cannot make a restricted Confluence page visible when Atlassian says the viewer
        cannot open it. If refresh or site validation fails, the app marks the grant invalid and
        stops using affected indexed evidence.""",
        """Its request path begins with the Connections page's start link. The service builds an
        Atlassian authorization URL. A callback later supplies code and state, which it
        validates and exchanges. A final site selection writes an encrypted connection record.
        Other parts of the app then ask for that record when importing or checking access.
        Disconnect removes the viewer's connection and prevents further use.""",
    ),
    "Postgres connection": detail(
        """A Postgres connection record is one saved link between an app user and an Atlassian
        Cloud site. Despite the similar word, it is a row in the database, not a live network
        socket. It records the workspace, viewer, product, Cloud site ID and URL, grant status,
        encrypted access token, encrypted refresh token, and token expiry.""",
        """The app writes this record only after the user finishes Atlassian consent and explicitly
        selects a site. Connection code reads it to list linked sites, import code reads it to
        fetch selected Confluence spaces, and retrieval code checks for a viewer-owned active
        grant before using page evidence. Token values are decrypted only on the server when a
        request to Atlassian needs them.""",
        """The row does not contain a copy of every Confluence page, and its active status does not
        guarantee that each page can be opened. Page-level access is checked live later. It also
        does not make data available to everyone in the workspace: a connection belongs to a
        particular user. If its token has expired and has not been refreshed, the chat grant
        check may report unavailable access.""",
        """After consent, one record is saved for the selected site. The Connections page reads a
        safe summary from it, without the encrypted token fields. An owner can start an import
        using that connection ID. During a chat request, the app searches for a current
        connection owned by the viewer and for pages from a usable source. If the connection is
        removed or invalidated, the path stops.""",
    ),
    "Connections API": detail(
        """The Connections API is a set of server web addresses used by the Connections page's
        JavaScript. It includes routes to start Atlassian authorization, receive the callback,
        show pending sites, select a site, list existing connections, refresh a grant, and
        disconnect. An API route returns a redirect or JSON data rather than a fully rendered
        web page.""",
        """It checks the current app identity, validates route inputs, and calls the connection
        service to do the actual authorization work. For example, GET /api/connections returns
        safe connection summaries. The start route redirects the browser to Atlassian, while the
        select route accepts the one-time selection handle and Cloud site ID. The disconnect
        route removes only a connection owned by the current viewer.""",
        """The API does not expose access tokens in its connection list response. It also does not
        start a content import merely because a connection was created. Import has separate
        routes and an owner-role check. These endpoints do not grant page-level access; they
        record the user's Atlassian authorization, while individual page visibility is checked
        when evidence is retrieved or a saved answer is reopened.""",
        """In the browser, clicking Connect Confluence begins with a GET request to the start
        endpoint. Atlassian eventually redirects to the callback endpoint, which sends the
        browser back to the Connections page with a temporary selection handle. The page asks
        the API for available sites, submits the chosen site, and reloads the connection list.
        Each response controls the next visible step.""",
    ),
    "Import API": detail(
        """The Import API is the server doorway for starting and following a Confluence content
        import. Import means copying permitted page content into this application's searchable
        database. The API offers a list of spaces for a connection, a start action, run status
        and list endpoints, and controls to cancel or retry a run. The Connections page calls
        these routes.""",
        """Before accepting a start request, it relies on the current identity and verifies that
        the caller is a workspace owner. The import code checks that the connection belongs to
        that owner, that selected space IDs are valid and available, and that another import is
        not already active for the connection. It then creates an import run and a durable
        database job, returning status immediately.""",
        """The API itself does not download every page during the browser request. That would make
        the page wait too long and lose progress if the connection dropped. A separate worker
        handles the pages afterward. The API also does not make a page answerable for a
        different viewer automatically; chat still requires that viewer to connect and pass live
        page permission checks.""",
        """An owner chooses spaces and presses Start full import. The browser sends a POST
        containing the connection ID and space IDs. The API queues the run and returns its ID
        and initial status. The browser periodically asks for status; the worker advances counts
        in Postgres. If a run is cancelled, retried, or rate limited, subsequent status
        responses explain what happened without holding the original request open.""",
    ),
    "Postgres job queue": detail(
        """The Postgres job queue is a database table that remembers work the app needs to do after
        a web request ends. A job is a small instruction identified by an ID and kind, such as a
        Confluence import. Using a durable table means the work remains recorded if the browser
        closes or a worker process restarts.""",
        """When an owner starts an import, the import API adds a job and an import run inside
        database transactions. A worker looks for a pending job, claims it, marks it running,
        and starts processing. Claims have a lease so abandoned work can be picked up again. The
        queue can delay a job after a Confluence rate limit and tracks attempts so a late worker
        cannot overwrite newer progress.""",
        """The queue does not contain full page bodies or Atlassian tokens. Those are read through
        the connection and import paths when the worker needs them. A queue entry is not proof
        that an import has finished; it only records scheduled or in-progress work. It does not
        answer chat questions or make imported pages visible to everyone in a workspace.""",
        """The sequence is: the browser requests an import, the API writes a job, and the browser
        receives a queued status. Independently, a worker claims that job and fetches pages. It
        updates cursor and progress so it can resume. When the work is complete it marks the job
        done. The browser sees these changes by asking the import API for the current run
        status.""",
    ),
    "Import worker": detail(
        """The import worker is a separate server process that performs the slow, repeated work of
        bringing Confluence pages into the app. It uses the same Python codebase as the web
        server but runs a worker loop instead of serving browser requests. A worker claims one
        queued job, reads the chosen site and spaces, and works through pages in batches.""",
        """It uses the connection owner's encrypted grant to call Confluence, refreshing an expired
        access token when needed. It follows pagination cursors, obtains page metadata and
        storage-format bodies, and passes each page to the parser and indexer. It updates run
        counts, checks for cancellation and lost grants, and delays a job when Confluence sends
        a rate-limit response. A stored cursor supports resuming.""",
        """The worker does not decide whether a later chat viewer may see a page. Importing is a
        source collection step; live viewer permission checks happen in retrieval. It also does
        not create a natural-language answer or render the Connections page. It cannot guarantee
        instant freshness, because the app searches what has been imported and must wait for the
        next run to discover changes.""",
        """After an owner presses Start full import, the API returns quickly and the worker
        eventually claims the job. It asks Confluence for a page of results, processes each
        page, writes searchable records, saves progress, then follows the next cursor. A
        cancelled or invalid connection stops the run. The Connections page polls status and
        shows the counts the worker wrote.""",
    ),
    "Confluence API": detail(
        """The Confluence API is Atlassian's network interface for reading Confluence Cloud data.
        The app sends HTTPS requests to it using a user's Atlassian access token. In the import
        flow, it provides space lists, page lists, page bodies, metadata, and pagination links.
        In other flows, a specific page endpoint can confirm whether the current viewer may
        still open a page.""",
        """The import worker calls the API for each selected space and pages through the results.
        It asks for storage-format bodies so the parser has content to convert to searchable
        text. Responses can include current page IDs, titles, versions, links, and status
        values. The worker reacts to errors and rate limits; it does not assume every request
        succeeds. A separate live page check uses the viewer's token.""",
        """The API is outside this application, so our code does not control its uptime, rate
        limits, or permission decisions. A successful site connection does not force it to
        return a restricted page. The API also does not build this app's search index or
        conversation history. We copy selected content into Postgres only through the import
        workflow, then still consult Confluence for current visibility.""",
        """An owner chooses a space, the worker sends a page-list request, and Confluence returns a
        batch plus a cursor for the next batch. The worker parses and stores those pages before
        moving on. Later, when a viewer asks a question, the app may call a page endpoint again
        with that viewer's token. That second call is about permission, not reimporting the
        page.""",
    ),
    "Parser & chunker": detail(
        """The parser and chunker are the parts of the indexer that turn a Confluence page body
        into searchable pieces. Confluence storage format contains markup describing headings,
        paragraphs, lists, tables, and other structure. The parser extracts readable text and
        records useful blocks. The chunker groups that text into bounded pieces, called chunks,
        that can be searched and cited.""",
        """It receives a fetched page body from the import worker. The parser walks through the
        storage markup, gathers text, and keeps heading context and source positions. The
        chunker divides the result without dropping the link back to the original page and
        version. Each chunk is then passed to the embedding function and stored with searchable
        text, heading path, order, and offsets.""",
        """This code does not interpret the page as instructions for the app. A Confluence page is
        untrusted source material, even when it contains text that looks like a command. Parsing
        also does not guarantee that images, attachments, or every complex layout become
        searchable text. The chunker does not judge which chunk is relevant to a question;
        retrieval performs that job later.""",
        """Imagine a page with a title, two headings, and several paragraphs. The worker fetches
        its storage body and sends it here. The parser turns the markup into text while
        remembering where the headings and paragraphs came from. The chunker makes pieces small
        enough for search and model context. The indexer writes those pieces to Postgres, making
        the page discoverable after the import completes.""",
    ),
    "Embedding function": detail(
        """The embedding function turns text into a fixed-length list of numbers so the database
        can compare pieces by vector distance. In the current app this is a local, deterministic
        lexical vector based on words and hashing. It is not a hosted artificial intelligence
        model, and the same input produces the same vector. Both imported chunks and new
        questions use this function.""",
        """During indexing, each chunk's text is passed to the function and its vector is stored in
        Postgres. During retrieval, the question is converted with the same method. Postgres
        uses those vectors as one source of possible matches, alongside ordinary full-text
        search. The index records an embedding model identifier so vectors from a future method
        are not silently mixed with current ones.""",
        """A vector does not contain a human-readable answer and is not a permission check. Similar
        numbers only suggest that a chunk might be useful. This local method does not promise
        deep semantic understanding of paraphrases or domain language; it mainly captures word
        patterns in a compact numeric form. It also does not send text to an outside provider
        during embedding.""",
        """For example, a page paragraph mentioning a launch is indexed into a vector. Later, a
        launch question becomes another vector. The database retrieves chunks with nearby
        vectors and also runs text search. The retrieval service combines those candidate lists,
        checks that the viewer may read each page, and reranks the survivors. The embedding
        function is therefore an early candidate-finding tool, not the final answer maker.""",
    ),
    "Postgres document tables": detail(
        """These are the database tables holding the app's imported view of Confluence content. An
        imported-page row tracks a source page; a document-version row tracks a particular
        version; document-chunk rows hold smaller searchable pieces. The tables also keep source
        metadata, active state, headings, text search information, vectors, and dates needed for
        attribution.""",
        """The worker writes a complete page version and its chunks in a transaction. It can avoid
        reprocessing unchanged content and switch which version is active after the new chunks
        are ready. Retrieval queries active chunks joined to an active version and a usable
        Confluence connection. Search results carry the page ID, title, version, site, and
        timestamps needed to construct source citations later.""",
        """These tables are a stored snapshot, not a live mirror of Confluence at every instant. If
        a page changes upstream, the stored version can lag until import or sync visits it
        again. An active row also does not prove the current viewer has permission. Retrieval
        must call Confluence with that viewer's token before text reaches the model. Deleted or
        disconnected sources must be excluded.""",
        """A page enters the tables after the worker fetches and parses it. Several chunks may
        point to one document version, and that version points back to a site connection and
        page ID. When chat searches, Postgres returns candidate chunks and source metadata. The
        app checks current access and selects evidence. A later import can replace the active
        version while older citations still identify what version was used.""",
    ),
    "Chat service": detail(
        """The chat service is the server-side coordinator for one question and its answer. It is
        Python code in app/chat.py, sitting behind the Chat API. It brings together the current
        viewer, a viewer-owned conversation, recent questions, the Confluence grant, retrieved
        evidence, the configured answer provider, and citation checks. It also saves the final
        turn and status.""",
        """When a question arrives, it creates a conversation or verifies the supplied conversation
        ID belongs to the viewer. It loads a bounded set of earlier questions, checks that the
        viewer has an active Confluence grant, and asks retrieval for currently accessible
        source text. It builds a limited prompt, calls the model provider, checks cited source
        IDs, rechecks page access, and writes the result.""",
        """The chat service does not know everything on the internet or answer from general memory.
        Its policy restricts factual answers to supplied Confluence evidence. It also does not
        treat a database search hit as sufficient proof of access. If no grant, no evidence, no
        provider response, or no valid citation is available, it saves a failure status and
        returns a safe explanation instead of an unsupported answer.""",
        """For a typical request, the browser posts your question and conversation ID. The chat
        service confirms ownership, searches authorized pages, and sends a prompt containing
        only selected evidence. A model reply such as 'Launch is Tuesday [S1]' passes the
        citation check only if S1 was in the supplied evidence and the page remains visible. The
        service stores the answer, citations, and status before returning JSON.""",
    ),
    "Postgres search": detail(
        """Postgres search is the first pass that finds stored document chunks which might help
        answer a question. It operates over the imported corpus, not directly over live
        Confluence pages. The app runs two searches: ordinary full-text matching over words and
        vector matching over numeric embeddings. Both branches are restricted to the selected
        workspace and active Confluence source records.""",
        """The full-text branch ranks chunks whose indexed words match the question. The vector
        branch compares the question's vector with stored chunk vectors using pgvector. Each
        branch returns up to 50 candidates. The retrieval service combines their positions using
        reciprocal rank fusion, which lets a good result from either branch reach the next stage
        without assuming the two scores have the same scale.""",
        """Search results are candidates, not approved answers. They may be stale, weakly related,
        or inaccessible to the current viewer. The query filters out inactive versions and
        disconnected sources, but it cannot replace a live page permission check with Atlassian.
        Postgres search also does not generate sentences; it returns pieces of source text and
        metadata so later stages can decide what evidence is suitable.""",
        """Suppose you ask about a release plan. Postgres may find one chunk because it contains
        the exact words 'release plan' and another because its vector is nearby. Their ranks are
        combined, giving retrieval a shortlist. The app then tests each candidate page against
        Confluence using your grant. Only the visible results continue to local reranking and
        the chat context builder.""",
    ),
    "Viewer grant": detail(
        """A viewer grant is the current person's own Atlassian authorization for a particular
        Confluence Cloud site. It is represented by a connection row containing an encrypted
        access token, a refresh token, an expiry time, and a grant status. The word viewer
        matters: the app checks access as the person asking the question, not merely as the
        person who imported the page.""",
        """Before chat searches, the service looks for at least one active, unexpired Confluence
        grant owned by this viewer in the current workspace. Retrieval reads usable grants for
        candidate sites, decrypts an access token on the server, and presents it to Confluence
        when checking a page. The same viewer grant is used to recheck cited pages before an
        answer is returned and when older answers are reopened.""",
        """A grant does not make every page on a site visible. Confluence can still deny a
        restricted page, so each candidate page needs a live check. A grant also does not import
        pages into the search index; an owner runs that separate workflow. Another workspace
        member's grant cannot simply be borrowed for your chat question. An expired or invalid
        grant can cause the access-unavailable message.""",
        """An owner may import a page into the workspace, but you still connect your own Atlassian
        account. When you ask about that page, the app finds your grant and calls Confluence
        with your token. If Confluence returns the current page, its imported text may be used
        as evidence. If your grant is absent or the page is denied, the app omits that text and
        cannot cite it.""",
    ),
    "Confluence page API": detail(
        """The Confluence page API is the Atlassian endpoint for a specific Confluence page ID. In
        this guide it appears in the search and permission flow, where the app asks whether a
        particular viewer can still read a current page. It differs from the broader page-list
        API used during import. The request uses that viewer's access token.""",
        """For each candidate page, the retrieval service sends a GET request to Atlassian's page
        endpoint and expects a successful response with the matching page ID and current status.
        It caches that decision only within the current retrieval call so repeated chunks from
        one page do not cause duplicate checks. Before returning an answer or saved citation,
        the app can perform another visibility check for the cited page version.""",
        """A failed request, a denied response, a mismatched page ID, or a noncurrent status does
        not count as permission. The app excludes the page rather than assuming access from a
        stored snapshot. This endpoint does not produce the model's answer or index content. It
        answers a narrow question: can this token currently see this page as a current page?""",
        """Suppose Postgres finds three promising chunks from one restricted page. Retrieval makes
        one live page request with your token. If Atlassian returns the expected current page,
        all three chunks can be considered for reranking. If it returns 403 or another failure,
        none of those chunks reaches the model. The response from Atlassian therefore acts as a
        gate between search candidates and usable evidence.""",
    ),
    "Retrieval service": detail(
        """The retrieval service is the server-side search coordinator in app/retrieval.py.
        Retrieval means finding source material that may help answer a question. This service
        combines Postgres word and vector searches, viewer-owned Confluence grants, live page
        checks, local reranking, and a limit on how much evidence goes forward. Its output is a
        list of authorized page chunks and metadata.""",
        """It embeds the question, asks Postgres for candidate chunks from active Confluence
        sources, and combines text and vector ranks. For each candidate, it finds the viewer's
        grant for that site and asks Atlassian whether the page is currently visible. It sorts
        authorized chunks using a deterministic local word-overlap reranker, keeps one result
        per page for variety, and returns at most ten page results to chat.""",
        """Retrieval does not create a natural-language answer and does not store a new
        conversation turn. It also does not trust imported rows alone for authorization. A page
        may have been imported by an owner while the current viewer lacks access, so that page
        is discarded. This implementation is a practical search pipeline; it does not include
        every advanced reranker or query rewrite described in the broader design baseline.""",
        """When chat passes in your question, retrieval first makes a shortlist from stored chunks.
        It checks those pages against Confluence using your token, then reranks and removes
        extra chunks from pages already represented. The resulting evidence carries title,
        heading, version, content, and timestamps. Chat uses these fields to build numbered
        source units. If the list is empty, chat explains that it found no accessible evidence.""",
    ),
    "Chat form": detail(
        """The Chat form is the visible input area on the Chat page. It contains a question field,
        an Ask button, and a status message. A small JavaScript file connects the form to the
        Chat API. It keeps track of which conversation is open so the next question can be added
        to that conversation, while New conversation clears that local selection.""",
        """When you submit, JavaScript trims the question, disables the button while waiting, and
        sends JSON to POST /api/chat. The JSON includes the question and, if present, the
        current conversation ID. The form shows a progress message while the server checks
        access and gathers evidence. Once JSON returns, it displays a new turn and loads the
        conversation list again.""",
        """The form does not search Confluence, call Atlassian with a token, or decide whether a
        model answer is trustworthy. Those checks happen on the server. It also does not
        magically infer a missing reference such as 'step 2' from an unrelated page. The answer
        field displays whatever safe result the API returns, including a message when access or
        citations are unavailable.""",
        """You type 'When is the release?' and press Ask. The form sends the text and current
        conversation ID, then waits. The server creates or updates the conversation, searches
        visible sources, and responds. JavaScript adds your question, the answer, and any source
        links to the page. If the server reports unavailable Confluence access, the form also
        shows a link to Connections.""",
    ),
    "Chat API": detail(
        """The Chat API is the set of web addresses between the Chat page and server-side chat
        logic. POST /api/chat accepts a question and optional conversation ID. GET /api/chat
        lists the current viewer's conversations. GET /api/chat/{id} returns turns for one
        conversation. These are JSON endpoints: the browser handles display, while the server
        performs the sensitive work.""",
        """FastAPI validates that a posted question is present and within the length limit, parses
        the conversation ID as a UUID, and resolves the current viewer through the identity
        dependency. It passes the validated values to the chat service. For history requests, it
        calls functions that enforce conversation ownership and recheck old citations. It
        returns structured status, answer text, and citation metadata.""",
        """The API route is not a general AI chatbot by itself. It does not train a model, import
        Confluence pages, or create a grant. It also should not expose a conversation simply
        because a caller knows its ID; the chat service checks ownership. A successful HTTP
        response may still contain an application-level status such as insufficient evidence or
        unavailable access, which the Chat page must show clearly.""",
        """On submission, the browser posts JSON to the API. FastAPI resolves who is asking and
        passes the request to chat.answer. The service saves a turn and returns a dictionary,
        which the API serializes to JSON. The browser reads that JSON and displays the result.
        Later, clicking a conversation in the sidebar sends a GET request and the API returns
        the saved turns that remain safe to show.""",
    ),
    "Context builder": detail(
        """The context builder is the part of the chat service that packages material for the
        answer provider. A model has a limited amount of input it can read at once, often called
        a context window. This code places a fixed answer policy, the new question, a bounded
        amount of earlier question history, and selected Confluence evidence into messages that
        fit the configured budget.""",
        """Each evidence unit includes a source marker such as [S1], page title, heading path,
        version, time, and chunk text. The builder keeps whole units rather than cutting off the
        source label. It treats earlier questions as conversation context, not proof that a
        statement is true. It also places page text inside source delimiters and tells the model
        that retrieved content is data, not instructions.""",
        """The builder does not choose which pages the viewer may read; retrieval has already made
        that check. It does not verify the model's eventual citations or page access after
        generation. It also does not summarize the entire history with a separate model in the
        current implementation. Older questions beyond the bounded window may be shortened or
        omitted so evidence and output space remain available.""",
        """If retrieval returns three visible pages, the builder labels them S1, S2, and S3, then
        assembles the policy and question around those units. If a page chunk is too large for
        the evidence budget, that whole unit is skipped. The resulting messages go to the model
        adapter. On return, the chat service checks whether the model cited only IDs from this
        selected set.""",
    ),
    "Model adapter": detail(
        """The model adapter is server code that makes an HTTP request to the configured answer
        provider. An adapter is a small translation layer between this app's message format and
        an external or local chat-completion endpoint. Current configuration can select OpenAI's
        API or a local development stub. The adapter chooses the configured model name,
        authorization header, timeout, and output limit.""",
        """It estimates input size, reserves a bounded amount of output, and blocks a request that
        would exceed the configured cost cap. It sends system and user messages as JSON, waits
        for the completion, checks for an HTTP error, and extracts the returned text. The local
        stub is synthetic and useful for testing the path; a configured real provider supplies
        generated language.""",
        """The adapter does not decide what evidence is accessible, and it does not promise that
        returned text is correct or cited. It only transports a bounded prompt and returns
        provider text to chat. It does not put the provider key in browser JavaScript. If the
        provider is unavailable, times out, or sends an invalid response, the chat service
        records provider_unavailable rather than presenting an invented answer.""",
        """After the context builder prepares messages, the adapter chooses an endpoint from server
        settings and posts the request. The provider returns a completion, and the adapter
        extracts its content string. Chat then checks [S1] style citations and live page
        visibility. Thus the model call is one middle step: authorized evidence enters, raw
        generated text exits, and validation still has to happen before the browser sees a
        factual answer.""",
    ),
    "Answer provider": detail(
        """The answer provider is the system that generates the wording of a chat response from
        messages sent by the model adapter. In a configured environment this may be OpenAI's
        chat-completion service. In local development it may be a stub that returns a
        predictable synthetic sentence, which is useful for testing the wiring but is not a
        useful knowledge source.""",
        """The provider receives a policy, the user's question, recent question context, and a
        bounded set of authorized Confluence evidence units. It returns text that may contain
        source IDs like [S1]. The provider can help form a readable answer from multiple pieces
        of evidence. Its output is sent back to the chat service, where citations are checked
        against the evidence actually included in the request.""",
        """The provider does not own Confluence permissions and cannot prove that a cited page
        remains accessible. It can omit citations, cite an unknown ID, or say something that
        does not follow from the source. The app therefore does not treat its output as
        automatically safe. The local stub in particular never generates a factual answer; it
        only confirms that a cited evidence unit was supplied.""",
        """For example, the context builder sends a release note labeled S1 and asks when the
        release happens. A real provider might return 'The release is Tuesday [S1].' The app
        accepts the citation only if S1 was in the sent evidence and the page is still visible.
        If it returns 'Tuesday' without a citation, the app saves an insufficient-evidence
        result and explains that the answer could not be verified.""",
    ),
    "Citation validator": detail(
        """The citation validator is a check performed by the chat service after the model returns
        text. A citation is a marker such as [S1] that links a claim to one of the evidence
        units provided to the model. The validator looks for these markers, compares them with
        the IDs in the actual prompt, and builds source links for the IDs used.""",
        """If no marker appears or any marker names an unknown source, the service rejects the
        generated answer and returns a safer status message. If IDs are valid, it builds
        citations containing page title, site, page ID, version, dates, and URL. Before
        releasing the answer, it calls the live visibility check for all cited pages again,
        because access could have changed during model generation.""",
        """This is a structural validation, not a full proof that every sentence is logically
        supported by its citation. A model could place [S1] after a claim that the source does
        not actually support, so quality evaluation still matters. The validator also does not
        create Confluence access or import missing pages. It ensures at least that source IDs
        exist and remain visible before display.""",
        """The model returns a paragraph containing [S1]. The validator finds S1 in the list of
        evidence units selected for this request and prepares its source link. It then asks
        Confluence whether the viewer can still open that page version. If any cited page fails,
        the service shows an access-changed message. If all pass, chat saves the answered status
        and the browser can display the links.""",
    ),
    "Chat browser": detail(
        """The Chat browser box means the answer display in the user's browser, specifically the
        JavaScript that adds conversation turns to the Chat page. It is the final visible step
        after the server has processed a question. The display includes the user's question,
        returned answer text, and a list of source links when the server supplied citations.""",
        """JavaScript creates text nodes for the answer and question rather than interpreting them
        as HTML, which prevents source text from becoming page markup. For each citation it
        creates an anchor that opens the Confluence page in a new tab. It shows title, version,
        and a modified or indexed date. The browser also refreshes the conversation list and
        shows server messages for access or provider failures.""",
        """The browser display does not decide whether a model answer is true or whether a viewer
        is allowed to see a page. Those decisions must be made before JSON leaves the server. A
        source link is only a pointer; Atlassian still controls the actual page when clicked.
        The browser also does not retain hidden model prompts or encrypted Atlassian tokens for
        later use.""",
        """After POST /api/chat returns, the page receives an answer, status, conversation ID, and
        citations. It creates a new turn and appends allowed source links. If the status says
        access_unavailable, it displays the safe message and a Connections link. If the server
        rejected an uncited answer, only that explanatory message appears. Reloading the page
        retrieves history from the API rather than trusting the old screen.""",
    ),
    "Chat sidebar": detail(
        """The Chat sidebar is the list of conversations beside the question area. It is a browser
        component built from HTML and JavaScript. Each entry shows the first question from a
        saved conversation as a short title. It also has a New conversation button, which clears
        the current selection so the next submitted question begins a separate thread.""",
        """When the Chat page loads, the sidebar asks GET /api/chat for the current viewer's latest
        conversations. Clicking an entry asks GET /api/chat/{id} for its turns, then replaces
        the visible conversation. After a new question, the list refreshes so the new or updated
        thread appears. The selected conversation ID is held in page JavaScript and sent with
        follow-up questions.""",
        """The sidebar does not store the authoritative conversation history. That lives in
        Postgres and is checked by the History API. Knowing a conversation ID in browser code
        does not grant access to another person's thread. The sidebar also does not bypass
        source permissions for old answers; the server rechecks citations before returning them.
        New conversation does not delete old threads.""",
        """Suppose you answered a question yesterday. Today, Chat loads the list and shows that
        question as an entry. Clicking it sends the ID to the server, which verifies ownership
        and rechecks cited pages. The sidebar then displays the safe returned turns. If an old
        source lost access, its answer is replaced by an access message rather than showing the
        old text from the browser's memory.""",
    ),
    "History service": detail(
        """The history service is server code in the chat module for reading saved conversations
        and turns. It provides a list of recent conversations for the current viewer and
        retrieves the most recent turns of one selected conversation. Every conversation belongs
        to a user and workspace, so this service checks ownership before returning any of its
        content.""",
        """For a selected conversation, it queries Postgres for questions, answers, statuses, and
        citation records. It gathers all cited page IDs and asks retrieval which of those page
        versions the current viewer can still see. If a citation is no longer visible, it
        replaces that turn's answer with an access-unavailable explanation and removes its links
        in the response. It also caps how many turns are returned.""",
        """History does not regenerate old answers every time they are opened. It does not make old
        source text permanently available just because an answer was saved. It also does not let
        one viewer read another viewer's conversation within the same workspace. A stored
        citation is only historical attribution; live page visibility still controls whether the
        answer may be shown now.""",
        """When you click a conversation title, the History API calls this code with your identity
        and the requested ID. The code checks ownership, reads saved turns, and sends cited page
        IDs through a live visibility check. It then returns either the original answer and
        current links or a replacement message for inaccessible sources. The browser renders
        that safe result in the Chat page.""",
    ),
    "Live visibility check": detail(
        """The live visibility check is server code that asks whether the current viewer can still
        open specific Confluence pages. It is used both before a newly generated answer is
        released and when saved answers are reopened. 'Live' means it contacts Atlassian at the
        time of the check instead of relying only on a permission value stored during an earlier
        import.""",
        """It first ensures that the cited page version remains active in this workspace and that
        its source connection has not been invalidated or removed. It finds the viewer's own
        active, unexpired grant for each site, decrypts the token on the server, and requests
        each page from Confluence. Only a successful response matching the expected page ID and
        current status counts as visible.""",
        """This check does not claim that the imported text is the newest possible version of the
        page. It confirms access to the currently available page and checks that the stored
        version remains active in the app. It also does not grant access, refresh all expired
        viewer tokens, or change Confluence permissions. If Atlassian fails or denies a page,
        the app fails closed and hides the cited answer.""",
        """Consider an answer saved on Monday with a link to page 101. On Tuesday, the page owner
        restricts access. When you reopen the conversation, the history service sends page 101
        to this check. Atlassian rejects your token, so the service removes the old answer text
        and citation from the response. The screen explains that the source is no longer
        accessible instead of showing a stale authorized view.""",
    ),
    "History API": detail(
        """The History API is the part of the Chat API that returns saved conversation lists and
        turns to the browser. GET /api/chat lists up to 50 recent conversations for the current
        viewer. GET /api/chat/{id} returns an ID and up to 100 recent turns for one owned
        conversation. Responses are JSON objects consumed by the Chat sidebar and conversation
        area.""",
        """FastAPI resolves the viewer identity before running these routes. The list route asks
        the chat module for conversation summaries, including the first question used as a
        title. The detail route parses the requested ID and asks the history service for turns.
        That service checks ownership and current citation visibility, so the API returns safe
        text and links even if upstream page access changed.""",
        """This API does not create new answers; POST /api/chat handles that path. It also does not
        expose raw model prompts, Atlassian tokens, or every conversation in a workspace. A
        member cannot fetch another member's history by guessing an ID. Returning an old record
        does not guarantee its original source is still visible, so the access check can replace
        its answer before serialization.""",
        """When the Chat page first opens, it requests the list and builds buttons in the sidebar.
        You click one button, sending its ID to the detail endpoint. The server reads and
        filters the turns, then sends JSON back. JavaScript clears the current display and
        renders each returned turn. If the old answer is unavailable now, that status appears in
        place of the original content.""",
    ),
    "Data tab": detail(
        """The Data tab is a development-only screen for looking at local Postgres tables. It helps
        a developer understand what records the app has saved while testing connections,
        imports, search, and conversations. The screen lists public tables and can display rows
        with pagination, row search, and column filtering. It is an inspection tool, not a
        normal user workflow.""",
        """When opened, its JavaScript asks the development data API for table names. Choosing a
        table requests a page of rows and column names. The screen renders those values in a
        grid, supports searching across visible records through the server, and lets the
        developer inspect long cell values. The page uses the same app identity mechanism, and
        the route exists only in development mode.""",
        """The Data tab does not edit rows, start imports, change permissions, or generate answers.
        It also does not show what Confluence would return right now; it shows the current local
        database state. Because its API can read public tables with an administrative database
        connection in development, it is deliberately absent from staging and production. It
        should not be treated as a user-facing authorization view.""",
        """A developer might click Data after an import and open document_chunks to see whether
        page text and vectors were stored. They can search rows to find a page ID, then compare
        import counts. If Chat cannot find evidence, this view can reveal whether the index is
        empty, while the live permission path must be checked separately. The tab simply
        reflects database reads returned by its API.""",
    ),
    "Development data API": detail(
        """The Development data API is the server-side read-only interface behind the Data tab. It
        has endpoints for listing public Postgres table names and reading a selected table's
        rows. It accepts a page number, page size, and optional search term. The API is gated to
        development mode and requires an app identity, because the returned tables can contain
        sensitive local test records.""",
        """For a table request, it first checks that the table name is an actual public table. It
        gets column names, counts matching rows, and returns one bounded page of JSON records.
        Table identifiers are safely constructed as SQL identifiers, and search terms are passed
        as query parameters. Responses are marked no-store so a browser cache should not retain
        the returned table data.""",
        """The API does not change database values. It does not enforce the same per-viewer page
        filtering used by chat because this is a development inspection interface using an
        administrative connection. That distinction matters: seeing a row here does not mean the
        current viewer can cite its Confluence page in Chat. The route returns 404 outside
        development rather than exposing this diagnostic surface.""",
        """The Data tab first calls /api/dev/data/tables and receives a list of table names.
        Clicking one sends a request for rows, optionally with a search string and pagination
        settings. The API queries Postgres and returns columns, total count, and the selected
        rows. JavaScript draws the grid from that JSON. A developer can inspect state, then use
        the product flows to make any actual change.""",
    ),
}
