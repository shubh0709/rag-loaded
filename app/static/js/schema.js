(() => {
  const $ = selector => document.querySelector(selector);
  const toggle = $('#schema-toggle');
  const close = $('#schema-close');
  const view = $('#schema-view');
  const browser = $('#data-browser');
  const status = $('#schema-status');
  const content = $('#schema-content');
  const filter = $('#schema-filter');
  const mode = $('#schema-mode');
  const flowSelect = $('#schema-flow');
  const flowBar = $('#schema-flow-bar');
  const flowTitle = $('#schema-flow-title');
  const flowSummary = $('#schema-flow-summary');
  const flowPosition = $('#schema-flow-position');
  const flowPrevious = $('#schema-flow-prev');
  const flowNext = $('#schema-flow-next');
  const gestureHint = $('.schema-gesture-hint');
  const popoutButton = $('#schema-popout');
  const fullscreenButton = $('#schema-fullscreen');
  const isPopout = document.body.classList.contains('schema-popout');
  const panelOnly = new URLSearchParams(location.search).get('panel');
  const practiceMode = new URLSearchParams(location.search).get('practice') === '1';
  const inspectorShell = $('#schema-inspector-shell');
  const overviewPanel = $('#schema-overview-panel');
  const relationshipsPanel = $('#schema-relationships-panel');
  const layoutElement = $('.schema-layout');
  const count = $('#schema-count');
  const viewport = $('#schema-viewport');
  const canvas = $('#schema-canvas');
  const tableLayer = $('#schema-tables');
  const lines = $('#schema-lines');
  const details = $('#schema-details');
  const edgeList = $('#schema-edge-list');
  const tooltip = $('#schema-field-tooltip');
  const zoomLabel = $('#schema-zoom-label');
  const panelZoomTarget = panelOnly === 'inspector' ? details : panelOnly === 'overview' ? overviewPanel : panelOnly === 'relationships' ? relationshipsPanel : null;
  const svgNS = 'http://www.w3.org/2000/svg';
  const WIDTH = 318;
  const GAP = 64;
  const STAGES = [
    ['users', 'workspaces', 'memberships', 'sessions', 'notes'],
    ['oauth_attempts', 'connections'],
    ['jobs', 'import_runs', 'import_page_outcomes', 'imported_pages', 'sync_schedules', 'removed_pages'],
    ['document_versions', 'document_chunks'],
    ['conversations', 'conversation_turns', 'evaluation_captures'],
    ['schema_migrations'],
  ];
  let tables = [];
  let relations = [];
  let selectedTable = null;
  let selectedField = null;
  let hoveredField = null;
  let loaded = false;
  let zoom = 1;
  let panelZoom = 1;
  let positions = new Map();
  let selectedFlow = null;
  let stepIndex = 0;
  let focusPracticeOnLoad = practiceMode;
  const quizSeed = globalThis.crypto?.getRandomValues ? globalThis.crypto.getRandomValues(new Uint32Array(1))[0] : Date.now();
  const quizStates = new Map();
  const quizOrders = new Map();
  const quizOpenState = new Map();
  const quizGenerations = new Map();
  let applyingRemoteState = false;
  let pendingRemoteState = null;
  const stateChannel = typeof BroadcastChannel === 'function' ? new BroadcastChannel('rag-loaded-schema-explorer') : null;
  const layoutStorageKey = 'rag-loaded.schema-node-positions.v1';
  let manualPositions;
  try { manualPositions = JSON.parse(localStorage.getItem(layoutStorageKey) || '{}'); }
  catch { manualPositions = {}; }
  const layoutKey = () => mode.value === 'flow' && selectedFlow ? `flow:${selectedFlow.id}` : mode.value === 'focus' ? `focus:${selectedTable}` : 'all';
  const savePositions = () => { try { localStorage.setItem(layoutStorageKey, JSON.stringify(manualPositions)); } catch { /* Private browsing may disable storage. */ } };
  const publishState = () => {
    if (!loaded || applyingRemoteState || !stateChannel) return;
    stateChannel.postMessage({type: 'state', state: {mode: mode.value, table: selectedTable, field: selectedField,
      flow: selectedFlow?.id || null, step: stepIndex}});
  };

  function applyRemoteState(state) {
    if (!loaded) { pendingRemoteState = state; return; }
    applyingRemoteState = true;
    try {
      const flow = window.schemaFlows.find(item => item.id === state.flow && item.steps.every(step => tableByName(step.table)));
      if (flow) {
        flowSelect.value = flow.id;
        startFlow(flow);
        setStep(Math.max(0, Math.min(flow.steps.length - 1, Number(state.step) || 0)));
      } else {
        selectedFlow = null;
        flowSelect.value = '';
        flowBar.hidden = true;
        mode.querySelector('[value="flow"]').disabled = true;
        mode.value = state.mode === 'all' ? 'all' : 'focus';
        if (tableByName(state.table)) selectedTable = state.table;
        selectedField = state.field || null;
        renderDiagram(); renderDetails(); requestAnimationFrame(centerSelected);
      }
    } finally { applyingRemoteState = false; }
  }
  if (stateChannel) stateChannel.onmessage = event => {
    if (event.data?.type === 'request') publishState();
    else if (event.data?.type === 'state') applyRemoteState(event.data.state);
  };

  const el = (tag, className = '', value) => {
    const result = document.createElement(tag);
    if (className) result.className = className;
    if (value !== undefined) result.textContent = value;
    return result;
  };
  for (const category of [...new Set((window.schemaFlows || []).map(flow => flow.category))]) {
    const group = el('optgroup');
    group.label = category;
    for (const flow of window.schemaFlows.filter(item => item.category === category)) {
      const option = el('option', '', flow.title);
      option.value = flow.id;
      group.append(option);
    }
    flowSelect.append(group);
  }
  const svg = (tag, attributes = {}) => {
    const result = document.createElementNS(svgNS, tag);
    for (const [name, value] of Object.entries(attributes)) result.setAttribute(name, String(value));
    return result;
  };
  const notes = (table, field) => window.schemaNotes?.[table]?.fields?.[field];
  const tableByName = name => tables.find(table => table.name === name);
  const keys = (table, field) => table.constraints.filter(item => item.columns.includes(field)).map(item => item.kind === 'p' ? 'PK' : item.kind === 'u' ? 'UQ' : 'FK');
  const related = name => new Set(relations.filter(item => item.source === name || item.target === name).flatMap(item => [item.source, item.target]));
  const fieldId = (table, field) => `${table}.${field}`;

  function showTooltip(row, table, column) {
    const note = notes(table.name, column.name);
    tooltip.replaceChildren();
    tooltip.append(el('strong', '', `${table.name}.${column.name}`));
    tooltip.append(el('span', 'schema-tooltip-type', `${column.type}${keys(table, column.name).length ? ` · ${keys(table, column.name).join(', ')}` : ''}`));
    for (const [label, value] of [['Purpose', note?.[0]], ['Writes', note?.[1]], ['Reads', note?.[2]]]) {
      tooltip.append(el('b', '', label), el('p', '', value || 'No runtime note available.'));
    }
    tooltip.hidden = false;
    const source = row.getBoundingClientRect();
    const box = tooltip.getBoundingClientRect();
    const left = source.right + 14 + box.width <= innerWidth ? source.right + 14 : source.left - box.width - 14;
    tooltip.style.left = `${Math.max(12, left)}px`;
    tooltip.style.top = `${Math.max(12, Math.min(source.top, innerHeight - box.height - 12))}px`;
    hoveredField = fieldId(table.name, column.name);
    drawLines();
  }
  function hideTooltip() {
    tooltip.hidden = true;
    hoveredField = null;
    drawLines();
  }

  function createNode(table) {
    const card = el('section', 'schema-node');
    card.dataset.table = table.name;
    card.id = `schema-table-${table.name}`;
    const header = el('button', 'schema-node-header');
    header.type = 'button';
    header.append(el('span', 'schema-node-icon', '▦'), el('strong', '', table.name));
    if (selectedFlow) {
      const numbers = selectedFlow.steps.flatMap((step, index) => step.table === table.name ? [index + 1] : []);
      const badges = el('span', 'schema-flow-numbers');
      for (const number of numbers) badges.append(el('span', number === stepIndex + 1 ? 'is-current' : '', String(number)));
      header.append(badges);
    }
    let drag = null;
    let suppressClick = false;
    header.addEventListener('pointerdown', event => {
      if (event.button !== 0) return;
      const box = positions.get(table.name);
      if (!box) return;
      drag = {pointerId: event.pointerId, x: event.clientX, y: event.clientY, left: box.x, top: box.y, moved: false};
      header.setPointerCapture(event.pointerId);
    });
    header.addEventListener('pointermove', event => {
      if (!drag || event.pointerId !== drag.pointerId) return;
      const dx = (event.clientX - drag.x) / zoom;
      const dy = (event.clientY - drag.y) / zoom;
      if (Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true;
      if (!drag.moved) return;
      header.classList.add('is-dragging');
      const box = positions.get(table.name);
      box.x = Math.max(12, Math.round(drag.left + dx));
      box.y = Math.max(12, Math.round(drag.top + dy));
      card.style.left = `${box.x}px`;
      card.style.top = `${box.y}px`;
      canvas.style.width = `${Math.max(parseInt(canvas.style.width, 10), box.x + box.w + 80)}px`;
      canvas.style.height = `${Math.max(parseInt(canvas.style.height, 10), box.y + box.h + 80)}px`;
      drawLines();
    });
    const finishDrag = () => {
      if (!drag) return;
      if (drag.moved) {
        const box = positions.get(table.name);
        (manualPositions[layoutKey()] ||= {})[table.name] = {x: box.x, y: box.y};
        savePositions();
        suppressClick = true;
      }
      header.classList.remove('is-dragging');
      drag = null;
    };
    header.addEventListener('pointerup', finishDrag);
    header.addEventListener('pointercancel', finishDrag);
    header.addEventListener('click', event => {
      if (suppressClick) { event.preventDefault(); suppressClick = false; return; }
      select(table.name);
    });
    card.append(header);
    card.append(el('p', 'schema-node-summary', window.schemaNotes?.[table.name]?.summary || 'Public database table.'));
    const fields = el('div', 'schema-node-fields');
    for (const column of table.columns) {
      const row = el('button', 'schema-node-field');
      row.type = 'button';
      row.dataset.field = column.name;
      row.setAttribute('aria-label', `${table.name}.${column.name}, ${column.type}. Select for details.`);
      const badges = keys(table, column.name);
      if (selectedFlow) {
        const involved = selectedFlow.steps.filter(step => step.table === table.name);
        if (involved.some(step => Object.hasOwn(step.writes, column.name))) row.classList.add('is-flow-write');
        else if (involved.some(step => Object.hasOwn(step.reads, column.name))) row.classList.add('is-flow-read');
        const active = selectedFlow.steps[stepIndex];
        if (active.table === table.name && Object.hasOwn(active.writes, column.name)) row.classList.add('is-active-write');
        else if (active.table === table.name && Object.hasOwn(active.reads, column.name)) row.classList.add('is-active-read');
      }
      row.append(el('span', 'schema-field-name', column.name));
      row.append(el('span', 'schema-field-badges', badges.join(' ')));
      row.append(el('span', 'schema-field-type', column.type.replace('timestamp with time zone', 'timestamptz').replace('character varying', 'varchar')));
      if (selectedFlow) {
        const active = selectedFlow.steps[stepIndex];
        const changed = active.table === table.name ? active.writes[column.name] : null;
        const read = active.table === table.name ? active.reads[column.name] : undefined;
        const latestWrite = selectedFlow.steps.slice(0, stepIndex + 1).reverse().find(step => step.table === table.name && Object.hasOwn(step.writes, column.name))?.writes[column.name];
        const exampleText = changed ? `${String(changed[0])} → ${String(changed[1])}`
          : read !== undefined ? `reads ${String(read)}`
            : latestWrite ? `now ${String(latestWrite[1])}` : null;
        if (exampleText) {
          row.classList.add('has-example');
          if (!changed && read === undefined) row.classList.add('is-flow-state');
          const example = el('span', 'schema-node-example', exampleText);
          example.title = exampleText;
          row.append(example);
        }
      }
      row.addEventListener('mouseenter', () => showTooltip(row, table, column));
      row.addEventListener('focus', () => showTooltip(row, table, column));
      row.addEventListener('mouseleave', hideTooltip);
      row.addEventListener('blur', hideTooltip);
      row.addEventListener('click', () => select(table.name, column.name));
      fields.append(row);
    }
    card.append(fields);
    const footer = el('button', 'schema-node-footer', `${table.constraints.filter(item => item.kind === 'f').length} foreign keys  ·  ${table.indexes.length} indexes`);
    footer.type = 'button';
    footer.addEventListener('click', () => select(table.name));
    card.append(footer);
    return card;
  }

  function layoutFocus() {
    const parents = [...new Set(relations.filter(item => item.source === selectedTable && item.target !== selectedTable).map(item => item.target))];
    const children = [...new Set(relations.filter(item => item.target === selectedTable && item.source !== selectedTable).map(item => item.source))];
    const names = [parents, [selectedTable], children];
    const columns = names.map(group => group.map(name => tableByName(name)).filter(Boolean));
    const heights = columns.map(group => group.reduce((sum, table) => sum + (tableLayer.querySelector(`[data-table="${table.name}"]`)?.offsetHeight || 0) + 26, 0) - 26);
    const boardHeight = Math.max(700, ...heights.map(value => value + 100));
    const result = new Map();
    columns.forEach((group, stage) => {
      let y = Math.max(50, (boardHeight - heights[stage]) / 2);
      for (const table of group) {
        const node = tableLayer.querySelector(`[data-table="${table.name}"]`);
        result.set(table.name, {x: 20 + stage * (WIDTH + GAP), y, w: WIDTH, h: node.offsetHeight});
        y += node.offsetHeight + 26;
      }
    });
    return {positions: result, width: 3 * WIDTH + 2 * GAP + 40, height: boardHeight};
  }

  function layoutAll() {
    const result = new Map();
    let boardHeight = 700;
    STAGES.forEach((stage, stageIndex) => {
      let y = 80;
      for (const name of stage) {
        const node = tableLayer.querySelector(`[data-table="${name}"]`);
        if (!node) continue;
        result.set(name, {x: 60 + stageIndex * (WIDTH + 100), y, w: WIDTH, h: node.offsetHeight});
        y += node.offsetHeight + 36;
      }
      boardHeight = Math.max(boardHeight, y + 50);
    });
    let otherY = 80;
    for (const table of tables) if (!result.has(table.name)) {
      const node = tableLayer.querySelector(`[data-table="${table.name}"]`);
      result.set(table.name, {x: 60 + STAGES.length * (WIDTH + 100), y: otherY, w: WIDTH, h: node.offsetHeight});
      otherY += node.offsetHeight + 36;
    }
    return {positions: result, width: (STAGES.length + 1) * (WIDTH + 100) + 80, height: Math.max(boardHeight, otherY + 50)};
  }

  function layoutFlow() {
    const result = new Map();
    const names = [...new Set(selectedFlow.steps.map(step => step.table))].filter(tableByName);
    let height = 650;
    names.forEach((name, index) => {
      const card = tableLayer.querySelector(`[data-table="${name}"]`);
      const y = 90 + (index % 2) * 90;
      result.set(name, {x: 20 + index * (WIDTH + 68), y, w: WIDTH, h: card.offsetHeight});
      height = Math.max(height, y + card.offsetHeight + 90);
    });
    return {positions: result, width: Math.max(1100, names.length * (WIDTH + 68) + 20), height};
  }

  function renderDiagram() {
    hideTooltip();
    if (panelOnly) { positions = new Map(); return; }
    tableLayer.replaceChildren();
    const focus = mode.value === 'focus';
    const flowMode = mode.value === 'flow' && selectedFlow;
    const visible = flowMode ? new Set(selectedFlow.steps.map(step => step.table)) : focus ? related(selectedTable) : new Set(tables.map(table => table.name));
    visible.add(selectedTable);
    const shown = tables.filter(table => visible.has(table.name));
    for (const table of shown) tableLayer.append(createNode(table));
    const layout = flowMode ? layoutFlow() : focus ? layoutFocus() : layoutAll();
    const overrides = manualPositions[layoutKey()] || {};
    for (const [name, point] of Object.entries(overrides)) {
      const box = layout.positions.get(name);
      if (box && Number.isFinite(point.x) && Number.isFinite(point.y)) {
        box.x = Math.max(12, point.x);
        box.y = Math.max(12, point.y);
        layout.width = Math.max(layout.width, box.x + box.w + 80);
        layout.height = Math.max(layout.height, box.y + box.h + 80);
      }
    }
    positions = layout.positions;
    canvas.style.width = `${layout.width}px`;
    canvas.style.height = `${layout.height}px`;
    for (const [name, box] of positions) {
      const card = tableLayer.querySelector(`[data-table="${name}"]`);
      card.style.left = `${box.x}px`;
      card.style.top = `${box.y}px`;
      card.classList.toggle('is-selected', name === selectedTable);
      card.classList.toggle('is-flow-current', flowMode && name === selectedFlow.steps[stepIndex].table);
      if (flowMode) {
        const visits = selectedFlow.steps.flatMap((step, index) => step.table === name ? [index] : []);
        card.classList.toggle('is-flow-complete', visits.some(index => index < stepIndex) && name !== selectedFlow.steps[stepIndex].table);
        card.classList.toggle('is-flow-future', visits.every(index => index > stepIndex));
      }
    }
    count.textContent = flowMode ? `${selectedFlow.steps.length} steps · ${shown.length} tables` : `${shown.length} of ${tables.length} tables · ${relations.filter(item => visible.has(item.source) && visible.has(item.target) && (!focus || item.source === selectedTable || item.target === selectedTable)).length} relationships`;
    requestAnimationFrame(drawLines);
  }

  function anchor(tableName, fieldName, side) {
    const card = tableLayer.querySelector(`[data-table="${tableName}"]`);
    const row = [...card.querySelectorAll('.schema-node-field')].find(item => item.dataset.field === fieldName);
    const box = positions.get(tableName);
    return {x: side === 'left' ? box.x : box.x + box.w, y: box.y + (row?.offsetTop || 60) + (row?.offsetHeight || 26) / 2};
  }

  function drawLines() {
    if (!positions.size) return;
    const width = parseInt(canvas.style.width, 10);
    const height = parseInt(canvas.style.height, 10);
    lines.setAttribute('viewBox', `0 0 ${width} ${height}`);
    lines.setAttribute('width', width);
    lines.setAttribute('height', height);
    lines.replaceChildren();
    const defs = svg('defs');
    for (const [id, color] of [['normal', '#4d87a8'], ['active', '#eea55b'], ['flow', '#f4a74d']]) {
      const marker = svg('marker', {id: `schema-arrow-${id}`, markerWidth: 10, markerHeight: 10, refX: 8, refY: 5, orient: 'auto', markerUnits: 'userSpaceOnUse'});
      marker.append(svg('path', {d: 'M 1 1 L 9 5 L 1 9 Z', fill: color}));
      defs.append(marker);
    }
    lines.append(defs);
    if (mode.value === 'flow' && selectedFlow) {
      drawFlowLines();
      return;
    }
    for (const relation of relations) {
      if (mode.value === 'focus' && relation.source !== selectedTable && relation.target !== selectedTable) continue;
      if (!positions.has(relation.source) || !positions.has(relation.target)) continue;
      const source = positions.get(relation.source);
      const target = positions.get(relation.target);
      const sourceField = relation.columns[0];
      const targetField = relation.referenced_columns[0];
      const rightward = source.x < target.x;
      const sameColumn = source.x === target.x;
      const start = anchor(relation.source, sourceField, rightward || sameColumn ? 'right' : 'left');
      const end = anchor(relation.target, targetField, rightward || sameColumn ? 'left' : 'right');
      const active = hoveredField === fieldId(relation.source, sourceField) || hoveredField === fieldId(relation.target, targetField) || selectedField === sourceField && selectedTable === relation.source;
      let d;
      if (sameColumn) {
        const rail = Math.max(start.x, end.x) + 42;
        d = `M ${start.x} ${start.y} L ${rail} ${start.y} L ${rail} ${end.y} L ${end.x} ${end.y}`;
      } else {
        const control = Math.max(60, Math.abs(end.x - start.x) * .5);
        d = `M ${start.x} ${start.y} C ${start.x + (rightward ? control : -control)} ${start.y}, ${end.x + (rightward ? -control : control)} ${end.y}, ${end.x} ${end.y}`;
      }
      const path = svg('path', {d, class: `schema-edge-path${active ? ' is-active' : ''}`, 'marker-end': `url(#schema-arrow-${active ? 'active' : 'normal'})`});
      const title = svg('title');
      title.textContent = `${relation.source}.${relation.columns.join(', ')} → ${relation.target}.${relation.referenced_columns.join(', ')}`;
      path.append(title);
      lines.append(path);
    }
  }

  function drawFlowLines() {
    selectedFlow.steps.slice(0, -1).forEach((step, index) => {
      const next = selectedFlow.steps[index + 1];
      const source = positions.get(step.table);
      const target = positions.get(next.table);
      if (!source || !target) return;
      const sourceField = Object.keys(step.writes)[0] || Object.keys(step.reads)[0];
      const targetField = Object.keys(next.writes)[0] || Object.keys(next.reads)[0];
      const same = step.table === next.table;
      const rightward = source.x < target.x;
      const start = anchor(step.table, sourceField, same || rightward ? 'right' : 'left');
      const end = anchor(next.table, targetField, same ? 'right' : rightward ? 'left' : 'right');
      let d;
      if (same) {
        const rail = start.x + 54 + (index % 3) * 15;
        d = `M ${start.x} ${start.y} C ${rail} ${start.y - 45}, ${rail} ${end.y + 45}, ${end.x} ${end.y}`;
      } else {
        const bend = Math.max(60, Math.abs(end.x - start.x) * .5);
        d = `M ${start.x} ${start.y} C ${start.x + (rightward ? bend : -bend)} ${start.y}, ${end.x + (rightward ? -bend : bend)} ${end.y}, ${end.x} ${end.y}`;
      }
      const active = index === stepIndex || index + 1 === stepIndex;
      const path = svg('path', {d, class: `schema-flow-path${active ? ' is-active' : ''}`, 'marker-end': 'url(#schema-arrow-flow)'});
      const title = svg('title');
      title.textContent = `${index + 1}. ${step.table} → ${index + 2}. ${next.table}`;
      path.append(title);
      lines.append(path);
      if (!same) {
        const x = (start.x + end.x) / 2;
        const y = (start.y + end.y) / 2;
        lines.append(svg('circle', {cx: x, cy: y, r: 11, class: `schema-flow-arrow-label${active ? ' is-active' : ''}`}));
        const label = svg('text', {x, y: y + 4, 'text-anchor': 'middle', class: 'schema-flow-arrow-text'});
        label.textContent = String(index + 2);
        lines.append(label);
      }
    });
  }

  function renderGuideDiagram(diagram, index) {
    const figure = el('figure', `schema-guide-figure kind-${diagram.kind || 'sequence'}`);
    figure.append(el('figcaption', '', diagram.title));
    if (diagram.caption) figure.append(el('p', 'schema-guide-caption', diagram.caption));
    const scroll = el('div', 'schema-guide-graph-scroll');
    const graph = el('div', 'schema-guide-graph');
    const nodes = diagram.nodes || [];
    const trackWidth = Math.max(580, nodes.length * 220 + 40);
    graph.style.width = `${trackWidth}px`;
    graph.style.height = '360px';
    const edgeSvg = svg('svg', {viewBox: `0 0 ${trackWidth} 360`, width: trackWidth, height: 360, class: 'schema-guide-svg'});
    const markerId = `schema-guide-arrow-${selectedFlow.id}-${index}`;
    const defs = svg('defs');
    const marker = svg('marker', {id: markerId, markerWidth: 10, markerHeight: 10, refX: 8, refY: 5, orient: 'auto', markerUnits: 'userSpaceOnUse'});
    marker.append(svg('path', {d: 'M 1 1 L 9 5 L 1 9 Z', fill: '#75c6e8'}));
    defs.append(marker);
    edgeSvg.append(defs);
    const coordinates = new Map();
    nodes.forEach((item, position) => {
      const x = 26 + position * 220;
      const y = position % 2 ? 190 : 35;
      coordinates.set(item.id, {x, y});
      const card = el('div', 'schema-guide-node');
      card.style.left = `${x}px`;
      card.style.top = `${y}px`;
      card.title = `${item.label}: ${item.detail || ''}`;
      card.append(el('strong', '', item.label), el('span', '', item.detail || ''));
      graph.append(card);
    });
    for (const edge of diagram.edges || []) {
      const from = coordinates.get(edge.from);
      const to = coordinates.get(edge.to);
      if (!from || !to) continue;
      const rightward = from.x <= to.x;
      const x1 = from.x + (rightward ? 180 : 0);
      const x2 = to.x + (rightward ? 0 : 180);
      const y1 = from.y + 55;
      const y2 = to.y + 55;
      const bend = Math.max(45, Math.abs(x2 - x1) / 2);
      const path = svg('path', {d: `M ${x1} ${y1} C ${x1 + (rightward ? bend : -bend)} ${y1}, ${x2 + (rightward ? -bend : bend)} ${y2}, ${x2} ${y2}`,
        class: 'schema-guide-edge', 'marker-end': `url(#${markerId})`});
      const title = svg('title');
      title.textContent = edge.label || `${edge.from} → ${edge.to}`;
      path.append(title);
      edgeSvg.append(path);
      if (edge.label) {
        const x = (x1 + x2) / 2;
        const y = (y1 + y2) / 2 - 9;
        const label = svg('text', {x, y, 'text-anchor': 'middle', class: 'schema-guide-edge-label'});
        label.textContent = edge.label.length > 24 ? `${edge.label.slice(0, 21)}…` : edge.label;
        edgeSvg.append(label);
      }
    }
    graph.prepend(edgeSvg);
    scroll.append(graph);
    figure.append(scroll);
    return figure;
  }

  function renderDeepGuide(flow) {
    const guide = window.schemaFlowGuides?.[flow.id];
    if (!guide) return null;
    const wordCount = guide.sections.flatMap(section => section.paragraphs).join(' ').trim().split(/\s+/).length;
    const block = el('details', 'schema-flow-deep-guide');
    block.open = panelOnly === 'inspector';
    block.append(el('summary', '', `Detailed guide · ${wordCount.toLocaleString()} words · ${guide.diagrams.length} diagrams`));
    const diagramSlots = new Map([[1, 0], [3, 1]]);
    guide.sections.forEach((section, sectionIndex) => {
      const content = el('section', 'schema-guide-section');
      content.append(el('h3', '', section.heading));
      for (const paragraph of section.paragraphs) content.append(el('p', '', paragraph));
      block.append(content);
      const diagramIndex = diagramSlots.get(sectionIndex);
      if (diagramIndex !== undefined && guide.diagrams[diagramIndex]) block.append(renderGuideDiagram(guide.diagrams[diagramIndex], diagramIndex));
    });
    for (let index = 2; index < guide.diagrams.length; index++) block.append(renderGuideDiagram(guide.diagrams[index], index));
    return block;
  }

  function quizRandom(seed) {
    let state = seed >>> 0;
    return () => {
      state += 0x6D2B79F5;
      let value = state;
      value = Math.imul(value ^ value >>> 15, value | 1);
      value ^= value + Math.imul(value ^ value >>> 7, value | 61);
      return ((value ^ value >>> 14) >>> 0) / 4294967296;
    };
  }
  function quizHash(value) {
    let hash = 2166136261;
    for (const letter of value) hash = Math.imul(hash ^ letter.charCodeAt(0), 16777619);
    return hash >>> 0;
  }
  function shuffled(values, random) {
    const result = [...values];
    for (let index = result.length - 1; index > 0; index--) {
      const other = Math.floor(random() * (index + 1));
      [result[index], result[other]] = [result[other], result[index]];
    }
    return result;
  }
  function quizOrderFor(flowId, level, questions) {
    const key = `${flowId}:${level}`;
    if (quizOrders.has(key)) return quizOrders.get(key);
    const generation = quizGenerations.get(flowId) || 0;
    const base = `${quizSeed}:${flowId}:${level}:${generation}`;
    const targetRandom = quizRandom(quizHash(`${base}:targets`));
    const targets = shuffled(Array.from({length: questions.length}, (_, index) => index % 4), targetRandom);
    const orders = questions.map((question, index) => {
      const order = shuffled([0, 1, 2, 3], quizRandom(quizHash(`${base}:question:${index}`)));
      const oldPosition = order.indexOf(question.answer);
      [order[oldPosition], order[targets[index]]] = [order[targets[index]], order[oldPosition]];
      return order;
    });
    quizOrders.set(key, orders);
    return orders;
  }
  function quizStateFor(flowId) {
    if (!quizStates.has(flowId)) quizStates.set(flowId, Object.fromEntries(['basic', 'medium', 'hard'].map(level => [level, {answers: Array(window.schemaFlowQuizzes[flowId][level].length).fill(null), submitted: false}])));
    return quizStates.get(flowId);
  }
  function renderFlowQuiz(flow) {
    const questions = window.schemaFlowQuizzes?.[flow.id];
    if (!questions) return null;
    const state = quizStateFor(flow.id);
    const quiz = el('details', 'schema-flow-quiz');
    quiz.open = quizOpenState.get(flow.id) ?? (panelOnly === 'inspector' && practiceMode);
    quiz.addEventListener('toggle', () => quizOpenState.set(flow.id, quiz.open));
    const totalQuestions = ['basic', 'medium', 'hard'].reduce((sum, level) => sum + questions[level].length, 0);
    quiz.append(el('summary', '', `Practice MCQs · ${totalQuestions} questions`));
    quiz.append(el('p', 'schema-quiz-intro', 'Choose one option for each question in a level, then check that level. Answers stay hidden until you submit it.'));
    const progress = el('p', 'schema-quiz-progress');
    quiz.append(progress);
    const results = el('div', 'schema-quiz-results');
    results.hidden = true;
    quiz.append(results);
    const levels = [['basic', 'Basic'], ['medium', 'Medium'], ['hard', 'Hard']];
    const levelScore = level => state[level].answers.reduce((score, answer, index) => score + Number(answer === questions[level][index].answer), 0);
    const updateProgress = () => {
      const answered = levels.reduce((sum, [level]) => sum + state[level].answers.filter(answer => answer !== null).length, 0);
      const checked = levels.filter(([level]) => state[level].submitted);
      const correct = checked.reduce((sum, [level]) => sum + levelScore(level), 0);
      const checkedQuestions = checked.reduce((sum, [level]) => sum + questions[level].length, 0);
      progress.textContent = `${answered} of ${totalQuestions} answered · ${checked.length} of 3 levels checked${checked.length ? ` · ${correct} of ${checkedQuestions} correct so far` : ''}`;
      results.hidden = checked.length !== 3;
      if (checked.length === 3) {
        results.replaceChildren(el('h4', '', `Results · ${correct} / ${totalQuestions}`));
        results.append(el('p', '', levels.map(([level, label]) => `${label}: ${levelScore(level)} / ${questions[level].length}`).join(' · ')));
        const missed = totalQuestions - correct;
        results.append(el('p', '', missed ? `${missed} missed answer${missed === 1 ? '' : 's'}: review the explanations below each question.` : 'All answers are correct.'));
      }
    };
    for (const [level, label] of levels) {
      const groupState = state[level];
      const group = el('section', 'schema-quiz-level');
      group.append(el('h4', '', `${label} · ${questions[level].length} questions`));
      const orders = quizOrderFor(flow.id, level, questions[level]);
      let check;
      questions[level].forEach((question, questionIndex) => {
        const item = el('div', 'schema-quiz-question');
        item.append(el('h5', '', `${questionIndex + 1}. ${question.prompt}`));
        const options = el('div', 'schema-quiz-options');
        const buttons = [];
        for (const sourceIndex of orders[questionIndex]) {
          const button = el('button', 'schema-quiz-option', question.options[sourceIndex]);
          button.type = 'button';
          button.setAttribute('aria-pressed', String(groupState.answers[questionIndex] === sourceIndex));
          if (groupState.answers[questionIndex] === sourceIndex) button.classList.add('is-selected');
          if (groupState.submitted) {
            button.disabled = true;
            if (sourceIndex === question.answer) button.classList.add('is-correct');
            if (sourceIndex === groupState.answers[questionIndex] && sourceIndex !== question.answer) button.classList.add('is-incorrect');
          }
          button.addEventListener('click', () => {
            if (groupState.submitted) return;
            groupState.answers[questionIndex] = sourceIndex;
            for (const choice of buttons) {
              const selected = choice.sourceIndex === sourceIndex;
              choice.button.classList.toggle('is-selected', selected);
              choice.button.setAttribute('aria-pressed', String(selected));
            }
            check.disabled = groupState.answers.some(answer => answer === null);
            updateProgress();
          });
          buttons.push({button, sourceIndex});
          options.append(button);
        }
        item.append(options);
        if (groupState.submitted) {
          const correct = groupState.answers[questionIndex] === question.answer;
          const feedback = el('p', `schema-quiz-feedback ${correct ? 'is-correct' : 'is-incorrect'}`,
            `${correct ? 'Correct.' : `Incorrect. Correct answer: ${question.options[question.answer]}.`} ${question.explanation}`);
          feedback.setAttribute('role', 'status');
          item.append(feedback);
        }
        group.append(item);
      });
      check = el('button', 'button button--ghost schema-quiz-check', `Check these ${questions[level].length} answers`);
      check.type = 'button';
      check.disabled = groupState.submitted || groupState.answers.some(answer => answer === null);
      check.addEventListener('click', () => {
        groupState.submitted = true;
        quizOpenState.set(flow.id, true);
        const scroll = details.scrollTop;
        renderDetails();
        details.scrollTop = scroll;
      });
      group.append(check);
      if (groupState.submitted) group.append(el('strong', 'schema-quiz-level-score', `${levelScore(level)} / ${questions[level].length} correct`));
      quiz.append(group);
    }
    const restart = el('button', 'button button--ghost schema-quiz-restart', 'Restart practice');
    restart.type = 'button';
    restart.addEventListener('click', () => {
      quizStates.delete(flow.id);
      quizGenerations.set(flow.id, (quizGenerations.get(flow.id) || 0) + 1);
      for (const [level] of levels) quizOrders.delete(`${flow.id}:${level}`);
      quizOpenState.set(flow.id, true);
      const scroll = details.scrollTop;
      renderDetails();
      details.scrollTop = scroll;
    });
    quiz.append(restart);
    updateProgress();
    return quiz;
  }

  function renderFlowDetails() {
    details.replaceChildren();
    const step = selectedFlow.steps[stepIndex];
    details.append(el('span', 'schema-panel-eyebrow', `STEP ${stepIndex + 1} OF ${selectedFlow.steps.length}`));
    details.append(el('h2', '', step.table));
    details.append(el('span', 'schema-flow-action', `${step.action} · ${step.actor}`));
    details.append(el('p', 'schema-flow-explanation', step.explanation));
    if (step.inMemory) {
      const outside = el('div', 'schema-flow-outside-db');
      outside.append(el('strong', '', 'Outside the database'), el('p', '', step.inMemory));
      details.append(outside);
    }
    const examples = el('div', 'schema-flow-examples');
    if (Object.keys(step.reads).length) {
      examples.append(el('h3', '', 'Example values read'));
      for (const [field, value] of Object.entries(step.reads)) {
        const row = el('div', 'schema-flow-example-row');
        row.append(el('strong', '', field), el('code', '', String(value)));
        examples.append(row);
      }
    }
    if (Object.keys(step.writes).length) {
      examples.append(el('h3', '', 'Example field changes'));
      for (const [field, values] of Object.entries(step.writes)) {
        const row = el('div', 'schema-flow-change-row');
        row.append(el('strong', '', field));
        const valuesRow = el('div', 'schema-flow-change-values');
        valuesRow.append(el('code', '', String(values[0])), el('span', '', '→'), el('code', '', String(values[1])));
        row.append(valuesRow);
        examples.append(row);
      }
    } else examples.append(el('p', 'schema-panel-hint', Object.keys(step.reads).length ? 'This step reads data; it does not change a database row.' : 'No database row is read or changed at this step.'));
    details.append(examples);
    const state = new Map();
    for (const prior of selectedFlow.steps.slice(0, stepIndex + 1)) {
      for (const [field, values] of Object.entries(prior.writes)) state.set(`${prior.table}.${field}`, values[1]);
    }
    const ledger = el('details', 'schema-flow-state-ledger');
    ledger.open = panelOnly === 'inspector';
    ledger.append(el('summary', '', `Illustrative DB state after step ${stepIndex + 1} · ${state.size} fields`));
    if (state.size) for (const [field, value] of state) {
      const row = el('div', 'schema-flow-state-row');
      row.append(el('strong', '', field), el('code', '', String(value)));
      ledger.append(row);
    }
    else ledger.append(el('p', '', 'No database fields have changed in this flow so far.'));
    details.append(ledger);
    const quiz = renderFlowQuiz(selectedFlow);
    if (quiz) {
      details.append(quiz);
      if (focusPracticeOnLoad && panelOnly === 'inspector') {
        focusPracticeOnLoad = false;
        setTimeout(() => details.querySelector('.schema-flow-quiz')?.scrollIntoView({block: 'start'}), 200);
      }
    }
    if (selectedFlow.story) {
      const narrative = el('details', 'schema-flow-narrative');
      narrative.open = panelOnly === 'inspector';
      narrative.append(el('summary', '', 'Full flow explanation'));
      for (const [label, key] of [['What starts it', 'trigger'], ['What happens', 'process'], ['What you can observe', 'outcome'], ['Important boundaries', 'boundaries']]) {
        if (selectedFlow.story[key]) narrative.append(el('h4', '', label), el('p', '', selectedFlow.story[key]));
      }
      const expanded = window.schemaFlowExplanations?.[selectedFlow.id];
      if (expanded) {
        const sections = el('div', 'schema-flow-expanded');
        sections.append(el('h3', '', 'In depth'));
        for (const [label, key] of [['What it is', 'whatItIs'], ['What it does', 'whatItDoes'], ['What it does not do', 'whatItDoesNot'], ['How it plays out', 'howItPlaysOut']]) {
          sections.append(el('h4', '', label), el('p', '', expanded[key]));
        }
        narrative.append(sections);
      }
      details.append(narrative);
    }
    const guide = renderDeepGuide(selectedFlow);
    if (guide) details.append(guide);
    details.append(el('h3', '', 'Flow steps'));
    const list = el('div', 'schema-flow-step-list');
    selectedFlow.steps.forEach((item, index) => {
      const button = el('button', `schema-flow-step-button${index === stepIndex ? ' is-current' : ''}`);
      button.type = 'button';
      button.append(el('b', '', String(index + 1)), el('span', '', `${item.table} · ${item.action}`));
      button.addEventListener('click', () => setStep(index));
      list.append(button);
    });
    details.append(list);
  }

  function renderDetails() {
    if (mode.value === 'flow' && selectedFlow) { renderFlowDetails(); return; }
    details.replaceChildren();
    const table = tableByName(selectedTable);
    if (!table) return;
    details.append(el('span', 'schema-panel-eyebrow', 'TABLE INSPECTOR'));
    details.append(el('h2', '', table.name));
    details.append(el('p', 'schema-panel-summary', window.schemaNotes?.[table.name]?.summary || 'Public database table.'));
    if (selectedField) {
      const column = table.columns.find(item => item.name === selectedField);
      const note = notes(table.name, selectedField);
      if (column) {
        const block = el('section', 'schema-selected-field');
        block.append(el('span', 'schema-panel-eyebrow', 'SELECTED FIELD'));
        block.append(el('h3', '', column.name));
        block.append(el('p', 'schema-type', `${column.type} · ${column.nullable ? 'nullable' : 'required'}${column.default ? ` · default ${column.default}` : ''}`));
        for (const [label, value] of [['Purpose', note?.[0]], ['Writes', note?.[1]], ['Reads', note?.[2]]]) block.append(el('h4', '', label), el('p', '', value || 'No runtime note available.'));
        details.append(block);
      }
    } else details.append(el('p', 'schema-panel-hint', 'Hover a field for a quick explanation. Select it to pin that explanation here.'));
    const relatedEdges = relations.filter(item => item.source === table.name || item.target === table.name);
    details.append(el('h3', '', `Relationships · ${relatedEdges.length}`));
    for (const relation of relatedEdges) {
      const item = el('button', 'schema-panel-relation');
      item.type = 'button';
      item.textContent = `${relation.source}.${relation.columns.join(' + ')} → ${relation.target}.${relation.referenced_columns.join(' + ')}`;
      item.addEventListener('click', () => select(relation.source, relation.columns[0]));
      details.append(item);
    }
    details.append(el('h3', '', `Indexes · ${table.indexes.length}`));
    for (const index of table.indexes) {
      const item = el('details', 'schema-index');
      item.append(el('summary', '', index.name), el('code', '', index.definition));
      details.append(item);
    }
    details.append(el('h3', '', `Keys · ${table.constraints.length}`));
    for (const constraint of table.constraints) details.append(el('p', 'schema-definition', constraint.definition));
  }

  function renderRelationshipList() {
    edgeList.replaceChildren();
    for (const relation of relations) {
      const item = el('button', 'schema-list-edge', `${relation.source} (${relation.columns.join(', ')}) → ${relation.target} (${relation.referenced_columns.join(', ')})`);
      item.type = 'button';
      item.addEventListener('click', () => select(relation.source, relation.columns[0]));
      edgeList.append(item);
    }
  }

  function select(name, field = null) {
    if (!tableByName(name)) return;
    if (mode.value === 'flow' && selectedFlow) {
      let index = selectedFlow.steps.findIndex(step => step.table === name && field && (Object.hasOwn(step.writes, field) || Object.hasOwn(step.reads, field)));
      if (index < 0) index = selectedFlow.steps.findIndex(step => step.table === name);
      if (index >= 0) setStep(index);
      return;
    }
    const changed = name !== selectedTable;
    selectedTable = name;
    selectedField = field;
    renderDetails();
    if (mode.value === 'focus' && changed) {
      renderDiagram();
      requestAnimationFrame(centerSelected);
    } else {
      tableLayer.querySelectorAll('.schema-node').forEach(card => card.classList.toggle('is-selected', card.dataset.table === name));
      tableLayer.querySelectorAll('.schema-node-field').forEach(row => row.classList.toggle('is-selected', row.closest('.schema-node').dataset.table === name && row.dataset.field === field));
      drawLines();
    }
    publishState();
  }

  function centerSelected() {
    const box = positions.get(selectedTable);
    if (!box) return;
    viewport.scrollLeft = (box.x + box.w / 2) * zoom - viewport.clientWidth / 2;
    viewport.scrollTop = (box.y + box.h / 2) * zoom - viewport.clientHeight / 2;
  }

  function setZoom(value) {
    zoom = Math.max(.65, Math.min(1.35, value));
    canvas.style.zoom = zoom;
    zoomLabel.textContent = `${Math.round(zoom * 100)}%`;
  }
  function setPanelZoom(value) {
    if (!panelZoomTarget) return;
    panelZoom = Math.max(.7, Math.min(2, Math.round(value * 10) / 10));
    panelZoomTarget.style.zoom = panelZoom;
    if (panelOnly === 'inspector') {
      panelZoomTarget.style.minHeight = '0';
      panelZoomTarget.style.height = `${Math.max(180, (innerHeight - 82) / panelZoom)}px`;
    }
    $('#schema-panel-zoom-label').textContent = `${Math.round(panelZoom * 100)}%`;
    $('#schema-panel-zoom-out').disabled = panelZoom <= .7;
    $('#schema-panel-zoom-in').disabled = panelZoom >= 2;
  }
  function resetView() {
    setZoom(1);
    centerSelected();
  }
  function setStep(index) {
    if (!selectedFlow || index < 0 || index >= selectedFlow.steps.length) return;
    stepIndex = index;
    selectedTable = selectedFlow.steps[index].table;
    selectedField = Object.keys(selectedFlow.steps[index].writes)[0] || Object.keys(selectedFlow.steps[index].reads)[0] || null;
    flowPosition.textContent = `${index + 1} / ${selectedFlow.steps.length}`;
    flowPrevious.disabled = index === 0;
    flowNext.disabled = index === selectedFlow.steps.length - 1;
    renderDiagram();
    renderDetails();
    requestAnimationFrame(centerSelected);
    publishState();
  }
  function startFlow(flow) {
    selectedFlow = flow;
    flowBar.hidden = !flow;
    mode.querySelector('[value="flow"]').disabled = !flow;
    mode.value = flow ? 'flow' : 'focus';
    gestureHint.textContent = flow
      ? 'Follow numbered tables and amber arrows. Orange fields change, blue fields are read, and green values carry forward from earlier steps. Drag headers to arrange the flow.'
      : 'Drag a table header to arrange the diagram. Drag the background to pan. Hover or focus a field for its purpose, reads, and writes.';
    if (flow) {
      flowTitle.textContent = flow.title;
      flowSummary.textContent = flow.summary;
      setStep(0);
    } else if (loaded) {
      flowSelect.value = '';
      renderDiagram();
      renderDetails();
      requestAnimationFrame(centerSelected);
      publishState();
    }
  }
  async function open() {
    browser.hidden = true;
    view.hidden = false;
    toggle.setAttribute('aria-expanded', 'true');
    if (loaded) { requestAnimationFrame(drawLines); return; }
    try {
      const response = await fetch('/api/dev/data/schema');
      if (!response.ok) throw new Error(`Could not load schema (${response.status}).`);
      tables = (await response.json()).tables;
      relations = tables.flatMap(table => table.constraints.filter(item => item.kind === 'f' && item.target).map(item => ({source: table.name, target: item.target, columns: item.columns, referenced_columns: item.referenced_columns})));
      for (const option of flowSelect.querySelectorAll('option[value]:not([value=""])')) {
        const flow = window.schemaFlows.find(item => item.id === option.value);
        option.disabled = flow.steps.some(step => !tableByName(step.table));
      }
      loaded = true;
      status.hidden = true;
      content.hidden = false;
      renderRelationshipList();
      selectedTable = tableByName('connections') ? 'connections' : tables[0]?.name;
      const params = new URLSearchParams(location.search);
      if (tableByName(params.get('table'))) selectedTable = params.get('table');
      const initialFlow = window.schemaFlows.find(item => item.id === params.get('flow') && item.steps.every(step => tableByName(step.table)));
      if (initialFlow) {
        flowSelect.value = initialFlow.id;
        startFlow(initialFlow);
        const requestedStep = Number(params.get('step'));
        if (Number.isInteger(requestedStep) && requestedStep > 0) setStep(Math.min(requestedStep, initialFlow.steps.length - 1));
      } else if (selectedTable) {
        if (params.get('mode') === 'all') mode.value = 'all';
        renderDiagram(); renderDetails(); requestAnimationFrame(centerSelected);
      }
      else status.textContent = 'No public tables found.';
      if (pendingRemoteState) { const state = pendingRemoteState; pendingRemoteState = null; applyRemoteState(state); }
      stateChannel?.postMessage({type: 'request'});
    } catch (error) { status.textContent = error.message; }
  }
  toggle.addEventListener('click', open);
  close.addEventListener('click', () => {
    if (isPopout) { if (window.opener) window.close(); else location.href = '/data'; return; }
    hideTooltip(); view.hidden = true; browser.hidden = false; toggle.setAttribute('aria-expanded', 'false'); toggle.focus();
  });
  function popoutUrl(panel = null, practice = false) {
    const url = new URL('/data', location.origin);
    url.searchParams.set('popout', '1');
    if (panel) url.searchParams.set('panel', panel);
    if (practice) url.searchParams.set('practice', '1');
    if (selectedFlow) { url.searchParams.set('flow', selectedFlow.id); url.searchParams.set('step', String(stepIndex)); }
    else { url.searchParams.set('mode', mode.value); if (selectedTable) url.searchParams.set('table', selectedTable); }
    return url;
  }
  popoutButton.addEventListener('click', () => window.open(popoutUrl().href, '_blank', 'popup=yes,width=1600,height=1000,resizable=yes,scrollbars=yes'));
  const panelElements = {
    inspector: [inspectorShell, $('#schema-show-inspector')],
    overview: [overviewPanel, $('#schema-show-overview')],
    relationships: [relationshipsPanel, $('#schema-show-relationships')],
  };
  function setPanelVisible(panel, visible) {
    const [element, restoreButton] = panelElements[panel];
    element.hidden = !visible;
    restoreButton.hidden = visible;
    if (panel === 'inspector') layoutElement.classList.toggle('is-inspector-hidden', !visible);
  }
  function popoutPanel(panel, practice = false) {
    const width = panel === 'inspector' ? 1400 : 850;
    const popup = window.open(popoutUrl(panel, practice).href, '_blank', `popup=yes,width=${width},height=1000,resizable=yes,scrollbars=yes`);
    if (popup) setPanelVisible(panel, false);
  }
  for (const button of document.querySelectorAll('[data-panel-popout]')) button.addEventListener('click', () => popoutPanel(button.dataset.panelPopout));
  $('#schema-flow-explain').addEventListener('click', () => popoutPanel('inspector'));
  $('#schema-flow-practice').addEventListener('click', () => popoutPanel('inspector', true));
  for (const button of document.querySelectorAll('[data-panel-hide]')) button.addEventListener('click', () => setPanelVisible(button.dataset.panelHide, false));
  $('#schema-hide-inspector').addEventListener('click', () => setPanelVisible('inspector', false));
  for (const panel of Object.keys(panelElements)) panelElements[panel][1].addEventListener('click', () => setPanelVisible(panel, true));
  $('#schema-panel-window-close')?.addEventListener('click', () => { if (window.opener) window.close(); else location.href = '/data'; });
  if (panelZoomTarget) {
    $('#schema-panel-zoom-out').addEventListener('click', () => setPanelZoom(panelZoom - .1));
    $('#schema-panel-zoom-in').addEventListener('click', () => setPanelZoom(panelZoom + .1));
    $('#schema-panel-zoom-reset').addEventListener('click', () => setPanelZoom(1));
    window.addEventListener('resize', () => setPanelZoom(panelZoom));
    setPanelZoom(1);
  }
  fullscreenButton.addEventListener('click', async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await view.requestFullscreen();
    } catch {
      fullscreenButton.textContent = 'Full screen unavailable';
    }
  });
  document.addEventListener('fullscreenchange', () => { fullscreenButton.textContent = document.fullscreenElement ? 'Exit full screen' : 'Full screen'; });
  flowSelect.addEventListener('change', () => {
    const flow = window.schemaFlows.find(item => item.id === flowSelect.value) || null;
    if (loaded) startFlow(flow);
  });
  flowPrevious.addEventListener('click', () => setStep(stepIndex - 1));
  flowNext.addEventListener('click', () => setStep(stepIndex + 1));
  mode.addEventListener('change', () => {
    if (!loaded) return;
    if (mode.value !== 'flow' && selectedFlow) { selectedFlow = null; flowSelect.value = ''; flowBar.hidden = true; mode.querySelector('[value="flow"]').disabled = true; gestureHint.textContent = 'Drag a table header to arrange the diagram. Drag the background to pan. Hover or focus a field for its purpose, reads, and writes.'; }
    renderDiagram(); resetView(); renderDetails(); publishState();
  });
  filter.addEventListener('input', () => {
    const term = filter.value.trim().toLowerCase();
    if (!term) return;
    const match = tables.find(table => table.name.toLowerCase().includes(term) || table.columns.some(column => column.name.toLowerCase().includes(term)));
    if (match) {
      if (selectedFlow) startFlow(null);
      mode.value = 'focus';
      select(match.name, match.columns.find(column => column.name.toLowerCase().includes(term))?.name || null);
    }
  });
  $('#schema-zoom-out').addEventListener('click', () => setZoom(zoom - .1));
  $('#schema-zoom-in').addEventListener('click', () => setZoom(zoom + .1));
  $('#schema-fit').addEventListener('click', resetView);
  $('#schema-reset-layout').addEventListener('click', () => {
    delete manualPositions[layoutKey()];
    savePositions();
    renderDiagram();
    requestAnimationFrame(centerSelected);
  });
  let pan = null;
  viewport.addEventListener('pointerdown', event => {
    if (event.button !== 0 || event.target.closest('button, summary')) return;
    pan = {x: event.clientX, y: event.clientY, left: viewport.scrollLeft, top: viewport.scrollTop};
    viewport.setPointerCapture(event.pointerId);
    viewport.classList.add('is-panning');
  });
  viewport.addEventListener('pointermove', event => { if (pan) { viewport.scrollLeft = pan.left - (event.clientX - pan.x); viewport.scrollTop = pan.top - (event.clientY - pan.y); } });
  const endPan = () => { pan = null; viewport.classList.remove('is-panning'); };
  viewport.addEventListener('pointerup', endPan);
  viewport.addEventListener('pointercancel', endPan);
  window.addEventListener('keydown', event => { if (event.key === 'Escape') hideTooltip(); });
  if (isPopout) open();
})();
