(() => {
  const tableSearch = document.querySelector('#table-search');
  const rowSearchForm = document.querySelector('#row-search-form');
  const rowSearch = document.querySelector('#row-search');
  const columnSearch = document.querySelector('#column-search');
  const list = document.querySelector('#table-list');
  const count = document.querySelector('#table-count');
  const title = document.querySelector('#data-table-title');
  const summary = document.querySelector('#data-summary');
  const status = document.querySelector('#data-status');
  const columnStatus = document.querySelector('#data-column-status');
  const grid = document.querySelector('#data-grid');
  const gridScroll = document.querySelector('.data-grid-scroll');
  const pagination = document.querySelector('#data-pagination');
  const pageLabel = document.querySelector('#data-page-label');
  const previous = document.querySelector('#data-prev');
  const next = document.querySelector('#data-next');
  const refresh = document.querySelector('#data-refresh');
  const preview = document.querySelector('#data-cell-preview');
  const previewText = preview.querySelector('pre');
  const pageSize = 25;
  const columnWidths = new Map();
  const rowHeights = new Map();
  let tables = [];
  let selected = null;
  let page = 1;
  let searchTerm = '';
  let requestId = 0;
  let currentData = null;
  let previewTimer = null;

  function showTables() {
    const term = tableSearch.value.trim().toLowerCase();
    list.replaceChildren();
    const matches = tables.filter(name => name.toLowerCase().includes(term));
    for (const table of matches) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = `data-table-button${table === selected ? ' is-selected' : ''}`;
      button.textContent = table;
      button.setAttribute('aria-current', table === selected ? 'true' : 'false');
      button.addEventListener('click', () => selectTable(table));
      list.append(button);
    }
    if (!matches.length && tables.length) {
      const empty = document.createElement('p');
      empty.className = 'data-list-empty';
      empty.textContent = 'No matching tables.';
      list.append(empty);
    }
  }

  function cellText(value) {
    if (value === null) return 'NULL';
    if (typeof value === 'object') return JSON.stringify(value, null, 2);
    return String(value);
  }

  function hidePreview() {
    clearTimeout(previewTimer);
    preview.hidden = true;
  }

  function queueHidePreview() {
    clearTimeout(previewTimer);
    previewTimer = setTimeout(hidePreview, 120);
  }

  function showPreview(element, text) {
    if (element.scrollWidth <= element.clientWidth && element.scrollHeight <= element.clientHeight) return;
    clearTimeout(previewTimer);
    previewText.textContent = text;
    preview.hidden = false;
    const source = element.getBoundingClientRect();
    const box = preview.getBoundingClientRect();
    preview.style.left = `${Math.max(12, Math.min(source.left, innerWidth - box.width - 12))}px`;
    const below = source.bottom + 8;
    preview.style.top = `${below + box.height < innerHeight ? below : Math.max(12, source.top - box.height - 8)}px`;
  }

  function attachPreview(element, text) {
    element.tabIndex = 0;
    element.addEventListener('mouseenter', () => showPreview(element, text));
    element.addEventListener('focus', () => showPreview(element, text));
    element.addEventListener('mouseleave', queueHidePreview);
    element.addEventListener('blur', hidePreview);
  }

  function defaultWidth(column) {
    if (column === 'id' || column.endsWith('_id')) return 270;
    if (/body|content|cipher|embedding|hash|text/.test(column)) return 330;
    if (/title|name|url|question|answer/.test(column)) return 245;
    return 170;
  }

  function columnKey(column) { return `${selected}:${column}`; }

  function beginResize(handle, axis, getInitial, onMove) {
    handle.addEventListener('pointerdown', event => {
      event.preventDefault();
      handle.setPointerCapture(event.pointerId);
      handle.classList.add('is-resizing');
      const start = axis === 'x' ? event.clientX : event.clientY;
      const initial = getInitial();
      const move = movement => onMove(initial + (axis === 'x' ? movement.clientX : movement.clientY) - start);
      const stop = () => {
        handle.classList.remove('is-resizing');
        handle.removeEventListener('pointermove', move);
        handle.removeEventListener('pointerup', stop);
        handle.removeEventListener('pointercancel', stop);
      };
      handle.addEventListener('pointermove', move);
      handle.addEventListener('pointerup', stop);
      handle.addEventListener('pointercancel', stop);
    });
  }

  function renderGrid() {
    if (!currentData) return;
    hidePreview();
    const term = columnSearch.value.trim().toLowerCase();
    const columns = currentData.columns.filter(name => name.toLowerCase().includes(term));
    columnStatus.textContent = term ? `${columns.length} of ${currentData.columns.length} columns shown` : '';
    grid.replaceChildren();
    if (!columns.length || !currentData.rows.length) {
      grid.hidden = true;
      return;
    }

    const colgroup = document.createElement('colgroup');
    const rowNumberCol = document.createElement('col');
    rowNumberCol.style.width = '56px';
    colgroup.append(rowNumberCol);
    const widths = columns.map(column => columnWidths.get(columnKey(column)) || defaultWidth(column));
    const cols = columns.map((column, index) => {
      const col = document.createElement('col');
      col.style.width = `${widths[index]}px`;
      colgroup.append(col);
      return col;
    });
    const updateTableWidth = () => { grid.style.width = `${56 + widths.reduce((sum, width) => sum + width, 0)}px`; };
    updateTableWidth();

    const thead = document.createElement('thead');
    const heading = thead.insertRow();
    const rowNumberHeading = document.createElement('th');
    rowNumberHeading.scope = 'col';
    rowNumberHeading.textContent = '#';
    heading.append(rowNumberHeading);
    columns.forEach((column, index) => {
      const th = document.createElement('th');
      th.scope = 'col';
      th.textContent = column;
      const handle = document.createElement('button');
      handle.type = 'button';
      handle.className = 'data-column-resizer';
      handle.setAttribute('aria-label', `Resize ${column} column`);
      beginResize(handle, 'x', () => widths[index], width => {
        widths[index] = Math.max(100, Math.min(900, width));
        columnWidths.set(columnKey(column), widths[index]);
        cols[index].style.width = `${widths[index]}px`;
        updateTableWidth();
      });
      th.append(handle);
      heading.append(th);
    });

    const tbody = document.createElement('tbody');
    currentData.rows.forEach((row, index) => {
      const number = (page - 1) * pageSize + index + 1;
      const tr = tbody.insertRow();
      const height = rowHeights.get(number) || 56;
      tr.style.setProperty('--row-height', `${height}px`);
      tr.style.height = `${height}px`;
      const rowHeader = document.createElement('th');
      rowHeader.scope = 'row';
      rowHeader.textContent = String(number);
      const handle = document.createElement('button');
      handle.type = 'button';
      handle.className = 'data-row-resizer';
      handle.setAttribute('aria-label', `Resize row ${number}`);
      beginResize(handle, 'y', () => rowHeights.get(number) || 56, value => {
        const nextHeight = Math.max(44, Math.min(600, value));
        rowHeights.set(number, nextHeight);
        tr.style.setProperty('--row-height', `${nextHeight}px`);
        tr.style.height = `${nextHeight}px`;
      });
      rowHeader.append(handle);
      tr.append(rowHeader);
      for (const column of columns) {
        const td = tr.insertCell();
        const content = document.createElement('span');
        content.className = `data-cell-content${row[column] === null ? ' is-null' : ''}`;
        const text = cellText(row[column]);
        content.textContent = text;
        attachPreview(content, text);
        td.append(content);
      }
    });
    grid.append(colgroup, thead, tbody);
    grid.hidden = false;
  }

  function showRows(data) {
    currentData = data;
    const first = data.total ? (page - 1) * pageSize + 1 : 0;
    const last = Math.min(page * pageSize, data.total);
    const rowLabel = data.total === 1 ? 'row' : 'rows';
    summary.textContent = `${data.total.toLocaleString()} ${searchTerm ? 'matching ' : ''}${rowLabel} · showing ${first}–${last}`;
    status.textContent = data.total ? '' : (searchTerm ? 'No rows match your search.' : 'This table has no rows yet.');
    renderGrid();
    pagination.hidden = data.total <= pageSize;
    pageLabel.textContent = `Page ${page} of ${Math.ceil(data.total / pageSize)}`;
    previous.disabled = page === 1;
    next.disabled = page * pageSize >= data.total;
  }

  async function loadRows() {
    const currentRequest = ++requestId;
    currentData = null;
    hidePreview();
    status.textContent = `Loading ${selected}…`;
    grid.hidden = true;
    pagination.hidden = true;
    refresh.disabled = true;
    const params = new URLSearchParams({page, page_size: pageSize});
    if (searchTerm) params.set('search', searchTerm);
    try {
      const response = await fetch(`/api/dev/data/tables/${encodeURIComponent(selected)}?${params}`);
      if (!response.ok) throw new Error(`Could not load table (${response.status}).`);
      const data = await response.json();
      if (currentRequest !== requestId) return;
      showRows(data);
    } catch (error) {
      if (currentRequest !== requestId) return;
      status.textContent = error.message;
    } finally {
      if (currentRequest === requestId) refresh.disabled = false;
    }
  }

  function selectTable(table) {
    selected = table;
    page = 1;
    searchTerm = '';
    rowSearch.value = '';
    columnSearch.value = '';
    rowHeights.clear();
    title.textContent = table;
    summary.textContent = '';
    columnStatus.textContent = '';
    showTables();
    loadRows();
  }

  tableSearch.addEventListener('input', showTables);
  rowSearchForm.addEventListener('submit', event => {
    event.preventDefault();
    searchTerm = rowSearch.value.trim();
    page = 1;
    rowHeights.clear();
    loadRows();
  });
  columnSearch.addEventListener('input', renderGrid);
  previous.addEventListener('click', () => { page -= 1; loadRows(); });
  next.addEventListener('click', () => { page += 1; loadRows(); });
  refresh.addEventListener('click', loadRows);
  preview.addEventListener('mouseenter', () => clearTimeout(previewTimer));
  preview.addEventListener('mouseleave', hidePreview);
  gridScroll.addEventListener('scroll', hidePreview);
  window.addEventListener('keydown', event => { if (event.key === 'Escape') hidePreview(); });

  fetch('/api/dev/data/tables').then(response => {
    if (!response.ok) throw new Error(`Could not load tables (${response.status}).`);
    return response.json();
  }).then(data => {
    tables = data.tables;
    count.textContent = tables.length;
    showTables();
    if (tables.length) selectTable(tables[0]);
    else status.textContent = 'No public tables found.';
  }).catch(error => { status.textContent = error.message; });
})();
