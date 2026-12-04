/**
 * Reusable sortable, paginated table renderer with empty-state support.
 */

/**
 * Render a paginated table into a container element.
 * @param {HTMLElement} container
 * @param {{
 *   columns: Array<{ key: string, label: string, sortable?: boolean, render?: Function }>,
 *   rows: Array<Object>,
 *   sortKey?: string,
 *   sortDir?: 'asc'|'desc',
 *   onSort?: Function,
 *   page?: number,
 *   pageSize?: number,
 *   onPageChange?: Function,
 *   emptyMessage?: string,
 *   footerText?: string,
 *   selectable?: boolean,
 *   selectedIds?: Set<string>,
 *   onSelectChange?: Function,
 *   onRowClick?: Function
 * }} opts
 */
export function renderDataTable(container, opts) {
  const {
    columns,
    rows,
    sortKey = '',
    sortDir = 'desc',
    onSort,
    page = 1,
    pageSize = 10,
    onPageChange,
    emptyMessage = 'No records found.',
    footerText = '',
    selectable = false,
    selectedIds = new Set(),
    onSelectChange,
    onRowClick,
  } = opts;

  container.innerHTML = '';

  if (!rows.length) {
    const empty = document.createElement('div');
    empty.className = 'empty-state card';
    empty.innerHTML = `<div class="empty-state__icon">∅</div><p>${emptyMessage}</p>`;
    container.appendChild(empty);
    return;
  }

  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const pageRows = rows.slice(startIdx, startIdx + pageSize);

  const wrap = document.createElement('div');
  wrap.className = 'table-wrap';
  const table = document.createElement('table');
  table.className = 'table';

  const thead = document.createElement('thead');
  const headTr = document.createElement('tr');

  if (selectable) {
    const th = document.createElement('th');
    const allCb = document.createElement('input');
    allCb.type = 'checkbox';
    allCb.checked = pageRows.length > 0 && pageRows.every((r) => selectedIds.has(r.id));
    allCb.addEventListener('change', () => {
      pageRows.forEach((r) => {
        if (allCb.checked) selectedIds.add(r.id);
        else selectedIds.delete(r.id);
      });
      if (onSelectChange) onSelectChange(selectedIds);
    });
    th.appendChild(allCb);
    headTr.appendChild(th);
  }

  columns.forEach((col) => {
    const th = document.createElement('th');
    th.textContent = col.label;
    if (col.sortable && onSort) {
      th.className = 'is-sortable';
      if (sortKey === col.key) {
        th.textContent += sortDir === 'asc' ? ' ↑' : ' ↓';
      }
      th.addEventListener('click', () => onSort(col.key));
    }
    headTr.appendChild(th);
  });
  thead.appendChild(headTr);

  const tbody = document.createElement('tbody');
  pageRows.forEach((row) => {
    const tr = document.createElement('tr');
    if (onRowClick) {
      tr.style.cursor = 'pointer';
      tr.addEventListener('click', (e) => {
        if (e.target.closest('button, input, a')) return;
        onRowClick(row);
      });
    }

    if (selectable) {
      const td = document.createElement('td');
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = selectedIds.has(row.id);
      cb.addEventListener('change', () => {
        if (cb.checked) selectedIds.add(row.id);
        else selectedIds.delete(row.id);
        if (onSelectChange) onSelectChange(selectedIds);
      });
      td.appendChild(cb);
      tr.appendChild(td);
    }

    columns.forEach((col) => {
      const td = document.createElement('td');
      if (col.render) {
        const rendered = col.render(row);
        if (typeof rendered === 'string') td.textContent = rendered;
        else if (rendered instanceof Node) td.appendChild(rendered);
      } else {
        td.textContent = row[col.key] ?? '—';
      }
      tr.appendChild(td);
    });

    tbody.appendChild(tr);
  });

  table.append(thead, tbody);

  if (footerText) {
    const tfoot = document.createElement('tfoot');
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.colSpan = columns.length + (selectable ? 1 : 0);
    td.textContent = footerText;
    tr.appendChild(td);
    tfoot.appendChild(tr);
    table.appendChild(tfoot);
  }

  wrap.appendChild(table);
  container.appendChild(wrap);

  if (totalPages > 1 && onPageChange) {
    const pager = document.createElement('div');
    pager.className = 'flex items-center justify-between mt-4';
    const info = document.createElement('span');
    info.className = 'text-xs muted';
    info.textContent = `Showing ${startIdx + 1}–${Math.min(startIdx + pageSize, rows.length)} of ${rows.length}`;

    const btns = document.createElement('div');
    btns.className = 'flex gap-2';
    const prev = document.createElement('button');
    prev.type = 'button';
    prev.className = 'btn btn--secondary btn--sm';
    prev.textContent = 'Previous';
    prev.disabled = safePage <= 1;
    prev.addEventListener('click', () => onPageChange(safePage - 1));

    const next = document.createElement('button');
    next.type = 'button';
    next.className = 'btn btn--secondary btn--sm';
    next.textContent = 'Next';
    next.disabled = safePage >= totalPages;
    next.addEventListener('click', () => onPageChange(safePage + 1));

    btns.append(prev, next);
    pager.append(info, btns);
    container.appendChild(pager);
  }
}
