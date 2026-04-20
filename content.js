(() => {
  if (window.__certfillAutoMonitorInstalled) return;
  window.__certfillAutoMonitorInstalled = true;

  const SESSION_KEY = 'certfillSession';
  const STATUS_ID = 'certfill-page-status';
  const STATUS_STYLE_ID = 'certfill-page-status-style';
  const PREVIEW_ID = 'certfill-certificate-preview';
  const TITLE_NEEDLE = 'ELEK KALIBRASYON SERTIFIKASI DEGERLENDIRME FORMU';
  const MEASUREMENT_COUNT_LABEL = 'SERTIFIKADA BELIRTILEN OLCUM SAYISI STANDARDA UYGUN MU?';
  const DEFAULT_EVALUATION_SELECTION = 'Aktif (Uygun)';
  const SUPPORTED_CERTIFICATE_TYPES = new Set(['TS ISO 3310-1', 'TS ISO 3310-2']);
  const MEASUREMENT_COUNT_HELP_ROWS = [
    { label: '125 mm - 25 mm', count: 'Ölçülebilen Tüm Göz Açıklıkları', factor: '', minMm: 25, maxMm: 125 },
    { label: '22,4 mm - 4 mm', count: '2x30', factor: '1,59', minMm: 4, maxMm: 22.4 },
    { label: '3,55 mm - 2,24 mm', count: '2x40', factor: '1,54', minMm: 2.24, maxMm: 3.55 },
    { label: '2 mm - 1,6 mm', count: '2x50', factor: '1,5', minMm: 1.6, maxMm: 2 },
    { label: '1,4 mm - 1 mm', count: '2x80', factor: '1,44', minMm: 1, maxMm: 1.4 },
    { label: '900 µm - 800 µm', count: '2x80', factor: '1,44', minMm: 0.8, maxMm: 0.9 },
    { label: '710 µm - 560 µm', count: '2x100', factor: '1,41', minMm: 0.56, maxMm: 0.71 },
    { label: '500 µm - 400 µm', count: '2x120', factor: '1,39', minMm: 0.4, maxMm: 0.5 },
    { label: '355 µm - 200 µm', count: '2x160', factor: '1,37', minMm: 0.2, maxMm: 0.355 },
    { label: '180 µm - 90 µm', count: '2x200', factor: '1,35', minMm: 0.09, maxMm: 0.18 },
    { label: '80 µm - 45 µm', count: '2x250', factor: '1,33', minMm: 0.045, maxMm: 0.08 },
    { label: '40 µm - 20 µm', count: '2x300', factor: '1,32', minMm: 0.02, maxMm: 0.04 }
  ];

  const DIRECT_ROW_ID_MAP_BY_TYPE = {
    'TS ISO 3310-1': [
      { inputs: ['txtxmaxgadegeri', 'txtxmaxgabelirsizligi', 'txtxmaxgatolerans'], result: 'swtxmaxgasonuc' },
      { inputs: ['txtxortgadegeri', 'txtxortgabelirsizligi', 'txtxortgatolerans'], result: 'swtxortgasonuc' },
      { inputs: ['txtxtelcapidegeri', 'txtxtelcapibelirsizligi', 'txtxtelcapitolerans'], result: 'swtxtelcapisonuc' },
      { inputs: ['txtxsapmadegeri', 'txtxsapmabelirsizligi', 'txtxsapmatolerans'], result: 'swtxsapmasonuc' },
      { inputs: ['txtymaxgadegeri', 'txtymaxgabelirsizligi', 'txtymaxgatolerans'], result: 'swtymaxgasonuc' },
      { inputs: ['txtyortgadegeri', 'txtyortgabelirsizligi', 'txtyortgatolerans'], result: 'swtyortgasonuc' },
      { inputs: ['txtytelcapidegeri', 'txtytelcapibelirsizligi', 'txtytelcapitolerans'], result: 'swtytelcapisonuc' },
      { inputs: ['txtysapmadegeri', 'txtysapmabelirsizligi', 'txtysapmatolerans'], result: 'swtysapmasonuc' }
    ],
    'TS ISO 3310-2': [
      { inputs: ['txtxmaxwdegeri', 'txtxmaxwbelirsizligi', 'txtxmaxwtolerans'], result: 'swtxmaxwsonuc' },
      { inputs: ['txtxminwdegeri', 'txtxminwbelirsizligi', 'txtxminwtolerans'], result: 'swtxminwsonuc' },
      { inputs: ['txtxmaxpdegeri', 'txtxmaxpbelirsizligi', 'txtxmaxptolerans'], result: 'swtxmaxpsonuc' },
      { inputs: ['txtxminpdegeri', 'txtxminpbelirsizligi', 'txtxminptolerans'], result: 'swtxminpsonuc' },
      { inputs: ['txtymaxwdegeri', 'txtymaxwbelirsizligi', 'txtymaxwtolerans'], result: 'swtymaxwsonuc' },
      { inputs: ['txtyminwdegeri', 'txtyminwbelirsizligi', 'txtyminwtolerans'], result: 'swtyminwsonuc' },
      { inputs: ['txtymaxpdegeri', 'txtymaxpbelirsizligi', 'txtymaxptolerans'], result: 'swtymaxpsonuc' },
      { inputs: ['txtyminpdegeri', 'txtyminpbelirsizligi', 'txtyminptolerans'], result: 'swtyminpsonuc' },
      { inputs: ['txtedegeri', 'txtebelirsizligi', 'txtetolerans'], result: 'swtesonuc' }
    ]
  };

  let cachedSession = null;
  let observer = null;
  let scheduledTimer = null;
  let interactionListenerAttached = false;
  let previewHideTimer = null;

  function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  function normalizeCertNo(value) {
    return String(value || '').toUpperCase().replace(/[^\dA-Z-]/g, '').trim();
  }

  function normText(value) {
    return String(value || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/ı/g, 'i')
      .replace(/İ/g, 'I')
      .replace(/\u00A0/g, ' ')
      .toUpperCase()
      .replace(/\s+/g, ' ')
      .trim();
  }

  function foldText(value) {
    return String(value || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/ı/g, 'i')
      .replace(/İ/g, 'I')
      .replace(/\u00A0/g, ' ');
  }

  function parseLocaleNumber(value) {
    const parsed = Number.parseFloat(String(value || '').replace(',', '.'));
    return Number.isNaN(parsed) ? null : parsed;
  }

  function visible(el) {
    if (!el || !(el instanceof Element)) return false;
    const style = getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') return false;
    if (el.hidden) return false;
    if (el.offsetParent !== null) return true;
    return style.position === 'fixed' || style.position === 'sticky';
  }

  function rectOf(el) {
    return el.getBoundingClientRect();
  }

  function uniqueElements(list) {
    return list.filter((el, index) => el && list.indexOf(el) === index);
  }

  function fireModelEvents(el) {
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    el.dispatchEvent(new Event('blur', { bubbles: true }));
  }

  function normalizedFieldValue(el) {
    if (!el) return '';
    const raw = String(el.value ?? '').trim();
    const inputType = (el.getAttribute('type') || '').toLowerCase();
    if (inputType === 'number') {
      const parsed = Number.parseFloat(raw.replace(',', '.'));
      if (Number.isNaN(parsed)) return raw;
      return parsed.toString();
    }
    return raw;
  }

  function normalizedExpectedValue(el, value) {
    const rawValue = String(value ?? '').trim();
    const inputType = (el?.getAttribute?.('type') || '').toLowerCase();
    if (inputType === 'number') {
      const parsed = Number.parseFloat(rawValue.replace(',', '.'));
      if (Number.isNaN(parsed)) return rawValue;
      return parsed.toString();
    }
    return rawValue;
  }

  function fillTextInput(el, value) {
    if (!el || el.disabled || el.readOnly) return false;
    const rawValue = String(value ?? '');
    const inputType = (el.getAttribute('type') || '').toLowerCase();
    const writeValue = inputType === 'number' ? rawValue.replace(',', '.') : rawValue;
    if (normalizedFieldValue(el) === normalizedExpectedValue(el, writeValue)) {
      return false;
    }
    const proto = Object.getPrototypeOf(el);
    const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
    if (setter) setter.call(el, writeValue);
    else el.value = writeValue;
    try { el.setAttribute('value', writeValue); } catch (e) {}
    fireModelEvents(el);
    return true;
  }

  function switchLikeSelector() {
    return [
      '[role="switch"]',
      '[aria-checked]',
      'input[type="checkbox"]',
      'input[type="radio"]',
      'button',
      'label',
      '.switch',
      '.toggle',
      '.slider',
      '.k-switch',
      '.ant-switch',
      '.mat-mdc-slide-toggle',
      '.mdc-switch',
      '.p-inputswitch'
    ].join(', ');
  }

  function fireClick(el) {
    if (!el) return;
    const rect = rectOf(el);
    const clientX = rect.left + Math.max(8, Math.min(rect.width - 8, rect.width / 2));
    const clientY = rect.top + rect.height / 2;
    const options = { bubbles: true, cancelable: true, clientX, clientY };
    try { el.dispatchEvent(new MouseEvent('mouseover', options)); } catch (e) {}
    try { el.dispatchEvent(new MouseEvent('mousedown', options)); } catch (e) {}
    try { el.dispatchEvent(new MouseEvent('mouseup', options)); } catch (e) {}
    try { el.click(); } catch (e) {
      try { el.dispatchEvent(new MouseEvent('click', options)); } catch (err) {}
    }
  }

  function dispatchKey(el, key) {
    if (!el) return;
    try { el.focus(); } catch (e) {}
    const isEnter = key === 'Enter';
    const options = {
      key,
      code: isEnter ? 'Enter' : 'Space',
      keyCode: isEnter ? 13 : 32,
      which: isEnter ? 13 : 32,
      bubbles: true,
      cancelable: true
    };
    try { el.dispatchEvent(new KeyboardEvent('keydown', options)); } catch (e) {}
    try { el.dispatchEvent(new KeyboardEvent('keyup', options)); } catch (e) {}
  }

  function candidateState(el) {
    if (!el) return { active: false, subject: null, wrapper: null };
    const subject = el.matches?.('[role="switch"], [aria-checked], input[type="checkbox"], input[type="radio"]')
      ? el
      : (el.querySelector?.('[role="switch"], [aria-checked], input[type="checkbox"], input[type="radio"]') || el);
    const wrapper = subject.closest?.('.k-switch, kendo-switch, label, button, [role="switch"]') || el;
    const classText = normText(`${subject.className || ''} ${wrapper.className || ''}`);
    const active = (
      subject.getAttribute?.('aria-checked') === 'true' ||
      ('checked' in subject && subject.checked === true) ||
      classText.includes('K-SWITCH-ON') ||
      classText.includes(' ACTIVE') ||
      classText.includes(' CHECKED') ||
      classText.includes(' SELECTED') ||
      classText.includes(' ON')
    );
    return { active, subject, wrapper };
  }

  function activateCandidate(el) {
    if (!el) return false;
    if (candidateState(el).active) return true;

    const state = candidateState(el);
    const attempts = uniqueElements([
      state.subject,
      state.wrapper,
      state.wrapper?.querySelector?.('[role="switch"], [aria-checked]'),
      state.subject?.parentElement,
      state.wrapper?.parentElement
    ]);

    for (const attempt of attempts) {
      if (!attempt) continue;
      dispatchKey(attempt, 'Enter');
      if (candidateState(el).active) return true;
      dispatchKey(attempt, ' ');
      if (candidateState(el).active) return true;
      fireClick(attempt);
      if (candidateState(el).active) return true;
    }

    return candidateState(el).active;
  }

  function ensureStatusStyle() {
    if (document.getElementById(STATUS_STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STATUS_STYLE_ID;
    style.textContent = `
      #${STATUS_ID}{
        margin-top:12px;
        margin-bottom:12px;
        padding:14px 16px;
        border-radius:12px;
        font-size:13px;
        line-height:1.35;
        font-weight:600;
      }
      #${STATUS_ID}.ok{
        color:#0f6b2d;
        background:#ebfff0;
        border:1px solid #7fd39a;
      }
      #${STATUS_ID}.err{
        color:#a32323;
        background:#fff0f0;
        border:1px solid #ef9a9a;
      }
      #${STATUS_ID} .certfill-line + .certfill-line{
        margin-top:4px;
      }
      .certfill-help-wrap{
        position:relative;
        display:inline-flex;
        flex-direction:column;
        align-items:flex-start;
      }
      .certfill-help-link{
        display:inline-block;
        color:inherit;
        font-weight:inherit;
        text-decoration:none;
        cursor:default;
        transition:none;
      }
      .certfill-help-link:hover{
        color:inherit;
      }
      .certfill-help-meta{
        display:block;
        margin-top:4px;
        color:#f97316;
        font-weight:700;
        font-size:inherit;
        line-height:1.4;
        cursor:pointer;
      }
      .certfill-inline-label{
        display:inline-flex !important;
        align-items:center;
        gap:12px;
        flex-wrap:wrap;
      }
      .certfill-preview-link{
        display:inline-block;
        color:#f97316;
        font-weight:700;
        text-decoration:none;
        cursor:pointer;
        transition:none;
        vertical-align:middle;
      }
      .certfill-preview-link:hover{
        color:#f97316;
      }
      .certfill-help-meta:hover + .certfill-help-card,
      .certfill-help-card:hover{
        opacity:1;
        visibility:visible;
        transform:translateY(0);
      }
      .certfill-help-card{
        position:absolute;
        top:calc(100% + 10px);
        left:0;
        z-index:9999;
        width:min(540px, 80vw);
        padding:14px 16px;
        border-radius:14px;
        border:1px solid #c7d5ee;
        background:#f7fbff;
        box-shadow:0 18px 40px rgba(17, 37, 74, 0.18);
        opacity:0;
        visibility:hidden;
        transform:translateY(6px);
        transition:opacity .16s ease, transform .16s ease, visibility .16s ease;
      }
      .certfill-help-card p{
        margin:0 0 8px;
        font-size:13px;
        color:#31445e;
      }
      .certfill-help-card table{
        width:100%;
        border-collapse:collapse;
        font-size:13px;
      }
      .certfill-help-card th,
      .certfill-help-card td{
        padding:7px 8px;
        border:1px solid #d7e2f3;
        text-align:left;
      }
      .certfill-help-card th{
        background:#d8e4f7;
        color:#1f3155;
      }
      .certfill-help-card td{
        background:#eef4fd;
        color:#243349;
      }
      #${PREVIEW_ID}{
        position:fixed;
        z-index:2147483647;
        width:520px;
        height:680px;
        background:#fff;
        border:1px solid #cfd8ea;
        border-radius:14px;
        box-shadow:0 24px 60px rgba(17, 37, 74, 0.24);
        overflow:hidden;
        display:none;
        pointer-events:auto;
      }
      #${PREVIEW_ID}.visible{
        display:flex;
        flex-direction:column;
      }
      #${PREVIEW_ID} .certfill-preview-head{
        padding:10px 14px;
        font-size:13px;
        font-weight:700;
        color:#17325b;
        background:#edf4ff;
        border-bottom:1px solid #d7e2f3;
      }
      #${PREVIEW_ID} .certfill-preview-body{
        flex:1;
        min-height:0;
        background:#f7f9fd;
      }
      #${PREVIEW_ID} .certfill-preview-info{
        padding:16px;
        font-size:13px;
        line-height:1.5;
        color:#4a5f80;
      }
      #${PREVIEW_ID} iframe{
        width:100%;
        height:100%;
        border:0;
        background:#fff;
      }
      .certfill-help-card tbody tr.certfill-measurement-match td,
      .hover-card tbody tr.certfill-measurement-match td{
        background:#dff4e4 !important;
        color:#0e5c2e !important;
        font-weight:700;
        border-color:#8fce9b;
      }
    `;
    document.head.appendChild(style);
  }

  function getStatusElement(context) {
    ensureStatusStyle();
    const root = context?.root || document.body;
    let status = root.querySelector(`#${STATUS_ID}`);
    const sectionHeading = Array.from(root.querySelectorAll('h1, h2, h3, h4, h5, h6, legend, label, span, div, p, strong'))
      .find(el => visible(el) && normText(el.innerText || el.textContent || '') === 'SERTIFIKA DEGERLENDIRME');
    const actionButton = Array.from(root.querySelectorAll('button, .btn, input[type="button"], input[type="submit"]'))
      .find(el => {
        const text = normText(el.innerText || el.textContent || el.value || '');
        return text === 'KAYDET' || text === 'VAZGEC';
      });
    const footer = actionButton?.closest?.('.modal-footer, .k-window-actions, .dialog-footer, .form-actions, div, footer') ||
      root.querySelector('.modal-footer, .k-window-actions, .dialog-footer, .form-actions');
    if (!status) {
      status = document.createElement('div');
      status.id = STATUS_ID;
    }
    if (sectionHeading?.parentElement && status.previousElementSibling !== sectionHeading) {
      sectionHeading.insertAdjacentElement('afterend', status);
    } else if (footer?.parentElement && status.previousElementSibling !== footer) {
      footer.insertAdjacentElement('beforebegin', status);
    } else if (!status.parentElement && context?.titleEl?.parentElement) {
      context.titleEl.insertAdjacentElement('afterend', status);
    } else if (!status.parentElement) {
      root.prepend(status);
    }
    return status;
  }

  function formatMeasurementOpening(value) {
    const openingValue = typeof value === 'number' ? value : parseLocaleNumber(value);
    if (openingValue === null) return '';

    const mmText = Number(openingValue).toFixed(5).replace(/0+$/, '').replace(/\.$/, '').replace('.', ',');
    if (openingValue < 1) {
      const micronValue = openingValue * 1000;
      const micronText = Number(micronValue).toFixed(3).replace(/0+$/, '').replace(/\.$/, '').replace('.', ',');
      return `${mmText} mm (${micronText} µm)`;
    }
    return `${mmText} mm`;
  }

  function formatMeasurementHelpMeta(data) {
    if (!data) return '';
    const parts = [];
    const deviceCode = String(data.deviceCode || '').trim();
    const deviceType = String(data.certificateType || '').trim();
    const openingText = formatMeasurementOpening(data.nominalOpeningMm);
    if (deviceCode) parts.push(`Cihaz Kodu: ${deviceCode}`);
    if (deviceType) parts.push(deviceType);
    if (openingText) parts.push(`Göz açıklığı: ${openingText}`);
    return parts.join(' | ');
  }

  function buildMeasurementHelpWrap(data) {
    const wrap = document.createElement('span');
    wrap.className = 'certfill-help-wrap';
    wrap.dataset.certfillHelp = '1';

    const link = document.createElement('span');
    link.className = 'certfill-help-link';
    link.textContent = 'Sertifikada belirtilen ölçüm sayısı standarda uygun mu?';

    const meta = document.createElement('span');
    meta.className = 'certfill-help-meta';
    meta.textContent = formatMeasurementHelpMeta(data);
    meta.style.display = meta.textContent ? 'block' : 'none';

    const card = document.createElement('span');
    card.className = 'certfill-help-card';
    card.setAttribute('role', 'tooltip');

    const intro = document.createElement('p');
    intro.innerHTML = 'Elekler için kalibrasyon sırasında alınması gereken<br>minimum ölçüm sayıları tablosu';
    card.appendChild(intro);

    const table = document.createElement('table');
    const thead = document.createElement('thead');
    const headRow = document.createElement('tr');
    ['Nominal Göz Açıklığı', 'Kalibrasyon İşleminde Ölçüm Adedi', 'K Faktörü'].forEach(text => {
      const th = document.createElement('th');
      th.textContent = text;
      headRow.appendChild(th);
    });
    thead.appendChild(headRow);
    table.appendChild(thead);

    const tbody = document.createElement('tbody');
    MEASUREMENT_COUNT_HELP_ROWS.forEach(row => {
      const tr = document.createElement('tr');
      tr.dataset.minMm = String(row.minMm);
      tr.dataset.maxMm = String(row.maxMm);
      [row.label, row.count, row.factor].forEach(cellText => {
        const td = document.createElement('td');
        td.textContent = cellText;
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    card.appendChild(table);

    wrap.append(link, meta, card);
    return wrap;
  }

  function updateMeasurementHelpMeta(context, data) {
    const root = context?.root || document.body;
    const meta = root?.querySelector?.('.certfill-help-wrap .certfill-help-meta');
    if (!meta) return;
    const text = formatMeasurementHelpMeta(data);
    meta.textContent = text;
    meta.style.display = text ? 'block' : 'none';
  }

  function parseHelpRowRangeMm(row) {
    const minFromData = parseLocaleNumber(row?.dataset?.minMm);
    const maxFromData = parseLocaleNumber(row?.dataset?.maxMm);
    if (minFromData !== null && maxFromData !== null) {
      return { minMm: Math.min(minFromData, maxFromData), maxMm: Math.max(minFromData, maxFromData) };
    }

    const label = row?.querySelector?.('td')?.textContent || '';
    const match = foldText(label).match(/([0-9]+(?:[.,][0-9]+)?)\s*(mm|um)?\s*-\s*([0-9]+(?:[.,][0-9]+)?)\s*(mm|um)?/i);
    if (!match) return null;

    const leftUnit = (match[2] || match[4] || 'mm').toLowerCase();
    const rightUnit = (match[4] || match[2] || 'mm').toLowerCase();
    const leftValue = parseLocaleNumber(match[1]);
    const rightValue = parseLocaleNumber(match[3]);
    if (leftValue === null || rightValue === null) return null;

    const leftMm = /um/.test(leftUnit) ? leftValue / 1000 : leftValue;
    const rightMm = /um/.test(rightUnit) ? rightValue / 1000 : rightValue;
    return { minMm: Math.min(leftMm, rightMm), maxMm: Math.max(leftMm, rightMm) };
  }

  function updateMeasurementHelpHighlight(context, nominalOpeningMm) {
    const root = context?.root || document.body;
    const rows = Array.from(root.querySelectorAll('.certfill-help-card tbody tr, .hover-card tbody tr'));
    rows.forEach(row => row.classList.remove('certfill-measurement-match'));

    const openingValue = typeof nominalOpeningMm === 'number' ? nominalOpeningMm : parseLocaleNumber(nominalOpeningMm);
    if (openingValue === null) return;

    const matchedRow = rows.find(row => {
      const range = parseHelpRowRangeMm(row);
      if (!range) return false;
      return openingValue >= range.minMm && openingValue <= range.maxMm;
    });

    if (matchedRow) matchedRow.classList.add('certfill-measurement-match');
  }

  function findMeasurementHelpTextNode(root) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (!node?.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_SKIP;
        const parent = node.parentElement;
        if (!parent || !visible(parent)) return NodeFilter.FILTER_SKIP;
        if (parent.closest('.certfill-help-wrap, .hover-link-wrap')) return NodeFilter.FILTER_SKIP;
        return normText(node.nodeValue) === MEASUREMENT_COUNT_LABEL
          ? NodeFilter.FILTER_ACCEPT
          : NodeFilter.FILTER_SKIP;
      }
    });
    return walker.nextNode();
  }

  function enhanceMeasurementCountHelp(context, data) {
    const root = context?.root || document.body;
    if (!root) return;
    ensureStatusStyle();
    if (root.querySelector('.certfill-help-wrap, .hover-link-wrap')) {
      updateMeasurementHelpMeta(context, data);
      return;
    }

    const textNode = findMeasurementHelpTextNode(root);
    if (!textNode) return;

    const wrap = buildMeasurementHelpWrap(data);
    textNode.parentNode.replaceChild(wrap, textNode);
  }

  function resetMeasurementCountHelp(context) {
    const root = context?.root || document.body;
    const wrap = root?.querySelector?.('.certfill-help-wrap');
    if (!wrap) return;
    wrap.replaceWith(document.createTextNode('Sertifikada belirtilen ölçüm sayısı standarda uygun mu?'));
  }

  function clearPageStatus(context) {
    const root = context?.root || document;
    const status = root.querySelector?.(`#${STATUS_ID}`);
    if (status) status.remove();
  }

  function getPreviewElement() {
    ensureStatusStyle();
    let preview = document.getElementById(PREVIEW_ID);
    if (!preview) {
      preview = document.createElement('div');
      preview.id = PREVIEW_ID;
      preview.innerHTML = `
        <div class="certfill-preview-head"></div>
        <div class="certfill-preview-body"><div class="certfill-preview-info"></div></div>
      `;
      preview.addEventListener('mouseenter', () => {
        if (previewHideTimer) clearTimeout(previewHideTimer);
      });
      preview.addEventListener('mouseleave', () => {
        schedulePreviewHide();
      });
      document.body.appendChild(preview);
    }
    return preview;
  }

  function schedulePreviewHide() {
    if (previewHideTimer) clearTimeout(previewHideTimer);
    previewHideTimer = setTimeout(() => {
      const preview = document.getElementById(PREVIEW_ID);
      if (preview) preview.classList.remove('visible');
    }, 420);
  }

  function positionPreview(preview, anchorEl) {
    if (!preview || !anchorEl) return;
    const rect = anchorEl.getBoundingClientRect();
    const gap = 12;
    const width = 520;
    const height = 680;
    const maxLeft = Math.max(12, window.innerWidth - width - 12);
    const maxTop = Math.max(12, window.innerHeight - height - 12);
    let left = rect.left;
    if (left > maxLeft) left = maxLeft;
    let top = rect.bottom + gap;
    if (top > maxTop) top = maxTop;
    preview.style.left = `${left}px`;
    preview.style.top = `${Math.max(12, top)}px`;
  }

  function showCertificatePreview(anchorEl, certificateNo) {
    if (!cachedSession?.loadedAt || !certificateNo) return;
    if (previewHideTimer) clearTimeout(previewHideTimer);

    const preview = getPreviewElement();
    const head = preview.querySelector('.certfill-preview-head');
    const body = preview.querySelector('.certfill-preview-body');
    head.textContent = `Sertifika Önizleme: ${certificateNo}`;
    body.innerHTML = '';
    const frame = document.createElement('iframe');
    const params = new URLSearchParams({
      cert: normalizeCertNo(certificateNo),
      loadedAt: String(cachedSession.loadedAt)
    });
    frame.src = chrome.runtime.getURL(`preview.html?${params.toString()}`);
    body.appendChild(frame);
    positionPreview(preview, anchorEl);
    preview.classList.add('visible');
  }

  function findCertificateInput(context) {
    const root = context?.root || document;
    const direct = root.querySelector('#txtsertifikano');
    if (direct) return direct;
    return Array.from(root.querySelectorAll('input, textarea'))
      .find(el => {
        const idName = normText(`${el.id || ''} ${el.name || ''}`);
        const containerText = normText(el.closest?.('label, .k-form-field, div, section, form')?.innerText || '');
        return idName.includes('SERTIFIKA') || containerText.includes('SERTIFIKA NUMARASI');
      }) || null;
  }

  function findCertificateLabelAnchor(context) {
    const input = findCertificateInput(context);
    if (!input) return null;

    const field = input.closest('.k-form-field, label, .form-group, div');
    if (!field) return null;

    const labelSpan = Array.from(field.querySelectorAll('span'))
      .find(span => normText(span.textContent || '').includes('SERTIFIKA NUMARASI'));
    return labelSpan || field;
  }

  function enhanceCertificatePreview(context, certificateNo) {
    const labelAnchor = findCertificateLabelAnchor(context);
    if (!labelAnchor) return;

    const field = labelAnchor.closest?.('.k-form-field, label, .form-group, div') || labelAnchor.parentElement || labelAnchor;
    let link = field.querySelector?.('.certfill-preview-link');
    if (!link) {
      link = document.createElement('span');
      link.className = 'certfill-preview-link';
      link.textContent = 'Sertifika Önizleme';
      if (labelAnchor.tagName === 'SPAN') {
        labelAnchor.classList.add('certfill-inline-label');
        labelAnchor.appendChild(link);
      } else {
        field.prepend(link);
      }
    }

    link.dataset.certfillPreviewCert = certificateNo;
    if (link.dataset.certfillPreviewBound === '1') return;

    const onEnter = () => showCertificatePreview(link, link.dataset.certfillPreviewCert || '');
    const onLeave = () => schedulePreviewHide();
    const onClick = (event) => {
      event.preventDefault();
      event.stopPropagation();
      showCertificatePreview(link, link.dataset.certfillPreviewCert || '');
    };

    link.addEventListener('mouseenter', onEnter);
    link.addEventListener('mouseleave', onLeave);
    link.addEventListener('focus', onEnter);
    link.addEventListener('blur', onLeave);
    link.addEventListener('click', onClick);
    link.dataset.certfillPreviewBound = '1';
  }

  function disableCertificatePreview(context) {
    const labelAnchor = findCertificateLabelAnchor(context);
    const field = labelAnchor?.closest?.('.k-form-field, label, .form-group, div') || labelAnchor?.parentElement || labelAnchor;
    const link = field?.querySelector?.('.certfill-preview-link');
    if (link) link.remove();
    if (labelAnchor?.classList?.contains('certfill-inline-label')) {
      labelAnchor.classList.remove('certfill-inline-label');
    }
    const preview = document.getElementById(PREVIEW_ID);
    if (preview) preview.classList.remove('visible');
  }

  function renderPageStatus(context, kind, lines) {
    const status = getStatusElement(context);
    status.className = kind;
    status.innerHTML = '';
    lines.filter(Boolean).forEach(line => {
      const row = document.createElement('div');
      row.className = 'certfill-line';
      row.textContent = line;
      status.appendChild(row);
    });
  }

  function findFormRoot(titleEl) {
    return titleEl?.closest?.('[role="dialog"], .modal, .modal-dialog, .modal-content, form, .card, .card-body, fieldset') ||
      titleEl?.parentElement ||
      document.body;
  }

  function detectFormContext() {
    const modalTitle = document.getElementById('modalTitle');
    if (modalTitle && visible(modalTitle) && normText(modalTitle.textContent).includes(TITLE_NEEDLE)) {
      return { titleEl: modalTitle, root: findFormRoot(modalTitle) };
    }

    const candidates = Array.from(document.querySelectorAll('h1, h2, h3, h4, legend, label, span, div'))
      .filter(visible)
      .filter(el => {
        const text = normText(el.innerText || el.textContent || '');
        return text.includes(TITLE_NEEDLE);
      })
      .sort((a, b) => (a.innerText || a.textContent || '').length - (b.innerText || b.textContent || '').length);

    if (!candidates.length) return null;
    const titleEl = candidates[0];
    return { titleEl, root: findFormRoot(titleEl) };
  }

  function findCertificateNumber(context) {
    const root = context?.root || document;
    const direct = root.querySelector?.('#txtsertifikano');
    if (direct && /00\d{2}K-\d{4}-\d{5}/i.test(direct.value || '')) return direct.value.trim();

    const inputs = Array.from(root.querySelectorAll?.('input, textarea') || [])
      .filter(el => visible(el) || el.disabled || el.readOnly);

    const labeled = inputs.find(input => {
      const idName = normText(`${input.id || ''} ${input.name || ''}`);
      const containerText = normText(input.closest?.('label, .k-form-field, div, section, form')?.innerText || '');
      const value = String(input.value || '').trim();
      return (
        /00\d{2}K-\d{4}-\d{5}/i.test(value) &&
        (idName.includes('SERTIFIKA') || containerText.includes('SERTIFIKA NUMARASI'))
      );
    });
    if (labeled) return String(labeled.value || '').trim();

    for (const input of inputs) {
      const value = String(input.value || '').trim();
      if (/00\d{2}K-\d{4}-\d{5}/i.test(value)) return value;
    }

    const matches = [...String(root.innerText || '').matchAll(/\b(00\d{2}K-\d{4}-\d{5})\b/gi)].map(hit => hit[1]);
    const uniqueMatches = [...new Set(matches.map(item => normalizeCertNo(item)))];
    if (uniqueMatches.length === 1) return uniqueMatches[0];
    return '';
  }

  function findTypeCandidates() {
    const all = [
      document.getElementById('txttipi'),
      ...document.querySelectorAll('select, input, textarea, [role="combobox"], .k-dropdown-wrap, .k-combobox, .k-dropdown')
    ];
    return uniqueElements(all).filter(Boolean).filter(el => {
      const idName = normText(`${el.id || ''} ${el.name || ''}`);
      const containerText = normText(el.closest?.('label, div, section, fieldset, form')?.innerText || '');
      return idName.includes('TIP') || containerText.includes('TIPI');
    });
  }

  async function setTypeOnPage(typeLabel) {
    if (!typeLabel) return false;
    const desired = normText(typeLabel);
    const candidates = findTypeCandidates();

    for (const candidate of candidates) {
      if (!candidate) continue;

      if (candidate.tagName === 'SELECT') {
        const option = Array.from(candidate.options || []).find(item => normText(item.textContent || item.value || '') === desired);
        if (option) {
          candidate.value = option.value;
          fireModelEvents(candidate);
          return true;
        }
      }

      if ((candidate.tagName === 'INPUT' || candidate.tagName === 'TEXTAREA') && !candidate.disabled && !candidate.readOnly) {
        fillTextInput(candidate, typeLabel);
        if (normText(candidate.value).includes(desired)) return true;
      }

      const comboWrapper = candidate.matches?.('.k-dropdown-wrap, .k-combobox, .k-dropdown')
        ? candidate
        : (candidate.closest?.('.k-dropdown-wrap, .k-combobox, .k-dropdown') || candidate.parentElement);
      const comboInput = candidate.matches?.('input[role="combobox"], input.k-input')
        ? candidate
        : (comboWrapper?.querySelector?.('input[role="combobox"], input.k-input') || null);
      const comboArrow = comboWrapper?.querySelector?.('.k-select, .k-icon.k-i-arrow-s, .k-i-arrow-s') || null;

      if (comboInput && !comboInput.readOnly && !comboInput.disabled) {
        fillTextInput(comboInput, typeLabel);
        dispatchKey(comboInput, 'Enter');
        await sleep(80);
        if (normText(comboInput.value).includes(desired)) return true;
      }

      fireClick(comboArrow || comboWrapper || candidate);
      await sleep(120);

      const options = Array.from(document.querySelectorAll('[role="option"], li, .k-item, .k-list-item'))
        .filter(visible)
        .find(item => normText(item.innerText || item.textContent || '') === desired);

      if (options) {
        fireClick(options);
        await sleep(80);
        return true;
      }
    }

    return false;
  }

  function getCurrentPageType() {
    const candidates = findTypeCandidates();
    for (const candidate of candidates) {
      if (!candidate) continue;
      if (candidate.tagName === 'SELECT') {
        const selected = candidate.options?.[candidate.selectedIndex];
        const value = selected?.textContent || candidate.value || '';
        if (String(value || '').trim()) return value.trim();
      }
      if ((candidate.tagName === 'INPUT' || candidate.tagName === 'TEXTAREA')) {
        const value = String(candidate.value || '').trim();
        if (value) return value;
      }
      const comboInput = candidate.matches?.('input[role="combobox"], input.k-input')
        ? candidate
        : (candidate.querySelector?.('input[role="combobox"], input.k-input') ||
          candidate.closest?.('.k-dropdown-wrap, .k-combobox, .k-dropdown')?.querySelector?.('input[role="combobox"], input.k-input') ||
          null);
      const comboValue = String(comboInput?.value || '').trim();
      if (comboValue) return comboValue;
    }
    return '';
  }

  function findEvaluationComboboxCandidates(root = document) {
    const all = [
      ...root.querySelectorAll('input, textarea, [role="combobox"], .k-dropdown-wrap, .k-combobox, kendo-combobox')
    ];
    return uniqueElements(all).filter(Boolean).filter(el => {
      const idName = normText(`${el.id || ''} ${el.name || ''}`);
      const containerText = normText(el.closest?.('label, div, section, fieldset, form')?.innerText || '');
      return (
        idName.includes('DEGERLENDIRME') ||
        containerText.includes('ELEGIN KULLANIM DURUMU ICIN DEGERLENDIRILMESI')
      );
    });
  }

  async function setEvaluationStateOnPage(desiredLabel = DEFAULT_EVALUATION_SELECTION, root = document) {
    const desired = normText(desiredLabel);
    const candidates = findEvaluationComboboxCandidates(root);

    for (const candidate of candidates) {
      if (!candidate) continue;

      const comboRoot = candidate.matches?.('kendo-combobox, .k-combobox')
        ? candidate
        : (candidate.closest?.('kendo-combobox, .k-combobox') || null);
      const comboWrapper = candidate.matches?.('.k-dropdown-wrap')
        ? candidate
        : (comboRoot?.querySelector?.('.k-dropdown-wrap') || candidate.closest?.('.k-dropdown-wrap') || null);
      const comboInput = candidate.matches?.('input, textarea, [role="combobox"]')
        ? candidate
        : (comboRoot?.querySelector?.('input, textarea, [role="combobox"]') || comboWrapper?.querySelector?.('input, textarea, [role="combobox"]') || null);

      if (comboInput && !comboInput.disabled && !comboInput.readOnly) {
        fillTextInput(comboInput, desiredLabel);
        if (normText(comboInput.value).includes(desired)) return true;
      }

      fireClick(comboWrapper || comboRoot || candidate);
      await sleep(100);

      const option = Array.from(document.querySelectorAll('[role="option"], li, .k-item, .k-list-item'))
        .filter(visible)
        .find(item => normText(item.innerText || item.textContent || '') === desired);

      if (option) {
        fireClick(option);
        await sleep(80);
        if (!comboInput || normText(comboInput.value).includes(desired)) return true;
      }

      if (comboInput && !comboInput.disabled && !comboInput.readOnly) {
        dispatchKey(comboInput, 'Enter');
        await sleep(50);
        if (normText(comboInput.value).includes(desired)) return true;
      }
    }

    return false;
  }

  async function setMeasurementCountStateOnPage(root = document) {
    const direct = root.querySelector('#swtolcum');
    if (direct && activateCandidate(direct)) return true;

    const candidates = Array.from(root.querySelectorAll('kendo-switch, .k-switch, [role="switch"], [aria-checked], label, div'))
      .filter(visible)
      .filter(el => normText(el.closest?.('label, .k-form-field, div, section, form')?.innerText || el.innerText || '').includes(MEASUREMENT_COUNT_LABEL));

    for (const candidate of candidates) {
      if (activateCandidate(candidate)) return true;
    }
    return false;
  }

  async function fillCertificateData(data) {
    const rows = DIRECT_ROW_ID_MAP_BY_TYPE[data?.certificateType] || [];
    if (!rows.length) return { filled: 0, toggled: 0, expectedInputs: 0, expectedResults: 0 };

    await setTypeOnPage(data.certificateType);
    await sleep(220);

    const mappings = rows.map(row => ({
      inputs: row.inputs.map(id => document.getElementById(id)),
      result: document.getElementById(row.result)
    })).filter(mapping =>
      mapping.inputs.every(input => input && visible(input)) &&
      (!mapping.result || visible(mapping.result) || visible(mapping.result.querySelector?.('[role="switch"]')))
    );

    let filled = 0;
    mappings.forEach((mapping, index) => {
      const rowData = data.rows?.[index];
      if (!rowData) return;
      const isOptionalBlank = !!rowData.optional && !String(rowData.value || '').trim() && !String(rowData.uncertainty || '').trim() && !String(rowData.tolerance || '').trim();
      if (isOptionalBlank) return;
      const values = [rowData.value, rowData.uncertainty, rowData.tolerance];
      mapping.inputs.forEach((input, inputIndex) => {
        if (input && values[inputIndex] !== undefined) {
          if (fillTextInput(input, values[inputIndex])) filled += 1;
        }
      });
    });

    await sleep(60);

    let toggled = 0;
    mappings.forEach((mapping, index) => {
      const rowData = data.rows?.[index];
      const isOptionalBlank = !!rowData?.optional && !String(rowData.value || '').trim() && !String(rowData.uncertainty || '').trim() && !String(rowData.tolerance || '').trim();
      if (isOptionalBlank) return;
      if (activateCandidate(mapping.result)) toggled += 1;
    });

    const measurementCountSelected = await setMeasurementCountStateOnPage();
    const evaluationSelected = await setEvaluationStateOnPage(DEFAULT_EVALUATION_SELECTION);

    const activeRowCount = (data.rows || []).filter(row => {
      const isOptionalBlank = !!row?.optional && !String(row.value || '').trim() && !String(row.uncertainty || '').trim() && !String(row.tolerance || '').trim();
      return !isOptionalBlank;
    }).length;

    return {
      filled,
      toggled,
      measurementCountSelected,
      evaluationSelected,
      expectedInputs: activeRowCount * 3,
      expectedResults: activeRowCount
    };
  }

  function isOptionalBlankRow(row) {
    return !!row?.optional &&
      !String(row.value || '').trim() &&
      !String(row.uncertainty || '').trim() &&
      !String(row.tolerance || '').trim();
  }

  function formMatchesData(data) {
    const rows = DIRECT_ROW_ID_MAP_BY_TYPE[data?.certificateType] || [];
    if (!rows.length) return false;

    for (let index = 0; index < rows.length; index += 1) {
      const row = rows[index];
      const rowData = data.rows?.[index];
      if (!rowData || isOptionalBlankRow(rowData)) continue;

      const inputElements = row.inputs.map(id => document.getElementById(id));
      if (!inputElements.every(input => input && visible(input))) return false;

      const expectedValues = [rowData.value, rowData.uncertainty, rowData.tolerance];
      for (let i = 0; i < inputElements.length; i += 1) {
        if (normalizedFieldValue(inputElements[i]) !== normalizedExpectedValue(inputElements[i], expectedValues[i])) {
          return false;
        }
      }

      const resultEl = document.getElementById(row.result);
      if (resultEl && !candidateState(resultEl).active) return false;
    }

    const evaluationMatches = findEvaluationComboboxCandidates(document).some(candidate => {
      const input = candidate.matches?.('input, textarea, [role="combobox"]')
        ? candidate
        : (candidate.querySelector?.('input, textarea, [role="combobox"]') ||
          candidate.closest?.('kendo-combobox, .k-combobox')?.querySelector?.('input, textarea, [role="combobox"]') ||
          null);
      if (!input) return false;
      return normText(input.value || input.getAttribute('value') || '').includes(normText(DEFAULT_EVALUATION_SELECTION));
    });

    if (!evaluationMatches) return false;

    const measurementCountSwitch = document.getElementById('swtolcum');
    if (measurementCountSwitch && !candidateState(measurementCountSwitch).active) return false;

    return true;
  }

  async function processCurrentForm() {
    const context = detectFormContext();
    if (!context) return;
    if (!cachedSession?.certificates) return;

    const certificateNo = findCertificateNumber(context);
    if (!certificateNo) return;

    const normalizedNo = normalizeCertNo(certificateNo);
    const data = cachedSession.certificates[normalizedNo];
    const currentPageType = getCurrentPageType();
    const pageTypeSupported = !currentPageType || SUPPORTED_CERTIFICATE_TYPES.has(currentPageType.trim());
    if (data && SUPPORTED_CERTIFICATE_TYPES.has(data.certificateType) && pageTypeSupported) {
      enhanceMeasurementCountHelp(context, data);
      updateMeasurementHelpHighlight(context, data?.nominalOpeningMm ?? null);
      enhanceCertificatePreview(context, certificateNo);
    } else {
      resetMeasurementCountHelp(context);
      disableCertificatePreview(context);
    }

    if (!data || !DIRECT_ROW_ID_MAP_BY_TYPE[data.certificateType]) {
      clearPageStatus(context);
      delete context.root.dataset.certfillAppliedKey;
      return;
    }

    if (Array.isArray(data.validationErrors) && data.validationErrors.length) {
      renderPageStatus(context, 'err', [
        'Tolerans kontrolü başarısız.',
        ...data.validationErrors.slice(0, 4)
      ]);
      delete context.root.dataset.certfillAppliedKey;
      return;
    }

    const applyKey = `${normalizedNo}:${data.certificateType}:${cachedSession.loadedAt || ''}`;
    if (context.root.dataset.certfillAppliedKey === applyKey) return;
    if (context.root.dataset.certfillBusy === '1') return;

    if (formMatchesData(data)) {
      context.root.dataset.certfillAppliedKey = applyKey;
      renderPageStatus(context, 'ok', [
        'Sertifika Değerlendirme Formu otomatik olarak dolduruldu.',
        `Sertifika Numarası: ${certificateNo}`
      ]);
      return;
    }

    context.root.dataset.certfillBusy = '1';

    try {
      const result = await fillCertificateData(data);
      const inputsReady = result.filled >= result.expectedInputs;
      const switchesReady = result.toggled >= result.expectedResults;
      const formReady = formMatchesData(data);

      if (formReady || (inputsReady && switchesReady)) {
        context.root.dataset.certfillAppliedKey = applyKey;
        renderPageStatus(context, 'ok', [
          'Sertifika Değerlendirme Formu otomatik olarak dolduruldu.',
          `Sertifika Numarası: ${certificateNo}`
        ]);
      } else {
        delete context.root.dataset.certfillAppliedKey;
        const detail = !inputsReady
          ? 'Bazı giriş alanları doldurulamadı.'
          : 'Bazı sonuç alanları Uygun yapılamadı.';
        renderPageStatus(context, 'err', [
          'Sertifika bulundu ancak form tamamen doldurulamadı.',
          detail,
          certificateNo
        ]);
      }
    } catch (error) {
      delete context.root.dataset.certfillAppliedKey;
      renderPageStatus(context, 'err', [
        'Sertifika bulundu ancak form doldurma sırasında hata oluştu.',
        error?.message || 'Bilinmeyen hata',
        certificateNo
      ]);
    } finally {
      delete context.root.dataset.certfillBusy;
    }
  }

  function scheduleProcess() {
    if (scheduledTimer) clearTimeout(scheduledTimer);
    scheduledTimer = setTimeout(() => {
      scheduledTimer = null;
      processCurrentForm();
    }, 150);
  }

  async function refreshSession() {
    const result = await chrome.storage.session.get(SESSION_KEY);
    cachedSession = result[SESSION_KEY] || null;
    return cachedSession;
  }

  function stopObserver() {
    if (observer) {
      observer.disconnect();
      observer = null;
    }
    if (interactionListenerAttached) {
      document.removeEventListener('click', scheduleProcess, true);
      interactionListenerAttached = false;
    }
  }

  function startObserver() {
    if (observer) return;
    observer = new MutationObserver(() => {
      scheduleProcess();
    });
    observer.observe(document.documentElement || document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['class', 'style', 'hidden', 'aria-hidden', 'aria-expanded']
    });
    if (!interactionListenerAttached) {
      document.addEventListener('click', scheduleProcess, true);
      interactionListenerAttached = true;
    }
  }

  async function ensureMonitoring() {
    const session = await refreshSession();
    if (!session?.certificates || !Object.keys(session.certificates).length) return;
    startObserver();
    scheduleProcess();
  }

  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== 'session' || !changes[SESSION_KEY]) return;
    cachedSession = changes[SESSION_KEY].newValue || null;
    if (!cachedSession?.certificates || !Object.keys(cachedSession.certificates).length) {
      stopObserver();
      const context = detectFormContext();
      if (context) clearPageStatus(context);
      return;
    }
    startObserver();
    scheduleProcess();
  });

  ensureMonitoring();
})();
