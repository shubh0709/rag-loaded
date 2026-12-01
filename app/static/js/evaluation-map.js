(() => {
  const root = document.getElementById('eval-map-data');
  if (!root) return;
  const data = JSON.parse(root.textContent);
  const $ = id => document.getElementById(id);
  const viewport = $('eval-map-viewport');
  const canvas = $('eval-map-canvas');
  const lines = $('eval-map-lines');
  const container = $('eval-map-nodes');
  const details = $('eval-map-details');
  const stepSelect = $('eval-map-step');
  const search = $('eval-map-search');
  const tooltip = $('eval-map-tooltip');
  const params = new URLSearchParams(location.search);
  const panel = params.get('panel');
  const panelNode = params.get('node');
  const isPopout = document.body.classList.contains('eval-map-popout');
  $('eval-map-case').addEventListener('change', event => { window.location.href = `/evaluation-guide?case_id=${encodeURIComponent(event.target.value)}#eval-map-title`; });
  const caseData = data.case;
  const request = data.request;
  const pages = data.pages.filter(page => data.candidate_pages.includes(page.page_id));
  const example = value => value === null ? 'null' : typeof value === 'string' ? value : JSON.stringify(value);
  const short = value => value.length > 72 ? `${value.slice(0, 69)}…` : value;
  const expectedPages = [...new Set(caseData.evidence_paths.flatMap(path => path.map(span => span.page_id)))].sort();
  const allowed = data.allowed.map(pair => pair.join('/'));
  const cardGuides = data.card_guides;
  const tableGuides = data.table_guides;
  const nodes = [
    {id:'labels', title:'confluence_cases_v1.json', type:'Fixture · reference labels', x:35,y:35, description:'One reviewed or draft scenario; id is the join key.', fields:[['id',caseData.id,'Joins this case to the runnable request, recorded answer, and LangSmith example.'],['question',caseData.question,'The question to evaluate.'],['expected_status',caseData.expected_status,'Compared with target status.'],['required_facts',caseData.required_facts,'Literal phrases the answer must contain.'],['forbidden_facts',caseData.forbidden_facts,'Literal phrases the answer must avoid.'],['evidence_paths',caseData.evidence_paths.map(path => path.map(span => `${span.cloud_id}/${span.page_id}@${span.version}:${span.chunk_id}`)),'Labeled passages; expected page IDs are derived from these.'],['review_state',caseData.review_state,'Human review state of the labels.'],['split',caseData.split,'Dataset partition.'],['transition',caseData.transition || null,'Optional simulated access change.']]},
    {id:'requests', title:'eval_cases_v1.json', type:'Fixture · runnable inputs', x:405,y:35, description:'case_id selects this request record in load_cases().', fields:[['case_id',caseData.id,'Matches confluence_cases_v1.json id.'],['question',request.question,'Passed to chat.answer().'],['conversation_prefix',request.conversation_prefix,'Earlier questions inserted into model context.'],['fixture_viewer',request.fixture_viewer,'Selects the synthetic viewer grants.'],['fixture_state',request.fixture_state,'Selects the permission snapshot.'],['transition',request.transition,'Changes access at the specified point.']]},
    {id:'corpus', title:'curated_corpus_v1.json', type:'Fixture · source and grants', x:775,y:35, description:'Synthetic source pages and viewer permission snapshots.', fields:[['candidates_by_case',data.candidate_pages,'Page IDs supplied to candidate lookup for this case.'],['pages',pages.map(p=>`${p.cloud_id}/${p.page_id}@${p.version} ${p.title}`),'Synthetic page records that can be candidates.'],['states[fixture_state][fixture_viewer]',allowed,'The allowed cloud/page pairs for this request.'],['corpus_snapshot',data.snapshots.corpus_snapshot,'Corpus version recorded on target output.'],['permission_snapshot',data.snapshots.permission_snapshot,'Grant version recorded on target output.'],['embedding_model',data.snapshots.embedding_model,'Indexing metadata attached to output.']]},
    {id:'response', title:'recorded_responses_v1.json', type:'Fixture · generation substitute', x:1145,y:35, description:'Case-keyed answer text replaces the model call in the default local lab.', fields:[['case_id',caseData.id,'Selects one recorded answer.'],['answer',data.recorded_answer,'Returned by the patched generation function.']]},
    {id:'example', title:'LangSmith Example', type:'SDK object · local or cloud', x:35,y:440, description:'load_cases() builds an inputs/reference_outputs pair.', fields:[['inputs.case_id',caseData.id,'Joins the example to the case.'],['inputs.question',request.question,'Sent to target().'],['inputs.fixture_viewer',request.fixture_viewer,'Used by LocalAdapter.'],['inputs.fixture_state',request.fixture_state,'Used by LocalAdapter.'],['reference_outputs.expected_status',caseData.expected_status,'Used by status_match.'],['reference_outputs.expected_pages',expectedPages,'Used by recall@10 and MRR@10.'],['reference_outputs.required_facts',caseData.required_facts,'Used by literal_facts_match.'],['reference_outputs.forbidden_facts',caseData.forbidden_facts,'Used by literal_facts_match.']]},
    {id:'target', title:'target() → LocalAdapter.run()', type:'Python · execution', x:405,y:440, description:'Runs the real retrieval/context/answer path with patched external I/O.', fields:[['case_id',caseData.id,'Selects case candidates and recorded answer.'],['correlation_id','generated UUID if absent','Links output to this execution.'],['question',request.question,'Runs through chat.answer().'],['fixture_viewer',request.fixture_viewer,'Controls synthetic authorization.'],['fixture_state',request.fixture_state,'Controls initial grants.'],['transition',request.transition,'May revoke access before the response.']]},
    {id:'dbsource', title:'Source tables', type:'Postgres · production counterpart', x:775,y:440, description:'The real app searches these rows. This synthetic run supplies their equivalent from fixtures.', fields:[['connections.cloud_id','site identifier','Joins a connection to its source site.'],['imported_pages.page_id',data.candidate_pages,'Source page identity; fixture pages stand in for these rows.'],['document_versions.version',pages.map(p=>`${p.page_id}@${p.version}`),'Only active document versions are searched in production.'],['document_chunks.document_version_id','version foreign key','Connects indexed text to its document version.'],['document_chunks.search_vector','indexed page text','Lexical search uses indexed chunks.'],['removed_pages.page_id','deleted marker','Excluded from production retrieval.']]},
    {id:'runtime', title:'Retrieval → context → answer', type:'Python · app and model boundary', x:1145,y:440, description:'Checks grants before reranking, selects context, and validates access again before response.', fields:[['authorized_sources',allowed,'Cloud/page pairs available to the viewer.'],['reranker_input','authorized candidates','Must contain only authorized sources.'],['ranked','ordered source spans','Top ten page IDs feed retrieval scores.'],['selected','model context sources','Must remain authorized and match citations.'],['model_context','question + history + selected text','Messages passed to generation; ordinary Python list of role/content dictionaries.'],['messages[].role / content','system / user and text','The chat model boundary consumes message dictionaries; this app does not use LangChain message objects.'],['LangChain Runnable / LangGraph','not used','There is no Runnable or graph execution in the shipped evaluation target.'],['answer',data.recorded_answer,'Recorded text in default local mode.'],['citations','parsed [S#] references','Each citation must resolve to a selected source.']]},
    {id:'dbchat', title:'Conversation and capture tables', type:'Postgres · production counterpart', x:1145,y:890, description:'The real chat path stores turns here. LocalAdapter patches _conversation, _questions, and _save.', fields:[['conversations.id','conversation UUID','Owns the thread in production.'],['conversations.tenant_id','workspace UUID','Tenant boundary.'],['conversation_turns.conversation_id','thread foreign key','Links saved question and answer to its thread.'],['conversation_turns.question',request.question,'Stored in the production path.'],['conversation_turns.answer',data.recorded_answer,'Stored in the production path when applicable.'],['conversation_turns.citations','citation JSON','Saved with the turn in production.'],['evaluation_captures.payload','separate production trace','Optional production capture stores a request-time trace; the synthetic lab does not write this table.']]},
    {id:'outputs', title:'Target outputs', type:'Observed · per-case trace', x:405,y:890, description:'The returned dictionary is what evaluators inspect; values below are illustrative inputs, not a live execution trace.', fields:[['case_id',caseData.id,'Connects output to the example.'],['status','computed by chat.answer()','Compared with expected_status.'],['answer',data.recorded_answer,'Recorded text before app status and access checks.'],['authorized_sources',allowed,'Permission check reference.'],['ranked / reranker_input / selected','runtime source spans','Used by recall, MRR, ACL, and citation checks.'],['citations','resolved selected sources','Used by citation_valid.'],['model_context','messages or null','Diagnostic context trace.'],['pipeline_id','rag-loaded-local-baseline','Identifies retrieval variant.']]},
    {id:'scores', title:'retrieval_scores() + answer_scores()', type:'Evaluator · scores', x:35,y:890, description:'Compares observed outputs to expected labels. Scores shown are metric names, not precomputed results.', fields:[['reranker_acl_safe','0 or 1','Every reranker source must be authorized.'],['selected_acl_safe','0 or 1','Every selected source must be authorized.'],['page_recall_at_10',expectedPages.length ? '0 or 1' : 'omitted','Only scored when expected_pages is nonempty.'],['mrr_at_10',expectedPages.length ? '0…1' : 'omitted','Reciprocal rank of first expected page.'],['status_match','0 or 1','Observed status versus expected_status.'],['literal_facts_match','0 or 1','Case-insensitive required and forbidden phrases.'],['citation_valid','0 or 1','Citation source matches selected cloud/page/version.'],['outcome','status value','Categorical result.']]},
    {id:'langsmith', title:'Dataset → experiment → feedback', type:'LangSmith · optional cloud writes', x:775,y:890, description:'Local evaluate() uses in-memory examples and upload_results=False. Cloud helpers create these records.', fields:[['dataset_name','rag-loaded-synthetic-*','Cloud dataset name required by seed_cloud_dataset().'],['example.inputs / outputs','request / reference labels','create_examples() stores this pair for cloud runs.'],['experiment_prefix','rag-loaded-synthetic','Names a local or cloud experiment.'],['run_id / trace_id','generated identifiers','Identify a stored run for feedback and inspection.'],['feedback.key / score','metric name / numeric value','Evaluator results attached to cloud runs.'],['user_rating','0 or 1','Separate human feedback; not an automatic score.'],['repetitions / max_concurrency','run controls','Configure repeated and concurrent calls.'],['langsmith_tracing / api_key','disabled for synthetic target','Runtime tracing requires opt-in configuration; never display the key value.'],['langsmith_project / endpoint','configured outside fixtures','Select the optional tracing destination.']]},
  ];
  const edges = [
    ['labels','example','id → case_id; labels → reference_outputs'],['requests','example','case_id → inputs'],['requests','target','request fields'],['corpus','target','pages + grants + candidate IDs'],['response','runtime','case_id → recorded answer'],['example','target','inputs'],['target','runtime','question + grants'],['corpus','dbsource','fixture equivalents'],['dbsource','runtime','production retrieval path'],['runtime','outputs','observed trace'],['runtime','dbchat','production save only'],['outputs','scores','outputs'],['example','scores','reference_outputs'],['example','langsmith','cloud examples only'],['scores','langsmith','cloud feedback only']
  ];
  const steps = [
    {name:'1 · Build the example', nodes:['labels','requests','example'], text:'Match id to case_id. The case provides expected labels; the request provides target inputs.'},
    {name:'2 · Load pages and permissions', nodes:['requests','corpus','target','dbsource'], text:'fixture_state and fixture_viewer select grants; candidate page IDs select synthetic search results. Source tables show the production equivalent.'},
    {name:'3 · Run retrieval and context', nodes:['target','dbsource','runtime'], text:'The app filters sources by access, reranks candidates, and builds model context from selected sources.'},
    {name:'4 · Generate and save', nodes:['response','runtime','outputs','dbchat'], text:'The default local run uses the recorded answer. Production conversation storage is patched out in this lab.'},
    {name:'5 · Score the result', nodes:['example','outputs','scores'], text:'Evaluators compare reference_outputs with target outputs. Empty expected_pages omits retrieval relevance scores.'},
    {name:'6 · Review in LangSmith', nodes:['example','scores','langsmith'], text:'Local runs do not upload. Cloud helpers create datasets, experiments, runs, scores, and optional human feedback.'},
  ];
  steps.forEach((step,index)=>{step.guide=data.step_guides[index];});
  const positionKey = 'rag-loaded.evaluation-map-positions.v1';
  let savedPositions = {};
  try { savedPositions = JSON.parse(localStorage.getItem(positionKey) || '{}'); } catch { /* Storage can be unavailable. */ }
  const positions = new Map(nodes.map(node => [node.id,{x:savedPositions[node.id]?.x ?? node.x,y:savedPositions[node.id]?.y ?? node.y}]));
  const cards = new Map();
  let zoom = .8, activeStep = 0, selected = null, filter = '';
  const channel = typeof BroadcastChannel === 'function' ? new BroadcastChannel('rag-loaded-evaluation-map') : null;
  const windowId = Math.random().toString(36).slice(2);
  let receiving = false;
  const publish = () => { if (!receiving) channel?.postMessage({from:windowId,caseId:caseData.id,step:activeStep,selected}); };
  const make = (tag, className, value) => {const item=document.createElement(tag); if(className)item.className=className;if(value!==undefined)item.textContent=value;return item;};
  function appendGuideBody(target,guide) {
    for(const [label,key] of [['Purpose','purpose'],['What it does','does'],['What it does not do','does_not'],['How it fulfills its purpose','how']]) {
      const paragraph=make('p','eval-map-guide-paragraph');
      paragraph.append(make('strong','',label),document.createTextNode(guide[key]));
      target.append(paragraph);
    }
  }
  function showTooltip(row,node,field) {
    tooltip.replaceChildren(make('strong','',`${node.title}.${field[0]}`),make('span','eval-map-tooltip-type',node.type),make('b','','Purpose'),make('p','',field[2]),make('b','','Selected case value'),make('pre','',example(field[1])));
    tooltip.hidden=false;
    const box=row.getBoundingClientRect();
    const tip=tooltip.getBoundingClientRect();
    tooltip.style.left=`${Math.max(12,box.right+12+tip.width<innerWidth?box.right+12:box.left-tip.width-12)}px`;
    tooltip.style.top=`${Math.max(12,Math.min(box.top,innerHeight-tip.height-12))}px`;
  }
  const hideTooltip = () => { tooltip.hidden=true; };
  for(const key of document.querySelectorAll('.eval-explain-key')) {
    key.setAttribute('aria-describedby','eval-map-tooltip');
    const show=()=>{
      tooltip.replaceChildren(make('strong','',key.textContent.trim()),make('span','eval-map-tooltip-type',key.dataset.role||'Key'),make('b','','Purpose'),make('p','',key.dataset.purpose||''));
      if(key.dataset.effect)tooltip.append(make('b','','Where it matters'),make('p','',key.dataset.effect));
      tooltip.hidden=false;
      const box=key.getBoundingClientRect(),tip=tooltip.getBoundingClientRect();
      tooltip.style.left=`${Math.max(12,box.right+12+tip.width<innerWidth?box.right+12:box.left-tip.width-12)}px`;
      tooltip.style.top=`${Math.max(12,Math.min(box.top,innerHeight-tip.height-12))}px`;
    };
    key.addEventListener('mouseenter',show);key.addEventListener('focus',show);
    key.addEventListener('mouseleave',hideTooltip);key.addEventListener('blur',hideTooltip);
  }
  function inspect(node, field) {
    selected = {id:node.id, field:field?.[0] || null};
    details.replaceChildren();
    details.append(make('h3','',field ? `${node.title}.${field[0]}` : node.title));
    details.append(make('p','eval-map-detail-type',node.type));
    details.append(make('p','',field ? field[2] : node.description));
    if(field) {details.append(make('span','eval-map-detail-label','Selected case value'));details.append(make('pre','',example(field[1])));}
    const tableName=field?.[0].split('.')[0];
    if(tableGuides[tableName]) {
      details.append(make('h4','',`About ${tableName}`));
      appendGuideBody(details,tableGuides[tableName]);
    } else if(field) {
      const guide=make('details','eval-map-card-guide');guide.append(make('summary','',`About ${node.title}`));appendGuideBody(guide,cardGuides[node.id]);details.append(guide);
    } else {
      details.append(make('h4','','About this card'));
      appendGuideBody(details,cardGuides[node.id]);
      if(['dbsource','dbchat'].includes(node.id)) {
        details.append(make('h4','','Explore individual tables'));
        const tableList=make('div','eval-map-table-links');
        for(const name of [...new Set(node.fields.map(item=>item[0].split('.')[0]).filter(name=>tableGuides[name]))]) {
          const button=make('button','',name);button.type='button';button.addEventListener('click',()=>inspect(node,node.fields.find(item=>item[0].startsWith(`${name}.`))));tableList.append(button);
        }
        details.append(tableList);
      }
    }
    const connected = edges.filter(edge=>edge[0]===node.id || edge[1]===node.id);
    const list = make('ul','');
    for(const edge of connected) list.append(make('li','',`${edge[0]===node.id ? 'To' : 'From'} ${edge[0]===node.id ? edge[1] : edge[0]} · ${edge[2]}`));
    details.append(make('h4','','Handoffs'),list);
    const back=make('button','eval-map-back-to-step','Back to step explanation');back.type='button';back.addEventListener('click',()=>setStep(activeStep));details.append(back);
    updateClasses();
    publish();
  }
  function updateClasses() {
    const current = steps[activeStep];
    for(const node of nodes) {
      const card=cards.get(node.id);
      card.classList.toggle('is-active',current.nodes.includes(node.id));
      card.classList.toggle('is-selected',selected?.id===node.id);
      card.classList.toggle('is-dimmed',!!filter && !`${node.title} ${node.type} ${node.fields.map(f=>f[0]).join(' ')}`.toLowerCase().includes(filter));
      for(const row of card.querySelectorAll('[data-field]')) row.classList.toggle('is-field-selected',selected?.id===node.id && selected.field===row.dataset.field);
    }
    drawLines();
  }
  function drawLines() {
    if(panel==='node') { lines.replaceChildren(); return; }
    const width=canvas.offsetWidth,height=canvas.offsetHeight;
    lines.setAttribute('viewBox',`0 0 ${width} ${height}`); lines.replaceChildren();
    for(const [from,to,label] of edges) {
      const a=cards.get(from),b=cards.get(to),pa=positions.get(from),pb=positions.get(to);
      const right=pb.x>pa.x+100;
      const x1=pa.x+(right?a.offsetWidth:a.offsetWidth/2), y1=pa.y+(right?a.offsetHeight/2:a.offsetHeight);
      const x2=pb.x+(right?0:b.offsetWidth/2), y2=pb.y+(right?b.offsetHeight/2:0);
      const path=document.createElementNS('http://www.w3.org/2000/svg','path');
      const mid=right ? (x1+x2)/2 : y1+(y2-y1)/2;
      path.setAttribute('d',right?`M${x1} ${y1} C${mid} ${y1} ${mid} ${y2} ${x2} ${y2}`:`M${x1} ${y1} C${x1} ${mid} ${x2} ${mid} ${x2} ${y2}`);
      path.setAttribute('class',steps[activeStep].nodes.includes(from)&&steps[activeStep].nodes.includes(to)?'is-active':'');
      path.setAttribute('aria-label',label);lines.append(path);
    }
  }
  function render() {
    container.replaceChildren();
    for(const node of nodes) {
      const card=make('section','eval-map-node');card.dataset.node=node.id;card.style.left=`${positions.get(node.id).x}px`;card.style.top=`${positions.get(node.id).y}px`;
      const heading=make('div','eval-map-node-heading');
      const header=make('button','eval-map-node-header');header.type='button';header.append(make('span','eval-map-node-symbol','▦'),make('strong','',node.title));
      const pop=make('button','eval-map-node-popout','Pop out');pop.type='button';pop.setAttribute('aria-label',`Pop out ${node.title}`);pop.addEventListener('click',()=>openWindow('node',node.id));
      header.addEventListener('click',()=>inspect(node));
      let drag=null;
      header.addEventListener('pointerdown',event=>{if(event.button!==0||panel==='node')return;drag={x:event.clientX,y:event.clientY,start:{...positions.get(node.id)},moved:false};header.setPointerCapture(event.pointerId);});
      header.addEventListener('pointermove',event=>{if(!drag)return;const dx=(event.clientX-drag.x)/zoom,dy=(event.clientY-drag.y)/zoom;if(Math.abs(dx)+Math.abs(dy)>4)drag.moved=true;if(!drag.moved)return;const point=positions.get(node.id);point.x=Math.max(10,Math.min(canvas.clientWidth-card.offsetWidth-10,drag.start.x+dx));point.y=Math.max(10,Math.min(canvas.clientHeight-card.offsetHeight-10,drag.start.y+dy));card.style.left=`${point.x}px`;card.style.top=`${point.y}px`;drawLines();});
      header.addEventListener('pointerup',()=>{if(drag?.moved){savedPositions[node.id]={...positions.get(node.id)};try{localStorage.setItem(positionKey,JSON.stringify(savedPositions));}catch{ /* Storage can be unavailable. */ }header.addEventListener('click',event=>event.stopImmediatePropagation(),{once:true});}drag=null;});
      heading.append(header,pop);card.append(heading,make('p','eval-map-node-type',node.type),make('p','eval-map-node-description',node.description));
      const fields=make('div','eval-map-node-fields');
      for(const field of node.fields){const row=make('button','eval-map-field');row.type='button';row.dataset.field=field[0];row.setAttribute('aria-label',`${node.title}.${field[0]}. ${field[2]}`);row.setAttribute('aria-describedby','eval-map-tooltip');row.append(make('span','eval-map-field-key',field[0]),make('span','eval-map-field-value',short(example(field[1]))));row.addEventListener('mouseenter',()=>showTooltip(row,node,field));row.addEventListener('focus',()=>showTooltip(row,node,field));row.addEventListener('mouseleave',hideTooltip);row.addEventListener('blur',hideTooltip);row.addEventListener('click',()=>inspect(node,field));fields.append(row);}
      const explain=make('button','eval-map-node-guide-button','Explain this card');explain.type='button';explain.addEventListener('click',()=>inspect(node));
      card.append(fields,explain);container.append(card);cards.set(node.id,card);
    }
    requestAnimationFrame(drawLines);
  }
  function applyZoom(){canvas.style.transform=`scale(${zoom})`;$('eval-map-zoom-label').textContent=`${Math.round(zoom*100)}%`;}
  function setStep(index){activeStep=Math.max(0,Math.min(steps.length-1,index));stepSelect.value=String(activeStep);$('eval-map-prev').disabled=activeStep===0;$('eval-map-next').disabled=activeStep===steps.length-1;const step=steps[activeStep];$('eval-step-guide-title').textContent=step.name;$('eval-step-guide-preview').textContent=step.guide.purpose.split('. ')[0]+'.';const stepBody=$('eval-step-guide-body');stepBody.replaceChildren();appendGuideBody(stepBody,step.guide);details.replaceChildren(make('h3','',step.name),make('p','eval-map-step-lede',step.text));appendGuideBody(details,step.guide);selected=null;updateClasses();publish();}
  function popupUrl(kind,nodeId) {
    const url=new URL('/evaluation-guide',location.href);
    url.searchParams.set('case_id',caseData.id);url.searchParams.set('popout','1');url.searchParams.set('step',String(activeStep));
    if(kind)url.searchParams.set('panel',kind);
    if(nodeId)url.searchParams.set('node',nodeId);
    else if(selected?.id)url.searchParams.set('node',selected.id);
    if(selected?.field && (!nodeId || nodeId===selected.id))url.searchParams.set('field',selected.field);
    url.hash='eval-map-title';return url;
  }
  function openWindow(kind=null,nodeId=null) {
    const width=kind==='inspector'?650:kind==='node'?950:1600;
    window.open(popupUrl(kind,nodeId).href,'_blank',`popup=yes,width=${width},height=1000,resizable=yes,scrollbars=yes`);
  }
  steps.forEach((step,index)=>{const option=make('option','',step.name);option.value=String(index);stepSelect.append(option);});
  stepSelect.addEventListener('change',()=>setStep(Number(stepSelect.value)));
  $('eval-map-prev').addEventListener('click',()=>setStep(activeStep-1));$('eval-map-next').addEventListener('click',()=>setStep(activeStep+1));
  search.addEventListener('input',()=>{filter=search.value.trim().toLowerCase();updateClasses();const first=filter&&nodes.find(node=>`${node.title} ${node.type} ${node.fields.map(f=>f[0]).join(' ')}`.toLowerCase().includes(filter));if(first&&panel!=='node'){const point=positions.get(first.id);viewport.scrollTo({left:Math.max(0,point.x*zoom-viewport.clientWidth/3),top:Math.max(0,point.y*zoom-viewport.clientHeight/3),behavior:'smooth'});}});
  $('eval-map-zoom-out').addEventListener('click',()=>{zoom=Math.max(.4,zoom-.1);applyZoom();});
  $('eval-map-zoom-in').addEventListener('click',()=>{zoom=Math.min(1.5,zoom+.1);applyZoom();});
  $('eval-map-fit').addEventListener('click',()=>{zoom=.8;applyZoom();viewport.scrollTo({left:0,top:0});});
  $('eval-map-reset-positions').addEventListener('click',()=>{savedPositions={};try{localStorage.removeItem(positionKey);}catch{ /* Storage can be unavailable. */ }for(const node of nodes){positions.set(node.id,{x:node.x,y:node.y});const card=cards.get(node.id);card.style.left=`${node.x}px`;card.style.top=`${node.y}px`;}drawLines();});
  $('eval-map-popout').addEventListener('click',()=>openWindow());
  $('eval-map-inspector-popout').addEventListener('click',()=>openWindow('inspector'));
  $('eval-map-fullscreen').addEventListener('click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await $('eval-map-title').closest('.eval-map-section').requestFullscreen();}catch{ /* Fullscreen may be unavailable. */ }});
  $('eval-map-window-close')?.addEventListener('click',()=>{if(window.opener)window.close();else location.href='/evaluation-guide?case_id='+encodeURIComponent(caseData.id)+'#eval-map-title';});
  let windowZoom=1;
  const setWindowZoom=value=>{windowZoom=Math.max(.7,Math.min(1.5,value));details.style.zoom=String(windowZoom);if(panel==='node'&&cards.get(panelNode))cards.get(panelNode).style.zoom=String(windowZoom);$('eval-map-window-zoom-label').textContent=`${Math.round(windowZoom*100)}%`;};
  $('eval-map-window-zoom-out')?.addEventListener('click',()=>setWindowZoom(windowZoom-.1));
  $('eval-map-window-zoom-in')?.addEventListener('click',()=>setWindowZoom(windowZoom+.1));
  $('eval-map-window-zoom-reset')?.addEventListener('click',()=>setWindowZoom(1));
  let pan=null;
  viewport.addEventListener('pointerdown',event=>{if(event.target!==viewport && event.target!==canvas && event.target!==lines)return;pan={x:event.clientX,y:event.clientY,left:viewport.scrollLeft,top:viewport.scrollTop};viewport.setPointerCapture(event.pointerId);});
  viewport.addEventListener('pointermove',event=>{if(!pan)return;viewport.scrollLeft=pan.left-(event.clientX-pan.x);viewport.scrollTop=pan.top-(event.clientY-pan.y);});
  viewport.addEventListener('pointerup',()=>pan=null);viewport.addEventListener('pointercancel',()=>pan=null);
  channel?.addEventListener('message',event=>{
    const state=event.data;
    if(!state || state.from===windowId)return;
    if(state.caseId!==caseData.id){if(isPopout&&state.type==='caseChange'){const url=popupUrl(panel,panel==='node'?panelNode:null);url.searchParams.set('case_id',state.caseId);location.href=url.href;}return;}
    if(state.type==='request'){publish();return;}
    receiving=true;
    try{
      if(Number.isInteger(state.step) && state.step!==activeStep)setStep(state.step);
      if(state.selected?.id && (panel!=='node'||state.selected.id===panelNode)){
        const node=nodes.find(item=>item.id===state.selected.id);
        if(node)inspect(node,node.fields.find(field=>field[0]===state.selected.field));
      }
    }finally{receiving=false;}
  });
  $('eval-map-case').addEventListener('change',event=>channel?.postMessage({from:windowId,type:'caseChange',caseId:event.target.value}));
  window.addEventListener('keydown',event=>{if(event.key==='Escape')hideTooltip();if(!['INPUT','SELECT','TEXTAREA'].includes(document.activeElement?.tagName)&&['ArrowLeft','ArrowRight'].includes(event.key)){setStep(activeStep+(event.key==='ArrowRight'?1:-1));event.preventDefault();}});
  render();applyZoom();setStep(Number(params.get('step')||0));
  const initialNode=nodes.find(item=>item.id===(panel==='node'?panelNode:params.get('node')));
  if(initialNode)inspect(initialNode,initialNode.fields.find(field=>field[0]===params.get('field')));
  if(panel==='node'&&initialNode){for(const node of nodes)cards.get(node.id).hidden=node.id!==initialNode.id;}
  channel?.postMessage({from:windowId,type:'request',caseId:caseData.id});
})();
