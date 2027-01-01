/**
 * Trình duyệt tệp máy tính (Máy tính của tôi) — duyệt toàn bộ ổ đĩa,
 * tạo/đổi tên/xoá, sao chép/cắt/dán, kéo thả để upload lên Google Drive.
 * Chạy dưới dạng script cổ điển nên dùng chung state/helper với app.js.
 */
(() => {
  const $ = (id) => document.getElementById(id);

  const localView = $('localView');
  const localListBody = $('localListBody');
  const localTable = $('localTable');
  const localGrid = $('localGrid');
  const localSelectAll = $('localSelectAll');
  const localNewFolderBtn = $('localNewFolderBtn');
  const localPasteBtn = $('localPasteBtn');
  const localViewListBtn = $('localViewListBtn');
  const localViewGridBtn = $('localViewGridBtn');
  const localStatusText = $('localStatusText');
  const localClipboardText = $('localClipboardText');
  const localProgressText = $('localProgressText');
  const localContextMenu = $('localContextMenu');
  const localSidebarMenu = $('localSidebarMenu');
  const localDropZone = $('localDropZone');

  // Thanh địa chỉ + nút điều hướng dùng chung của topbar
  const breadcrumbsEl = $('breadcrumbs');
  const topBackBtn = $('navBackBtn');
  const topForwardBtn = $('navForwardBtn');
  const topUpBtn = $('navUpBtn');
  const topSearchInput = $('searchInput');

  if (!localView) return;

  state.localPath = '';
  state.localItems = [];
  state.localSelection = new Set();
  state.localHistory = [];
  state.localHistoryIndex = -1;
  state.localClipboard = null;
  state.localViewMode = localStorage.getItem('gdrive_local_view') || 'list';
  state.localSearchResults = null;
  state.localContextTarget = null;
  state.localRowEls = new Map();
  state.localCardEls = new Map();

  const EXT_ICONS = {
    image: '🖼️',
    video: '🎬',
    audio: '🎵',
    pdf: '📕',
    doc: '📘',
    docx: '📘',
    xls: '📗',
    xlsx: '📗',
    ppt: '📙',
    pptx: '📙',
    zip: '🗜️',
    rar: '🗜️',
    '7z': '🗜️',
    exe: '⚙️',
    msi: '⚙️',
    txt: '📄',
    md: '📄',
    json: '🧾',
    js: '🧾',
    ts: '🧾',
    html: '🌐',
    css: '🎨',
    mp3: '🎵',
    wav: '🎵',
    mp4: '🎬',
    webm: '🎬',
    m4v: '🎬',
    mov: '🎬',
    mkv: '🎬',
    avi: '🎬',
    wmv: '🎬',
    apk: '🤖'
  };

  function iconFor(item) {
    if (item.isDirectory) return '📁';
    return EXT_ICONS[item.ext] || '📄';
  }

  const IMAGE_EXT = new Set(['jpg', 'jpeg', 'jfif', 'png', 'gif', 'webp', 'bmp', 'avif', 'ico', 'svg']);
  const VIDEO_EXT = new Set(['mp4', 'webm', 'm4v', 'ogv', 'mov', 'mkv', 'avi', 'wmv']);
  const THUMB_PX = 96;
  const THUMB_CONCURRENCY = 6;

  // Cache data URL (path + thời gian sửa) và hàng đợi tải thumbnail có giới hạn song song
  const thumbCache = new Map();
  const thumbQueue = [];
  let thumbActive = 0;
  let thumbObserver = null;
  let thumbFallbackTimer = null;

  function iconSpan(item) {
    const span = document.createElement('span');
    span.className = 'local-row-icon';
    span.textContent = iconFor(item);
    return span;
  }

  function supportsThumbnail(item) {
    if (!item || item.isDirectory) return false;
    return IMAGE_EXT.has(item.ext) || VIDEO_EXT.has(item.ext);
  }

  function thumbKey(item) {
    return `${item.path}|${item.mtimeMs || 0}`;
  }

  function applyThumb(placeholder, item, dataUrl) {
    if (!placeholder.isConnected) return;
    if (!dataUrl) {
      placeholder.replaceWith(iconSpan(item));
      return;
    }
    const img = document.createElement('img');
    img.className = 'local-thumb';
    img.src = dataUrl;
    img.alt = '';
    img.draggable = false;
    img.decoding = 'async';
    placeholder.replaceWith(img);
  }

  function pumpThumbQueue() {
    while (thumbActive < THUMB_CONCURRENCY && thumbQueue.length) {
      const job = thumbQueue.shift();
      if (!job.placeholder.isConnected) continue;
      thumbActive++;
      window.api
        .localThumbnail(job.item.path, THUMB_PX)
        .then((dataUrl) => {
          thumbCache.set(job.key, dataUrl || null);
          applyThumb(job.placeholder, job.item, dataUrl);
        })
        .catch(() => {
          thumbCache.set(job.key, null);
          applyThumb(job.placeholder, job.item, null);
        })
        .finally(() => {
          thumbActive--;
          pumpThumbQueue();
        });
    }
  }

  function requestThumb(placeholder, item) {
    const key = thumbKey(item);
    if (thumbCache.has(key)) {
      applyThumb(placeholder, item, thumbCache.get(key));
      return;
    }
    thumbQueue.push({ key, item, placeholder });
    pumpThumbQueue();
  }

  // Placeholder nhẹ: chỉ xin thumbnail khi mục lọt vào khung nhìn
  function thumbnailPlaceholder(item) {
    const ph = document.createElement('span');
    ph.className = 'local-thumb local-thumb-ph';
    ph.__thumbItem = item;
    return ph;
  }

  function thumbObserverInstance() {
    if (thumbObserver) return thumbObserver;
    thumbObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const el = entry.target;
          thumbObserver.unobserve(el);
          if (el.__thumbItem && el.isConnected) requestThumb(el, el.__thumbItem);
        }
      },
      { root: localDropZone, rootMargin: '500px 0px' }
    );
    return thumbObserver;
  }

  function observeRemainingThumbs() {
    const observer = thumbObserverInstance();
    for (const ph of localDropZone.querySelectorAll('.local-thumb-ph')) {
      if (ph.__thumbItem) observer.observe(ph);
    }
  }
  // Nạp sẵn vài thumbnail đầu danh sách để có ảnh ngay sau khi mở thư mục
  function primeThumbs(count = 30) {
    let loaded = 0;
    for (const ph of localDropZone.querySelectorAll('.local-thumb-ph')) {
      if (loaded >= count) break;
      const item = ph.__thumbItem;
      ph.classList.remove('local-thumb-ph');
      if (item) {
        requestThumb(ph, item);
        loaded++;
      }
    }
  }


  window.addEventListener('resize', () => {
    if (!localView.classList.contains('hidden')) observeRemainingThumbs();
  });

  function visualFor(item) {
    return supportsThumbnail(item) ? thumbnailPlaceholder(item) : iconSpan(item);
  }

  function formatLocalDate(ms) {
    if (!ms) return '';
    try {
      return new Date(ms).toLocaleString('vi-VN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return '';
    }
  }

  function sortLocalItems(items) {
    return items.slice().sort((a, b) => {
      if (a.isDirectory !== b.isDirectory) return a.isDirectory ? -1 : 1;
      return a.name.localeCompare(b.name, 'vi', { sensitivity: 'base', numeric: true });
    });
  }

  function pathSegments(fullPath) {
    const parts = String(fullPath).split(/[\\/]+/).filter(Boolean);
    const segments = [];
    let acc = '';
    for (const part of parts) {
      if (!acc) {
        acc = part.endsWith(':') ? `${part}\\` : part;
      } else {
        acc = acc.endsWith('\\') || acc.endsWith('/') ? `${acc}${part}` : `${acc}/${part}`;
      }
      segments.push({ label: part, path: acc });
    }
    if (!segments.length) segments.push({ label: fullPath, path: fullPath });
    return segments;
  }

  function renderLocalBreadcrumbs() {
    breadcrumbsEl.textContent = '';
    const segments = pathSegments(state.localPath);
    segments.forEach((seg, index) => {
      const span = document.createElement('span');
      span.className = `crumb ${index === segments.length - 1 ? 'active' : ''}`;
      span.textContent = seg.label;
      span.title = seg.path;
      span.addEventListener('click', () => loadLocalDir(seg.path));
      breadcrumbsEl.appendChild(span);
      if (index < segments.length - 1) {
        const sep = document.createElement('span');
        sep.className = 'muted';
        sep.textContent = '/';
        breadcrumbsEl.appendChild(sep);
      }
    });
    updateTopbarNav();
    breadcrumbsEl.scrollLeft = breadcrumbsEl.scrollWidth;
  }

  function visibleLocalItems() {
    const items = state.localSearchResults || state.localItems;
    return sortLocalItems(items);
  }

  function updateSelectionUI() {
    for (const [path, refs] of state.localRowEls) {
      const selected = state.localSelection.has(path);
      refs.row.classList.toggle('selected', selected);
      if (refs.checkbox) refs.checkbox.checked = selected;
    }
    for (const [path, card] of state.localCardEls) {
      card.classList.toggle('selected', state.localSelection.has(path));
    }

    const items = visibleLocalItems();
    const selectedItems = items.filter((item) => state.localSelection.has(item.path));
    const folders = items.filter((item) => item.isDirectory).length;
    const totalSize = items.reduce((sum, item) => sum + (item.isDirectory ? 0 : item.size), 0);

    let status = `${items.length} mục • ${folders} thư mục • ${items.length - folders} tệp • ${formatBytes(totalSize)}`;
    if (selectedItems.length) {
      const selSize = selectedItems.reduce((sum, item) => sum + (item.isDirectory ? 0 : item.size), 0);
      status += ` • Đã chọn ${selectedItems.length} (${formatBytes(selSize)})`;
    }
    localStatusText.textContent = status;

    if (localSelectAll) {
      localSelectAll.checked = items.length > 0 && selectedItems.length === items.length;
      localSelectAll.indeterminate = selectedItems.length > 0 && selectedItems.length < items.length;
    }

    const clip = state.localClipboard;
    const driveClip = state.clipboard && state.clipboard.items.length ? state.clipboard : null;
    if (clip) {
      localClipboardText.textContent = `${clip.mode === 'cut' ? 'Cắt' : 'Sao chép'} ${clip.items.length} mục từ máy tính — Ctrl+V để dán`;
    } else if (driveClip) {
      localClipboardText.textContent = `${driveClip.mode === 'cut' ? 'Cắt' : 'Sao chép'} ${driveClip.items.length} mục từ Drive — Ctrl+V để tải về đây`;
    } else {
      localClipboardText.textContent = '';
    }
    localPasteBtn.disabled = !(clip || driveClip);
  }

  function selectItem(path, { additive = false, range = false } = {}) {
    const items = visibleLocalItems();
    if (range && state.localAnchorPath) {
      const from = items.findIndex((item) => item.path === state.localAnchorPath);
      const to = items.findIndex((item) => item.path === path);
      if (from >= 0 && to >= 0) {
        const [start, end] = from < to ? [from, to] : [to, from];
        for (let i = start; i <= end; i++) state.localSelection.add(items[i].path);
        updateSelectionUI();
        return;
      }
    }
    if (additive) {
      if (state.localSelection.has(path)) state.localSelection.delete(path);
      else state.localSelection.add(path);
    } else {
      state.localSelection.clear();
      state.localSelection.add(path);
    }
    state.localAnchorPath = path;
    updateSelectionUI();
  }

  function selectedLocalItems() {
    return visibleLocalItems().filter((item) => state.localSelection.has(item.path));
  }

  function makeRow(item) {
    const tr = document.createElement('tr');
    tr.dataset.path = item.path;
    tr.draggable = true;

    const tdCheck = document.createElement('td');
    tdCheck.className = 'col-check';
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = state.localSelection.has(item.path);
    checkbox.addEventListener('click', (e) => {
      e.stopPropagation();
      selectItem(item.path, { additive: true });
    });
    tdCheck.appendChild(checkbox);

    const tdName = document.createElement('td');
    const nameWrap = document.createElement('div');
    nameWrap.className = 'local-name-cell';
    const icon = visualFor(item);
    const nameText = document.createElement('span');
    nameText.className = 'local-name-text';
    nameText.textContent = item.name;
    nameWrap.append(icon, nameText);
    tdName.appendChild(nameWrap);

    const tdSize = document.createElement('td');
    tdSize.className = 'col-size';
    tdSize.textContent = item.isDirectory ? '—' : formatBytes(item.size);

    const tdDate = document.createElement('td');
    tdDate.className = 'col-date';
    tdDate.textContent = formatLocalDate(item.mtimeMs);

    tr.append(tdCheck, tdName, tdSize, tdDate);
    state.localRowEls.set(item.path, { row: tr, checkbox });

    if (state.localSelection.has(item.path)) tr.classList.add('selected');

    tr.addEventListener('click', (e) => {
      selectItem(item.path, { additive: e.ctrlKey || e.metaKey, range: e.shiftKey });
    });
    tr.addEventListener('dblclick', () => openLocalItem(item));
    tr.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      if (!state.localSelection.has(item.path)) selectItem(item.path);
      openLocalContextMenu(e.clientX, e.clientY);
    });
    tr.addEventListener('dragstart', (e) => {
      const paths = state.localSelection.has(item.path) ? [...state.localSelection] : [item.path];
      e.dataTransfer.setData('application/x-local-paths', JSON.stringify(paths));
      e.dataTransfer.setData('text/plain', paths.join('\n'));
      e.dataTransfer.effectAllowed = 'copyMove';
    });

    return tr;
  }

  function makeCard(item) {
    const card = document.createElement('div');
    card.className = 'grid-card';
    card.dataset.path = item.path;
    card.draggable = true;
    card.title = `${item.name}\n${item.isDirectory ? 'Thư mục' : formatBytes(item.size)}`;

    const top = document.createElement('div');
    top.className = 'grid-card-top';
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = state.localSelection.has(item.path);
    checkbox.addEventListener('click', (e) => e.stopPropagation());
    checkbox.addEventListener('change', () => {
      if (checkbox.checked) state.localSelection.add(item.path);
      else state.localSelection.delete(item.path);
      updateSelectionUI();
    });
    top.appendChild(checkbox);

    const icon = document.createElement('div');
    icon.className = 'grid-card-icon';
    if (supportsThumbnail(item)) {
      icon.classList.add('has-thumb');
      icon.appendChild(thumbnailPlaceholder(item));
    } else {
      icon.textContent = iconFor(item);
    }

    const name = document.createElement('div');
    name.className = 'grid-card-name';
    name.textContent = item.name;
    name.title = item.name;

    const meta = document.createElement('div');
    meta.className = 'grid-card-meta';
    meta.textContent = item.isDirectory ? 'Thư mục' : formatBytes(item.size);

    card.append(top, icon, name, meta);
    state.localCardEls.set(item.path, card);
    if (state.localSelection.has(item.path)) card.classList.add('selected');

    card.addEventListener('click', (e) => selectItem(item.path, { additive: e.ctrlKey || e.metaKey, range: e.shiftKey }));
    card.addEventListener('dblclick', () => openLocalItem(item));
    card.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      if (!state.localSelection.has(item.path)) selectItem(item.path);
      openLocalContextMenu(e.clientX, e.clientY);
    });
    card.addEventListener('dragstart', (e) => {
      const paths = state.localSelection.has(item.path) ? [...state.localSelection] : [item.path];
      e.dataTransfer.setData('application/x-local-paths', JSON.stringify(paths));
      e.dataTransfer.setData('text/plain', paths.join('\n'));
      e.dataTransfer.effectAllowed = 'copyMove';
    });

    return card;
  }

  function renderLocal() {
    thumbQueue.length = 0;
    thumbObserver?.disconnect();
    state.localRowEls.clear();
    state.localCardEls.clear();
    renderLocalBreadcrumbs();

    const items = visibleLocalItems();
    const isGrid = state.localViewMode === 'grid';
    localTable.classList.toggle('hidden', isGrid);
    localGrid.classList.toggle('hidden', !isGrid);
    localViewListBtn.classList.toggle('active', !isGrid);
    localViewGridBtn.classList.toggle('active', isGrid);

    localListBody.textContent = '';
    localGrid.textContent = '';

    if (!items.length) {
      const message = state.localSearchResults
        ? 'Không tìm thấy tệp/thư mục nào khớp từ khoá.'
        : 'Thư mục trống.';
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = 4;
      td.className = 'local-empty';
      td.textContent = message;
      tr.appendChild(td);
      localListBody.appendChild(tr);
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.style.gridColumn = '1 / -1';
      empty.textContent = message;
      localGrid.appendChild(empty);
      updateSelectionUI();
      updateTopbarNav();
      return;
    }

    if (isGrid) {
      const fragment = document.createDocumentFragment();
      for (const item of items) fragment.appendChild(makeCard(item));
      localGrid.appendChild(fragment);
    } else {
      const fragment = document.createDocumentFragment();
      for (const item of items) fragment.appendChild(makeRow(item));
      localListBody.appendChild(fragment);
    }
    updateSelectionUI();
    updateTopbarNav();
    primeThumbs(30);
    observeRemainingThumbs();
    // Lưới an toàn: nếu IntersectionObserver chưa báo (view vừa hiện), nạp thêm một lượt
    clearTimeout(thumbFallbackTimer);
    thumbFallbackTimer = setTimeout(() => {
      if (localView.classList.contains('hidden')) return;
      if (!localDropZone.querySelectorAll('img.local-thumb').length) primeThumbs(30);
    }, 400);
  }

  function updateTopbarNav() {
    topBackBtn.disabled = state.localHistoryIndex <= 0;
    topForwardBtn.disabled = state.localHistoryIndex >= state.localHistory.length - 1;
    topUpBtn.disabled = !state.localPath;
  }

  async function loadLocalDir(dirPath, { push = true, silent = false } = {}) {
    if (!dirPath) return;
    try {
      if (!silent) {
        localListBody.textContent = '';
        const loading = document.createElement('tr');
        const td = document.createElement('td');
        td.colSpan = 4;
        td.className = 'local-empty';
        td.textContent = 'Đang tải...';
        loading.appendChild(td);
        localListBody.appendChild(loading);
      }
      const items = await window.api.listLocalDir(dirPath);
      state.localPath = dirPath;
      state.localItems = items;
      state.localSearchResults = null;
      state.localSearch = '';
      state.localSelection.clear();
      topSearchInput.value = '';

      if (push) {
        state.localHistory = state.localHistory.slice(0, state.localHistoryIndex + 1);
        if (state.localHistory[state.localHistoryIndex] !== dirPath) {
          state.localHistory.push(dirPath);
          state.localHistoryIndex = state.localHistory.length - 1;
        }
      }
      renderLocal();
    } catch (err) {
      showToast(`Không mở được thư mục: ${err.message}`, 'error');
    }
  }

  function showLocalView() {
    const addrIcon = document.querySelector('.addr-icon');
    if (addrIcon) addrIcon.textContent = '💻';
    topSearchInput.placeholder = '🔍 Tìm trong thư mục này...';
    folderHeroEl.classList.add('hidden');
    sortBarEl.classList.add('hidden');
    tableWrapEl.classList.add('hidden');
    linkDownloadView.classList.add('hidden');
    localView.classList.remove('hidden');
    sideMyDriveBtn.classList.remove('active');
    openTrashBtn.classList.remove('active');
  }

  function openLocalBrowser(dirPath) {
    if (!dirPath) return;
    showLocalView();
    state.localHistory = [];
    state.localHistoryIndex = -1;
    loadLocalDir(dirPath);
  }

  async function openLocalItem(item) {
    if (item.isDirectory) {
      loadLocalDir(item.path);
      return;
    }
    try {
      const err = await window.api.openPath(item.path);
      if (err) showToast(`Không mở được: ${err}`, 'error');
    } catch (err) {
      showToast(`Không mở được: ${err.message}`, 'error');
    }
  }

  // ---- Hộp thoại nhỏ (Electron không hỗ trợ window.prompt) ----
  function localDialog({ title, message = '', input = false, value = '', placeholder = '', confirmText = 'OK', danger = false }) {
    return new Promise((resolve) => {
      const overlay = document.createElement('div');
      overlay.className = 'modal';
      const backdrop = document.createElement('div');
      backdrop.className = 'modal-backdrop';
      const card = document.createElement('div');
      card.className = 'modal-card modal-sm';

      const header = document.createElement('div');
      header.className = 'modal-header';
      const heading = document.createElement('h2');
      heading.textContent = title;
      header.appendChild(heading);

      const body = document.createElement('div');
      body.className = 'modal-body';
      if (message) {
        const p = document.createElement('p');
        p.style.margin = '0';
        p.style.lineHeight = '1.5';
        p.textContent = message;
        body.appendChild(p);
      }
      let inputEl = null;
      if (input) {
        inputEl = document.createElement('input');
        inputEl.type = 'text';
        inputEl.className = 'text-input';
        inputEl.value = value;
        inputEl.placeholder = placeholder;
        body.appendChild(inputEl);
      }

      const footer = document.createElement('div');
      footer.className = 'modal-footer';
      const cancelBtn = document.createElement('button');
      cancelBtn.className = 'btn btn-secondary';
      cancelBtn.textContent = 'Hủy';
      const okBtn = document.createElement('button');
      okBtn.className = danger ? 'btn btn-danger' : 'btn btn-primary';
      okBtn.textContent = confirmText;
      footer.append(cancelBtn, okBtn);

      card.append(header, body, footer);
      overlay.append(backdrop, card);
      document.body.appendChild(overlay);

      const finish = (result) => {
        document.removeEventListener('keydown', onKey, true);
        overlay.remove();
        resolve(result);
      };
      const onKey = (e) => {
        if (e.key === 'Escape') {
          e.stopPropagation();
          finish(null);
        } else if (e.key === 'Enter') {
          e.stopPropagation();
          finish(inputEl ? inputEl.value : true);
        }
      };
      cancelBtn.addEventListener('click', () => finish(null));
      backdrop.addEventListener('click', () => finish(null));
      okBtn.addEventListener('click', () => finish(inputEl ? inputEl.value : true));
      document.addEventListener('keydown', onKey, true);
      setTimeout(() => {
        if (inputEl) {
          inputEl.focus();
          inputEl.select();
        } else {
          okBtn.focus();
        }
      }, 30);
    });
  }

  // ---- Thao tác ----
  async function createLocalFolder() {
    if (!state.localPath) return;
    const name = await localDialog({
      title: 'Tạo thư mục mới',
      input: true,
      placeholder: 'Nhập tên thư mục...',
      confirmText: 'Tạo thư mục'
    });
    if (!name || !name.trim()) return;
    try {
      await window.api.createLocalFolder(state.localPath, name.trim());
      showToast(`Đã tạo thư mục "${name.trim()}".`, 'success');
      loadLocalDir(state.localPath, { push: false });
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function renameLocalSelection() {
    const selected = selectedLocalItems();
    if (selected.length !== 1) return showToast('Chọn đúng 1 mục để đổi tên.', 'error');
    const item = selected[0];
    const newName = await localDialog({
      title: 'Đổi tên',
      input: true,
      value: item.name,
      confirmText: 'Lưu tên mới'
    });
    if (!newName || !newName.trim() || newName.trim() === item.name) return;
    try {
      await window.api.renameLocal(item.path, newName.trim());
      showToast(`Đã đổi tên thành "${newName.trim()}".`, 'success');
      loadLocalDir(state.localPath, { push: false });
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function deleteLocalSelection() {
    const selected = selectedLocalItems();
    if (!selected.length) return;
    const label = selected.length === 1 ? `"${selected[0].name}"` : `${selected.length} mục`;
    const ok = await localDialog({
      title: 'Xoá vào Thùng rác',
      message: `${label} sẽ được chuyển vào Thùng rác của Windows (có thể khôi phục).`,
      confirmText: 'Xoá',
      danger: true
    });
    if (!ok) return;
    try {
      const res = await window.api.trashLocal(selected.map((item) => item.path));
      if (res.errors.length) showToast(`Đã xoá ${res.trashed} mục. Lỗi: ${res.errors.join('; ')}`, 'error');
      else showToast(`Đã chuyển ${res.trashed} mục vào Thùng rác.`, 'success');
      loadLocalDir(state.localPath, { push: false });
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  function copyLocalSelection(mode) {
    const selected = selectedLocalItems();
    if (!selected.length) return;
    state.clipboard = null; // clipboard máy tính thay thế clipboard Drive
    state.localClipboard = {
      mode,
      items: selected.map((item) => ({ path: item.path, name: item.name, isDirectory: item.isDirectory }))
    };
    showToast(`Đã ${mode === 'cut' ? 'cắt' : 'sao chép'} ${selected.length} mục.`, 'success');
    updateSelectionUI();
  }

  async function pasteLocalClipboard() {
    if (!state.localPath) return;

    // A) Clipboard đến từ Google Drive -> tải về thư mục đang mở
    const driveClip = state.clipboard;
    if (!state.localClipboard && driveClip && driveClip.items.length) {
      const trashSource = driveClip.mode === 'cut';
      localProgressText.textContent = 'Đang thêm vào hàng đợi tải về...';
      try {
        const count = await window.api.pasteDriveToLocal(driveClip.items, state.localPath, trashSource);
        state.clipboard = null;
        showToast(
          `Đang tải ${count} tệp từ Drive về "${state.localPath}"${trashSource ? ' — mục trên Drive sẽ vào Thùng rác sau khi tải xong' : ''}.`,
          'success'
        );
      } catch (err) {
        showToast(err.message, 'error');
      } finally {
        localProgressText.textContent = '';
        updateSelectionUI();
      }
      return;
    }

    // B) Clipboard máy tính -> copy/move trong máy
    const clip = state.localClipboard;
    if (!clip) return;
    localProgressText.textContent = `Đang ${clip.mode === 'cut' ? 'di chuyển' : 'sao chép'}...`;
    try {
      const paths = clip.items.map((item) => item.path);
      if (clip.mode === 'cut') {
        await window.api.moveLocal(paths, state.localPath);
        state.localClipboard = null;
      } else {
        await window.api.copyLocal(paths, state.localPath);
      }
      showToast(`Đã ${clip.mode === 'cut' ? 'di chuyển' : 'sao chép'} ${paths.length} mục.`, 'success');
      loadLocalDir(state.localPath, { push: false });
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      localProgressText.textContent = '';
      updateSelectionUI();
    }
  }

  let localMoveWatchTimer = null;

  function watchLocalMove() {
    if (localMoveWatchTimer) return;
    localMoveWatchTimer = setInterval(async () => {
      try {
        const snapshot = await window.api.getTransferState();
        const pending = (snapshot.tasks || []).some(
          (task) => task.deleteLocalOnSuccess && ['queued', 'active', 'paused'].includes(task.status)
        );
        if (!pending) {
          clearInterval(localMoveWatchTimer);
          localMoveWatchTimer = null;
          if (state.localPath && !localView.classList.contains('hidden')) {
            loadLocalDir(state.localPath, { push: false, silent: true });
          }
        }
      } catch {
        clearInterval(localMoveWatchTimer);
        localMoveWatchTimer = null;
      }
    }, 2500);
  }

  async function uploadLocalSelection(deleteLocal) {
    const selected = selectedLocalItems();
    if (!selected.length) return showToast('Chọn tệp/thư mục để tải lên Drive.', 'error');
    if (!state.loggedIn) return showToast('Vui lòng đăng nhập Google Drive trước.', 'error');

    const targetFolderId = currentFolderId() === 'trash' ? 'root' : currentFolderId();
    try {
      const count = await window.api.uploadPaths(
        selected.map((item) => item.path),
        targetFolderId,
        deleteLocal
      );
      if (deleteLocal) {
        showToast(`Đang chuyển ${count} tệp lên Drive — tệp local sẽ bị xoá sau khi upload xong.`, 'success');
        watchLocalMove();
      } else {
        showToast(`Đã thêm ${count} tệp vào hàng đợi upload lên Drive.`, 'success');
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function showLocalProperties() {
    const selected = selectedLocalItems();
    const targetPath = selected.length === 1 ? selected[0].path : selected.length === 0 ? state.localPath : null;
    if (!targetPath) return showToast('Chọn đúng 1 mục để xem thuộc tính.', 'error');
    try {
      const info = await window.api.statLocal(targetPath);
      const lines = [
        `Tên: ${info.name}`,
        `Đường dẫn: ${info.path}`,
        `Loại: ${info.isDirectory ? 'Thư mục' : info.ext ? `${info.ext.toUpperCase()} file` : 'Tệp'}`,
        `Kích thước: ${formatBytes(info.size)}`,
        `Cập nhật: ${formatLocalDate(info.mtimeMs)}`,
        `Tạo: ${formatLocalDate(info.birthtimeMs)}`
      ];
      await localDialog({ title: 'Thuộc tính', message: lines.join('\n'), confirmText: 'Đóng' });
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  // ---- Menu ngữ cảnh ----
  function openLocalContextMenu(x, y, { onEmptyArea = false } = {}) {
    const hasSelection = state.localSelection.size > 0;
    const hasClip = Boolean(
      (state.localClipboard && state.localClipboard.items.length) ||
        (state.clipboard && state.clipboard.items.length)
    );

    localContextMenu.querySelectorAll('[data-local-action]').forEach((btn) => {
      const action = btn.dataset.localAction;
      const isBackground = btn.hasAttribute('data-local-background');

      if (onEmptyArea) {
        // Menu nền (chuột phải vùng trống): Dán / Tạo thư mục / Làm mới / Chọn tất cả / Thuộc tính
        let show;
        if (action === 'paste') show = hasClip;
        else if (isBackground || action === 'properties') show = true;
        else show = false;
        btn.classList.toggle('hidden', !show);
        return;
      }

      if (action === 'paste') {
        btn.classList.toggle('hidden', !hasClip);
      } else if (isBackground) {
        btn.classList.toggle('hidden', true);
      } else if (['rename', 'properties'].includes(action)) {
        btn.classList.toggle('hidden', state.localSelection.size !== 1);
      } else {
        btn.classList.toggle('hidden', !hasSelection);
      }
    });

    // Ẩn các dấu phân cách thuộc nhóm thao tác trên mục khi ở menu nền
    localContextMenu.querySelectorAll('.ctx-sep').forEach((sep) => {
      if (onEmptyArea && sep.hasAttribute('data-local-only-selection')) sep.classList.add('hidden');
      else sep.classList.remove('hidden');
    });

    localContextMenu.classList.remove('hidden');
    const rect = localContextMenu.getBoundingClientRect();
    const left = Math.min(x, window.innerWidth - rect.width - 8);
    const top = Math.min(y, window.innerHeight - rect.height - 8);
    localContextMenu.style.left = `${Math.max(8, left)}px`;
    localContextMenu.style.top = `${Math.max(8, top)}px`;
  }

  function closeLocalContextMenu() {
    localContextMenu.classList.add('hidden');
  }

  localContextMenu.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-local-action]');
    if (!btn) return;
    const action = btn.dataset.localAction;
    closeLocalContextMenu();
    const selected = selectedLocalItems();
    if (action === 'open' && selected[0]) return openLocalItem(selected[0]);
    if (action === 'reveal' && selected[0]) return window.api.revealLocal(selected[0].path);
    if (action === 'upload') return uploadLocalSelection(false);
    if (action === 'moveToDrive') return uploadLocalSelection(true);
    if (action === 'copy') return copyLocalSelection('copy');
    if (action === 'cut') return copyLocalSelection('cut');
    if (action === 'paste') return pasteLocalClipboard();
    if (action === 'rename') return renameLocalSelection();
    if (action === 'delete') return deleteLocalSelection();
    if (action === 'newFolder') return createLocalFolder();
    if (action === 'refresh') {
      if (state.localPath) loadLocalDir(state.localPath, { push: false });
      return;
    }
    if (action === 'selectAll') {
      for (const item of visibleLocalItems()) state.localSelection.add(item.path);
      updateSelectionUI();
      return;
    }
    if (action === 'properties') return showLocalProperties();
  });

  document.addEventListener('click', (e) => {
    if (!localContextMenu.contains(e.target)) closeLocalContextMenu();
  });
  window.addEventListener('resize', closeLocalContextMenu);

  // ---- Điều hướng qua topbar ----
  function localNavActive() {
    return !localView.classList.contains('hidden');
  }

  function localGoBack() {
    if (state.localHistoryIndex > 0) {
      state.localHistoryIndex--;
      loadLocalDir(state.localHistory[state.localHistoryIndex], { push: false });
    }
  }

  function localGoForward() {
    if (state.localHistoryIndex < state.localHistory.length - 1) {
      state.localHistoryIndex++;
      loadLocalDir(state.localHistory[state.localHistoryIndex], { push: false });
    }
  }

  async function localGoUp() {
    if (!state.localPath) return;
    try {
      const parent = await window.api.localParent(state.localPath);
      if (parent && parent !== state.localPath) loadLocalDir(parent);
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  function localNav(action) {
    if (action === 'back') localGoBack();
    else if (action === 'forward') localGoForward();
    else if (action === 'up') localGoUp();
    else if (action === 'refresh' && state.localPath) loadLocalDir(state.localPath, { push: false });
  }

  let localSearchTimer = null;
  function localSearchInput(query) {
    clearTimeout(localSearchTimer);
    localSearchTimer = setTimeout(async () => {
      if (!query) {
        state.localSearchResults = null;
        renderLocal();
        return;
      }
      try {
        const found = await window.api.searchLocal(state.localPath, query);
        state.localSearchResults = found;
        renderLocal();
      } catch (err) {
        showToast(err.message, 'error');
      }
    }, 300);
  }

  window.localNavActive = localNavActive;
  window.refreshLocalClipboardUI = updateSelectionUI;
  window.watchLocalMove = watchLocalMove;
  window.localNav = localNav;
  window.localSearchInput = localSearchInput;
  window.renderLocalBreadcrumbs = renderLocalBreadcrumbs;

  localNewFolderBtn.addEventListener('click', createLocalFolder);
  localPasteBtn.addEventListener('click', pasteLocalClipboard);

  function setLocalViewMode(mode) {
    state.localViewMode = mode;
    localStorage.setItem('gdrive_local_view', mode);
    renderLocal();
  }
  localViewListBtn.addEventListener('click', () => setLocalViewMode('list'));
  localViewGridBtn.addEventListener('click', () => setLocalViewMode('grid'));

  localSelectAll.addEventListener('change', () => {
    state.localSelection.clear();
    if (localSelectAll.checked) {
      for (const item of visibleLocalItems()) state.localSelection.add(item.path);
    }
    updateSelectionUI();
  });

  // Chuột phải vùng trống (danh sách hoặc lưới) -> menu nền
  localDropZone.addEventListener('contextmenu', (e) => {
    if (e.target.closest('tr[data-path], .grid-card')) return;
    e.preventDefault();
    openLocalContextMenu(e.clientX, e.clientY, { onEmptyArea: true });
  });

  // Bỏ chọn khi bấm vùng trống
  localListBody.addEventListener('click', (e) => {
    if (e.target === localListBody) {
      state.localSelection.clear();
      updateSelectionUI();
    }
  });
  localGrid.addEventListener('click', (e) => {
    if (e.target === localGrid) {
      state.localSelection.clear();
      updateSelectionUI();
    }
  });

  // ---- Dán vào một thư mục cụ thể (dùng cho menu sidebar) ----
  async function pasteIntoLocalDir(dirPath) {
    const localClip = state.localClipboard;
    const driveClip = state.clipboard;
    try {
      if (localClip && localClip.items.length) {
        const paths = localClip.items.map((it) => it.path);
        if (localClip.mode === 'cut') {
          await window.api.moveLocal(paths, dirPath);
          state.localClipboard = null;
          showToast(`Đã di chuyển ${paths.length} mục vào "${dirPath}".`, 'success');
        } else {
          await window.api.copyLocal(paths, dirPath);
          showToast(`Đã sao chép ${paths.length} mục vào "${dirPath}".`, 'success');
        }
      } else if (driveClip && driveClip.items.length) {
        const trashSource = driveClip.mode === 'cut';
        const count = await window.api.pasteDriveToLocal(driveClip.items, dirPath, trashSource);
        state.clipboard = null;
        showToast(
          `Đang tải ${count} tệp từ Drive về "${dirPath}"${trashSource ? ' — mục trên Drive sẽ vào Thùng rác sau khi tải xong' : ''}.`,
          'success'
        );
      } else {
        return showToast('Clipboard trống — hãy Sao chép hoặc Cắt một mục trước.', 'error');
      }
      if (state.localPath === dirPath) loadLocalDir(dirPath, { push: false, silent: true });
      updateSelectionUI();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  // ---- Menu chuột phải cho mục sidebar Máy tính của tôi ----
  let sidebarMenuPath = '';

  function showLocalSidebarMenu(event, targetPath) {
    if (!localSidebarMenu || !targetPath) return;
    sidebarMenuPath = targetPath;
    const pasteBtn = localSidebarMenu.querySelector('[data-local-sidebar="paste"]');
    const hasClip = Boolean(
      (state.localClipboard && state.localClipboard.items.length) ||
        (state.clipboard && state.clipboard.items.length)
    );
    if (pasteBtn) pasteBtn.classList.toggle('hidden', !hasClip);

    localSidebarMenu.classList.remove('hidden');
    const rect = localSidebarMenu.getBoundingClientRect();
    const left = Math.min(event.clientX, window.innerWidth - rect.width - 8);
    const top = Math.min(event.clientY, window.innerHeight - rect.height - 8);
    localSidebarMenu.style.left = `${Math.max(8, left)}px`;
    localSidebarMenu.style.top = `${Math.max(8, top)}px`;
  }

  if (localSidebarMenu) {
    localSidebarMenu.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-local-sidebar]');
      if (!btn) return;
      const action = btn.dataset.localSidebar;
      const targetPath = sidebarMenuPath;
      localSidebarMenu.classList.add('hidden');
      if (!targetPath) return;
      if (action === 'open') return window.openLocalBrowser(targetPath);
      if (action === 'explorer') return window.api.openPath(targetPath);
      if (action === 'paste') return pasteIntoLocalDir(targetPath);
    });

    document.addEventListener('click', (e) => {
      if (!localSidebarMenu.contains(e.target)) localSidebarMenu.classList.add('hidden');
    });
    window.addEventListener('resize', () => localSidebarMenu.classList.add('hidden'));
  }

  window.showLocalSidebarMenu = showLocalSidebarMenu;

  // ---- Bàn phím ----
  document.addEventListener('keydown', (e) => {
    if (localView.classList.contains('hidden')) return;
    const tag = (e.target.tagName || '').toLowerCase();
    if (['input', 'textarea', 'select'].includes(tag)) return;

    const ctrl = e.ctrlKey || e.metaKey;

    if (ctrl && e.key.toLowerCase() === 'a') {
      e.preventDefault();
      for (const item of visibleLocalItems()) state.localSelection.add(item.path);
      updateSelectionUI();
    } else if (ctrl && e.key.toLowerCase() === 'c') {
      e.preventDefault();
      copyLocalSelection('copy');
    } else if (ctrl && e.key.toLowerCase() === 'x') {
      e.preventDefault();
      copyLocalSelection('cut');
    } else if (ctrl && e.key.toLowerCase() === 'v') {
      e.preventDefault();
      pasteLocalClipboard();
    } else if (e.key === 'Delete') {
      e.preventDefault();
      deleteLocalSelection();
    } else if (e.key === 'F2') {
      e.preventDefault();
      renameLocalSelection();
    } else if (e.key === 'F5') {
      e.preventDefault();
      if (state.localPath) loadLocalDir(state.localPath, { push: false });
    } else if (e.key === 'Backspace') {
      e.preventDefault();
      localGoUp();
    } else if (e.key === 'Enter') {
      const selected = selectedLocalItems();
      if (selected[0]) openLocalItem(selected[0]);
    }
  });

  // ---- Kéo thả lên Google Drive ----
  function readLocalPaths(dataTransfer) {
    try {
      const raw = dataTransfer.getData('application/x-local-paths');
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter((p) => typeof p === 'string') : [];
    } catch {
      return [];
    }
  }

  function attachDriveDropTarget(element, getFolderId) {
    if (!element) return;
    element.addEventListener('dragover', (e) => {
      if (!e.dataTransfer.types.includes('application/x-local-paths')) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
      element.classList.add('drop-target-active');
    });
    element.addEventListener('dragleave', (e) => {
      if (e.target === element) element.classList.remove('drop-target-active');
    });
    element.addEventListener('drop', async (e) => {
      const paths = readLocalPaths(e.dataTransfer);
      if (!paths.length) return;
      e.preventDefault();
      e.stopPropagation();
      element.classList.remove('drop-target-active');

      if (!state.loggedIn) return showToast('Vui lòng đăng nhập Google Drive trước.', 'error');
      const folderId = getFolderId();
      try {
        const count = await window.api.uploadPaths(paths, folderId, false);
        showToast(`Đã thêm ${count} tệp vào hàng đợi upload lên Drive.`, 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  }

  attachDriveDropTarget(tableWrapEl, () => (currentFolderId() === 'trash' ? 'root' : currentFolderId()));
  attachDriveDropTarget(sideMyDriveBtn, () => (currentFolderId() === 'trash' ? 'root' : currentFolderId()));

  // ---- Tiến trình copy/move từ main process ----
  window.api.onLocalProgress((data) => {
    if (!data) return;
    if (data.phase === 'start') {
      localProgressText.textContent = `${data.action === 'move' ? 'Đang di chuyển' : 'Đang sao chép'}...`;
    } else if (data.phase === 'file') {
      localProgressText.textContent = `${data.action === 'move' ? 'Đang di chuyển' : 'Đang sao chép'} — đã xong ${data.done} tệp${data.name ? `: ${data.name}` : ''}`;
    } else if (data.phase === 'done') {
      localProgressText.textContent = '';
    }
  });

  window.openLocalBrowser = openLocalBrowser;
})();
