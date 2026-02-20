(function () {
  'use strict';

  var config = window.BDIconDownloaderConfig || {};

  var wrapperSelector = config.wrapperSelector || '.breakdance-icon-atom';
  var gradientSvgClass = config.gradientSvgClass || 'breakdance-icon-atom-svg-gradient';
  var processedAttribute = config.processedAttribute || 'data-bd-icon-download-ready';
  var actionsClass = config.actionsClass || 'bd-icon-download-actions';
  var wrapperReadyClass = config.wrapperReadyClass || 'bd-icon-download-ready';
  var toggleNodeId = config.toggleNodeId || 'wp-admin-bar-bd-icon-downloader-toggle';
  var toggleLabelOn = config.toggleLabelOn || 'Icon Downloads: On';
  var toggleLabelOff = config.toggleLabelOff || 'Icon Downloads: Off';
  var downloadTitle = config.downloadTitle || 'Download icon as SVG';
  var editTitle = config.editTitle || 'Edit icon download options';
  var modalTitle = config.modalTitle || 'Download Icon';
  var modalColorLabel = config.modalColorLabel || 'Color';
  var modalFormatLabel = config.modalFormatLabel || 'File format';
  var modalFormatSvg = config.modalFormatSvg || 'SVG';
  var modalFormatPng = config.modalFormatPng || 'PNG';
  var modalPngSizeLabel = config.modalPngSizeLabel || 'PNG size';
  var modalPngCustom = config.modalPngCustom || 'Custom';
  var modalCustomResLabel = config.modalCustomResLabel || 'Custom resolution';
  var modalCustomResPlaceholder = config.modalCustomResPlaceholder || 'e.g. 1024x1024';
  var modalCancel = config.modalCancel || 'Cancel';
  var modalDownload = config.modalDownload || 'Download';
  var filenamePrefix = config.filenamePrefix || 'breakdance-icon';

  var fallbackCounter = 0;
  var isEnabled = true;
  var modalState = {
    root: null,
    form: null,
    colorInput: null,
    formatSvgInput: null,
    formatPngInput: null,
    pngSizeSelect: null,
    customResolutionRow: null,
    customResolutionInput: null,
    pngSettingsRow: null,
    activeWrapper: null,
  };

  function initialize() {
    createModal();
    setupAdminBarToggle();
    loadEnabledState();
    applyEnabledState();
    processAll(document);
    observeDom();
  }

  function loadEnabledState() {
    // Always default to enabled for each page load to avoid sticky hidden-off states.
    isEnabled = true;
  }

  function persistEnabledState() {
    // No-op by design.
  }

  function setupAdminBarToggle() {
    var toggleLink = document.querySelector('#' + cssEscape(toggleNodeId) + ' > a');

    if (!toggleLink) {
      toggleLink = document.querySelector('#' + cssEscape(toggleNodeId));
    }

    if (!toggleLink) {
      return;
    }

    toggleLink.addEventListener('click', function (event) {
      event.preventDefault();
      isEnabled = !isEnabled;
      persistEnabledState();
      applyEnabledState();
    });

    updateToggleLabel(toggleLink);
  }

  function updateToggleLabel(toggleLink) {
    if (!toggleLink) {
      return;
    }

    toggleLink.textContent = isEnabled ? toggleLabelOn : toggleLabelOff;
    toggleLink.setAttribute('aria-pressed', isEnabled ? 'true' : 'false');
  }

  function applyEnabledState() {
    if (!document.body) {
      return;
    }

    document.body.classList.toggle('bd-icon-downloader-enabled', isEnabled);
    document.body.classList.toggle('bd-icon-downloader-disabled', !isEnabled);

    var toggleLink = document.querySelector('#' + cssEscape(toggleNodeId) + ' > a');
    if (!toggleLink) {
      toggleLink = document.querySelector('#' + cssEscape(toggleNodeId));
    }
    updateToggleLabel(toggleLink);

    if (!isEnabled) {
      closeModal();
    }
  }

  function observeDom() {
    if (!document.body || !window.MutationObserver) {
      return;
    }

    var observer = new MutationObserver(function (mutations) {
      for (var i = 0; i < mutations.length; i += 1) {
        var mutation = mutations[i];
        for (var j = 0; j < mutation.addedNodes.length; j += 1) {
          processNode(mutation.addedNodes[j]);
        }
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
    });
  }

  function processNode(node) {
    if (!node || node.nodeType !== 1) {
      return;
    }

    if (node.matches && node.matches(wrapperSelector)) {
      prepareWrapper(node);
    }

    if (node.querySelectorAll) {
      var wrappers = node.querySelectorAll(wrapperSelector);
      for (var i = 0; i < wrappers.length; i += 1) {
        prepareWrapper(wrappers[i]);
      }
    }
  }

  function processAll(root) {
    var wrappers = root.querySelectorAll(wrapperSelector);
    for (var i = 0; i < wrappers.length; i += 1) {
      prepareWrapper(wrappers[i]);
    }
  }

  function prepareWrapper(wrapper) {
    if (!wrapper || wrapper.getAttribute(processedAttribute) === '1') {
      return;
    }

    var sourceSvg = getSourceSvg(wrapper);
    if (!sourceSvg) {
      return;
    }

    if (hasDirectChildWithClass(wrapper, actionsClass)) {
      wrapper.setAttribute(processedAttribute, '1');
      wrapper.classList.add(wrapperReadyClass);
      return;
    }

    var actions = document.createElement('div');
    actions.className = actionsClass;

    var downloadAction = createActionButton('download', downloadTitle, getDownloadIconSvg());
    var editAction = createActionButton('edit', editTitle, getEditIconSvg());

    downloadAction.addEventListener('click', function (event) {
      event.preventDefault();
      event.stopPropagation();

      if (!isEnabled) {
        return;
      }

      exportSvgFromWrapper(wrapper, {
        colorOverride: null,
      });
    });

    editAction.addEventListener('click', function (event) {
      event.preventDefault();
      event.stopPropagation();

      if (!isEnabled) {
        return;
      }

      openModal(wrapper);
    });

    actions.appendChild(downloadAction);
    actions.appendChild(editAction);

    wrapper.appendChild(actions);
    wrapper.classList.add(wrapperReadyClass);
    wrapper.setAttribute(processedAttribute, '1');
  }

  function createActionButton(kind, title, iconSvg) {
    var action = document.createElement('span');
    action.className = 'bd-icon-download-action bd-icon-download-action--' + kind;
    action.setAttribute('role', 'button');
    action.setAttribute('tabindex', '0');
    action.setAttribute('title', title);
    action.setAttribute('aria-label', title);
    action.innerHTML = iconSvg;

    action.addEventListener('keydown', function (event) {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        action.click();
      }
    });

    return action;
  }

  function getSourceSvg(wrapper) {
    if (!wrapper) {
      return null;
    }

    var children = wrapper.children;
    for (var i = 0; i < children.length; i += 1) {
      var child = children[i];
      if (
        child &&
        child.tagName &&
        child.tagName.toLowerCase() === 'svg' &&
        !child.classList.contains(gradientSvgClass)
      ) {
        return child;
      }
    }

    return wrapper.querySelector('svg:not(.' + gradientSvgClass + ')');
  }

  function createModal() {
    if (modalState.root) {
      return;
    }

    var overlay = document.createElement('div');
    overlay.className = 'bd-icon-modal-overlay';
    overlay.setAttribute('hidden', 'hidden');

    overlay.innerHTML =
      '<div class="bd-icon-modal" role="dialog" aria-modal="true" aria-label="' + escapeHtml(modalTitle) + '">' +
      '<div class="bd-icon-modal__header"><h3>' + escapeHtml(modalTitle) + '</h3></div>' +
      '<form class="bd-icon-modal__body">' +
      '<label class="bd-icon-modal__field">' +
      '<span>' + escapeHtml(modalColorLabel) + '</span>' +
      '<input type="color" name="bd_color" value="#000000" required />' +
      '</label>' +
      '<fieldset class="bd-icon-modal__field bd-icon-modal__field--inline">' +
      '<legend>' + escapeHtml(modalFormatLabel) + '</legend>' +
      '<label><input type="radio" name="bd_format" value="svg" checked /> ' + escapeHtml(modalFormatSvg) + '</label>' +
      '<label><input type="radio" name="bd_format" value="png" /> ' + escapeHtml(modalFormatPng) + '</label>' +
      '</fieldset>' +
      '<label class="bd-icon-modal__field bd-icon-modal__png-settings">' +
      '<span>' + escapeHtml(modalPngSizeLabel) + '</span>' +
      '<select name="bd_png_size">' +
      '<option value="rendered">Rendered size</option>' +
      '<option value="64x64">64x64</option>' +
      '<option value="128x128">128x128</option>' +
      '<option value="256x256">256x256</option>' +
      '<option value="512x512">512x512</option>' +
      '<option value="1024x1024">1024x1024</option>' +
      '<option value="custom">' + escapeHtml(modalPngCustom) + '</option>' +
      '</select>' +
      '</label>' +
      '<label class="bd-icon-modal__field bd-icon-modal__custom-resolution">' +
      '<span>' + escapeHtml(modalCustomResLabel) + '</span>' +
      '<input type="text" name="bd_custom_resolution" placeholder="' + escapeHtml(modalCustomResPlaceholder) + '" />' +
      '</label>' +
      '<div class="bd-icon-modal__actions">' +
      '<button type="button" class="bd-icon-modal__cancel">' + escapeHtml(modalCancel) + '</button>' +
      '<button type="submit" class="bd-icon-modal__submit">' + escapeHtml(modalDownload) + '</button>' +
      '</div>' +
      '</form>' +
      '</div>';

    document.body.appendChild(overlay);

    modalState.root = overlay;
    modalState.form = overlay.querySelector('form');
    modalState.colorInput = overlay.querySelector('input[name="bd_color"]');
    modalState.formatSvgInput = overlay.querySelector('input[name="bd_format"][value="svg"]');
    modalState.formatPngInput = overlay.querySelector('input[name="bd_format"][value="png"]');
    modalState.pngSizeSelect = overlay.querySelector('select[name="bd_png_size"]');
    modalState.customResolutionRow = overlay.querySelector('.bd-icon-modal__custom-resolution');
    modalState.customResolutionInput = overlay.querySelector('input[name="bd_custom_resolution"]');
    modalState.pngSettingsRow = overlay.querySelector('.bd-icon-modal__png-settings');

    overlay.addEventListener('click', function (event) {
      if (event.target === overlay) {
        closeModal();
      }
    });

    overlay.querySelector('.bd-icon-modal__cancel').addEventListener('click', function () {
      closeModal();
    });

    modalState.formatSvgInput.addEventListener('change', syncModalVisibility);
    modalState.formatPngInput.addEventListener('change', syncModalVisibility);
    modalState.pngSizeSelect.addEventListener('change', syncModalVisibility);

    modalState.form.addEventListener('submit', function (event) {
      event.preventDefault();

      if (!modalState.activeWrapper) {
        closeModal();
        return;
      }

      var options = collectModalOptions(modalState.activeWrapper);
      if (!options) {
        return;
      }

      if (options.format === 'svg') {
        exportSvgFromWrapper(modalState.activeWrapper, {
          colorOverride: options.color,
        });
      } else {
        exportPngFromWrapper(modalState.activeWrapper, {
          colorOverride: options.color,
          width: options.width,
          height: options.height,
        });
      }

      closeModal();
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && modalState.root && !modalState.root.hasAttribute('hidden')) {
        closeModal();
      }
    });

    syncModalVisibility();
  }

  function openModal(wrapper) {
    if (!modalState.root || !isEnabled) {
      return;
    }

    var sourceSvg = getSourceSvg(wrapper);
    if (!sourceSvg) {
      return;
    }

    modalState.activeWrapper = wrapper;
    modalState.colorInput.value = getDefaultColorHex(sourceSvg);
    modalState.formatSvgInput.checked = true;
    modalState.formatPngInput.checked = false;
    modalState.pngSizeSelect.value = 'rendered';
    modalState.customResolutionInput.value = '';

    syncModalVisibility();

    modalState.root.removeAttribute('hidden');
    modalState.root.classList.add('is-open');

    setTimeout(function () {
      if (modalState.colorInput) {
        modalState.colorInput.focus();
      }
    }, 10);
  }

  function closeModal() {
    if (!modalState.root) {
      return;
    }

    modalState.root.classList.remove('is-open');
    modalState.root.setAttribute('hidden', 'hidden');
    modalState.activeWrapper = null;
  }

  function syncModalVisibility() {
    if (!modalState.root) {
      return;
    }

    var isPng = !!modalState.formatPngInput.checked;
    modalState.pngSettingsRow.classList.toggle('is-hidden', !isPng);

    var isCustom = isPng && modalState.pngSizeSelect.value === 'custom';
    modalState.customResolutionRow.classList.toggle('is-hidden', !isCustom);
  }

  function collectModalOptions(wrapper) {
    var format = modalState.formatPngInput.checked ? 'png' : 'svg';
    var color = normalizeColorHex(modalState.colorInput.value) || '#000000';

    if (format === 'svg') {
      return {
        format: 'svg',
        color: color,
      };
    }

    var pngSize = getPngSize(wrapper);
    if (!pngSize) {
      return null;
    }

    return {
      format: 'png',
      color: color,
      width: pngSize.width,
      height: pngSize.height,
    };
  }

  function getPngSize(wrapper) {
    var selected = modalState.pngSizeSelect.value;

    if (selected === 'rendered') {
      return getRenderedSize(wrapper);
    }

    if (selected === 'custom') {
      var customValue = modalState.customResolutionInput.value || '';
      var match = customValue.match(/^\s*(\d+)\s*x\s*(\d+)\s*$/i);

      if (!match) {
        window.alert('Enter custom resolution as WIDTHxHEIGHT (for example 1200x1200).');
        return null;
      }

      var customWidth = parseInt(match[1], 10);
      var customHeight = parseInt(match[2], 10);

      if (!isPositiveDimension(customWidth) || !isPositiveDimension(customHeight)) {
        window.alert('Custom resolution must be positive integers.');
        return null;
      }

      return {
        width: customWidth,
        height: customHeight,
      };
    }

    var presetMatch = selected.match(/^(\d+)x(\d+)$/);
    if (!presetMatch) {
      return getRenderedSize(wrapper);
    }

    return {
      width: parseInt(presetMatch[1], 10),
      height: parseInt(presetMatch[2], 10),
    };
  }

  function getRenderedSize(wrapper) {
    var sourceSvg = getSourceSvg(wrapper);
    if (!sourceSvg) {
      return { width: 512, height: 512 };
    }

    var rect = sourceSvg.getBoundingClientRect();
    var width = Math.max(1, Math.round(rect.width));
    var height = Math.max(1, Math.round(rect.height));

    if (!isFinite(width) || !isFinite(height) || width <= 0 || height <= 0) {
      return inferSizeFromViewBox(sourceSvg);
    }

    return {
      width: width,
      height: height,
    };
  }

  function inferSizeFromViewBox(sourceSvg) {
    var viewBox = sourceSvg.getAttribute('viewBox');
    if (viewBox) {
      var parts = viewBox.trim().split(/\s+/);
      if (parts.length === 4) {
        var width = parseFloat(parts[2]);
        var height = parseFloat(parts[3]);

        if (width > 0 && height > 0) {
          return {
            width: Math.round(width),
            height: Math.round(height),
          };
        }
      }
    }

    return {
      width: 512,
      height: 512,
    };
  }

  function exportSvgFromWrapper(wrapper, options) {
    var build = buildStyledSvg(wrapper, options || {});
    if (!build) {
      return;
    }

    var blob = new Blob([build.markup], { type: 'image/svg+xml;charset=utf-8' });
    downloadBlob(blob, getFilename(wrapper, 'svg'));
  }

  function exportPngFromWrapper(wrapper, options) {
    var build = buildStyledSvg(wrapper, options || {});
    if (!build) {
      return;
    }

    var width = options && options.width ? options.width : 512;
    var height = options && options.height ? options.height : 512;

    var svgBlob = new Blob([build.markup], { type: 'image/svg+xml;charset=utf-8' });
    var blobUrl = URL.createObjectURL(svgBlob);
    var image = new Image();

    image.onload = function () {
      var canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;

      var context = canvas.getContext('2d');
      context.clearRect(0, 0, width, height);
      context.drawImage(image, 0, 0, width, height);

      if (canvas.toBlob) {
        canvas.toBlob(function (pngBlob) {
          if (pngBlob) {
            downloadBlob(pngBlob, getFilename(wrapper, 'png'));
          }
          URL.revokeObjectURL(blobUrl);
        }, 'image/png');
      } else {
        var dataUrl = canvas.toDataURL('image/png');
        downloadDataUrl(dataUrl, getFilename(wrapper, 'png'));
        URL.revokeObjectURL(blobUrl);
      }
    };

    image.onerror = function () {
      URL.revokeObjectURL(blobUrl);
      window.alert('Failed to render PNG from this SVG.');
    };

    image.src = blobUrl;
  }

  function buildStyledSvg(wrapper, options) {
    var sourceSvg = getSourceSvg(wrapper);
    if (!sourceSvg) {
      return null;
    }

    var clonedSvg = sourceSvg.cloneNode(true);
    sanitizeSvg(clonedSvg);

    bakeSvgStyles(sourceSvg, clonedSvg);
    copyRequiredGradientDefs(wrapper, clonedSvg);
    ensureSvgMetadata(sourceSvg, clonedSvg);

    if (options.colorOverride) {
      applyColorOverride(clonedSvg, options.colorOverride);
    }

    return {
      sourceSvg: sourceSvg,
      clonedSvg: clonedSvg,
      markup: new XMLSerializer().serializeToString(clonedSvg),
    };
  }

  function sanitizeSvg(svgElement) {
    removeDangerousNodes(svgElement);

    var all = svgElement.querySelectorAll('*');
    for (var i = 0; i < all.length; i += 1) {
      stripDangerousAttributes(all[i]);
    }

    stripDangerousAttributes(svgElement);
  }

  function removeDangerousNodes(root) {
    var scripts = root.querySelectorAll('script, foreignObject script');
    for (var i = 0; i < scripts.length; i += 1) {
      if (scripts[i].parentNode) {
        scripts[i].parentNode.removeChild(scripts[i]);
      }
    }
  }

  function stripDangerousAttributes(element) {
    if (!element || !element.attributes) {
      return;
    }

    var attrs = [];
    for (var i = 0; i < element.attributes.length; i += 1) {
      attrs.push(element.attributes[i].name);
    }

    for (var j = 0; j < attrs.length; j += 1) {
      var attrName = attrs[j];
      if (/^on/i.test(attrName)) {
        element.removeAttribute(attrName);
      }
    }
  }

  function bakeSvgStyles(sourceSvg, clonedSvg) {
    var sourceElements = sourceSvg.querySelectorAll('*');
    var cloneElements = clonedSvg.querySelectorAll('*');

    applyComputedSvgStyles(sourceSvg, clonedSvg, true);

    var len = Math.min(sourceElements.length, cloneElements.length);
    for (var i = 0; i < len; i += 1) {
      applyComputedSvgStyles(sourceElements[i], cloneElements[i], false);
    }
  }

  function applyComputedSvgStyles(sourceElement, cloneElement, isRootSvg) {
    var computed = window.getComputedStyle(sourceElement);
    if (!computed) {
      return;
    }

    bakeStyleProperty(cloneElement, 'fill', normalizePaintValue(computed.fill));
    bakeStyleProperty(cloneElement, 'stroke', normalizePaintValue(computed.stroke));
    bakeStyleProperty(cloneElement, 'stroke-width', normalizeNumeric(computed.strokeWidth));
    bakeStyleProperty(cloneElement, 'stroke-linecap', computed.strokeLinecap);
    bakeStyleProperty(cloneElement, 'stroke-linejoin', computed.strokeLinejoin);
    bakeStyleProperty(cloneElement, 'stroke-miterlimit', computed.strokeMiterlimit);
    bakeStyleProperty(cloneElement, 'stroke-dasharray', computed.strokeDasharray);
    bakeStyleProperty(cloneElement, 'stroke-dashoffset', normalizeNumeric(computed.strokeDashoffset));
    bakeStyleProperty(cloneElement, 'fill-opacity', normalizeNumeric(computed.fillOpacity));
    bakeStyleProperty(cloneElement, 'stroke-opacity', normalizeNumeric(computed.strokeOpacity));
    bakeStyleProperty(cloneElement, 'opacity', normalizeNumeric(computed.opacity));
    bakeStyleProperty(cloneElement, 'display', computed.display);
    bakeStyleProperty(cloneElement, 'visibility', computed.visibility);

    if (isRootSvg) {
      bakeTransformStyle(cloneElement, computed);
    }
  }

  function bakeTransformStyle(cloneElement, computed) {
    var transform = computed.transform;
    if (!transform || transform === 'none') {
      return;
    }

    var existingStyle = cloneElement.getAttribute('style') || '';
    var styleParts = [];

    if (existingStyle.trim()) {
      styleParts.push(existingStyle.trim().replace(/;$/, ''));
    }

    styleParts.push('transform: ' + transform);

    if (computed.transformOrigin && computed.transformOrigin !== '0px 0px') {
      styleParts.push('transform-origin: ' + computed.transformOrigin);
    }

    cloneElement.setAttribute('style', styleParts.join('; ') + ';');
  }

  function bakeStyleProperty(element, attrName, value) {
    if (!value || value === 'initial' || value === 'normal' || value === 'auto') {
      return;
    }

    if (attrName === 'display' && value === 'inline') {
      return;
    }

    if (attrName === 'visibility' && value === 'visible') {
      return;
    }

    element.setAttribute(attrName, value);
  }

  function normalizePaintValue(value) {
    if (!value) {
      return '';
    }

    var trimmed = value.trim();

    if (trimmed === 'none') {
      return 'none';
    }

    var urlMatch = trimmed.match(/url\((['"]?)(#[^)'"]+)\1\)/);
    if (urlMatch && urlMatch[2]) {
      return 'url(' + urlMatch[2] + ')';
    }

    return trimmed;
  }

  function normalizeNumeric(value) {
    if (!value) {
      return '';
    }

    var trimmed = value.trim();
    if (trimmed === 'normal' || trimmed === 'auto') {
      return '';
    }

    return trimmed;
  }

  function copyRequiredGradientDefs(wrapper, clonedSvg) {
    var ids = collectGradientIds(clonedSvg);
    if (!ids.length) {
      return;
    }

    var defsTarget = ensureDefs(clonedSvg);
    var siblingDefs = getDirectGradientDefs(wrapper);

    for (var i = 0; i < ids.length; i += 1) {
      var id = ids[i];
      if (defsTarget.querySelector('#' + cssEscape(id))) {
        continue;
      }

      var sourceDefNode = findDefinitionById(siblingDefs, id);
      if (!sourceDefNode) {
        continue;
      }

      defsTarget.appendChild(sourceDefNode.cloneNode(true));
    }
  }

  function collectGradientIds(svgElement) {
    var ids = [];
    var seen = {};
    var all = [svgElement].concat(Array.prototype.slice.call(svgElement.querySelectorAll('*')));

    for (var i = 0; i < all.length; i += 1) {
      var node = all[i];
      var attrs = ['fill', 'stroke', 'filter'];

      for (var j = 0; j < attrs.length; j += 1) {
        var attr = attrs[j];
        var value = node.getAttribute(attr);
        var match = value && value.match(/^url\(#([^)]+)\)$/);

        if (match && match[1] && !seen[match[1]]) {
          seen[match[1]] = true;
          ids.push(match[1]);
        }
      }
    }

    return ids;
  }

  function ensureDefs(svgElement) {
    var defs = null;
    var children = svgElement.children;

    for (var i = 0; i < children.length; i += 1) {
      var child = children[i];
      if (child && child.tagName && child.tagName.toLowerCase() === 'defs') {
        defs = child;
        break;
      }
    }

    if (defs) {
      return defs;
    }

    defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
    svgElement.insertBefore(defs, svgElement.firstChild);
    return defs;
  }

  function findDefinitionById(defsNodeList, id) {
    for (var i = 0; i < defsNodeList.length; i += 1) {
      var defsNode = defsNodeList[i];
      var candidate = defsNode.querySelector('#' + cssEscape(id));
      if (candidate) {
        return candidate;
      }
    }

    return null;
  }

  function ensureSvgMetadata(sourceSvg, clonedSvg) {
    if (!clonedSvg.getAttribute('xmlns')) {
      clonedSvg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    }

    if (!clonedSvg.getAttribute('xmlns:xlink')) {
      clonedSvg.setAttribute('xmlns:xlink', 'http://www.w3.org/1999/xlink');
    }

    if (!clonedSvg.getAttribute('viewBox')) {
      var viewBox = sourceSvg.getAttribute('viewBox');
      if (viewBox) {
        clonedSvg.setAttribute('viewBox', viewBox);
      }
    }

    var rect = sourceSvg.getBoundingClientRect();

    if (!clonedSvg.getAttribute('width') && rect.width > 0) {
      clonedSvg.setAttribute('width', String(Math.round(rect.width * 1000) / 1000));
    }

    if (!clonedSvg.getAttribute('height') && rect.height > 0) {
      clonedSvg.setAttribute('height', String(Math.round(rect.height * 1000) / 1000));
    }
  }

  function applyColorOverride(clonedSvg, rawColor) {
    var color = normalizeColorHex(rawColor);
    if (!color) {
      return;
    }

    var nodes = [clonedSvg].concat(Array.prototype.slice.call(clonedSvg.querySelectorAll('*')));

    for (var i = 0; i < nodes.length; i += 1) {
      var node = nodes[i];

      var fill = node.getAttribute('fill');
      if (fill && !isPaintNone(fill)) {
        node.setAttribute('fill', color);
      } else if (!fill && isShapeElement(node)) {
        node.setAttribute('fill', color);
      }

      var stroke = node.getAttribute('stroke');
      if (stroke && !isPaintNone(stroke)) {
        node.setAttribute('stroke', color);
      }
    }
  }

  function isShapeElement(node) {
    if (!node || !node.tagName) {
      return false;
    }

    var name = node.tagName.toLowerCase();
    return (
      name === 'path' ||
      name === 'circle' ||
      name === 'rect' ||
      name === 'polygon' ||
      name === 'polyline' ||
      name === 'ellipse' ||
      name === 'line'
    );
  }

  function isPaintNone(value) {
    if (!value) {
      return true;
    }

    var normalized = value.trim().toLowerCase();
    return normalized === 'none' || normalized === 'transparent' || normalized === 'rgba(0, 0, 0, 0)';
  }

  function normalizeColorHex(value) {
    if (!value) {
      return null;
    }

    var trimmed = value.trim();

    if (trimmed.charAt(0) === '#') {
      if (trimmed.length === 4) {
        return (
          '#' +
          trimmed.charAt(1) + trimmed.charAt(1) +
          trimmed.charAt(2) + trimmed.charAt(2) +
          trimmed.charAt(3) + trimmed.charAt(3)
        ).toLowerCase();
      }

      if (trimmed.length === 7) {
        return trimmed.toLowerCase();
      }
    }

    var rgb = parseColorToRgb(trimmed);
    if (!rgb) {
      return null;
    }

    return rgbToHex(rgb.r, rgb.g, rgb.b);
  }

  function getDefaultColorHex(sourceSvg) {
    var nodes = [sourceSvg].concat(Array.prototype.slice.call(sourceSvg.querySelectorAll('*')));

    for (var i = 0; i < nodes.length; i += 1) {
      var computed = window.getComputedStyle(nodes[i]);
      if (!computed) {
        continue;
      }

      var fillHex = colorStringToHex(computed.fill);
      if (fillHex) {
        return fillHex;
      }

      var strokeHex = colorStringToHex(computed.stroke);
      if (strokeHex) {
        return strokeHex;
      }
    }

    return '#000000';
  }

  function colorStringToHex(colorString) {
    if (!colorString) {
      return null;
    }

    var normalized = colorString.trim();
    if (!normalized || normalized === 'none' || normalized.indexOf('url(') === 0) {
      return null;
    }

    var rgb = parseColorToRgb(normalized);
    if (!rgb) {
      return null;
    }

    if (typeof rgb.a === 'number' && rgb.a <= 0) {
      return null;
    }

    return rgbToHex(rgb.r, rgb.g, rgb.b);
  }

  function parseColorToRgb(inputColor) {
    var color = (inputColor || '').trim();
    if (!color) {
      return null;
    }

    var rgbMatch = color.match(/^rgba?\(([^)]+)\)$/i);
    if (rgbMatch) {
      var parts = rgbMatch[1].split(',');
      if (parts.length < 3) {
        return null;
      }

      var r = parseInt(parts[0], 10);
      var g = parseInt(parts[1], 10);
      var b = parseInt(parts[2], 10);
      var a = parts.length > 3 ? parseFloat(parts[3]) : 1;

      if (!isFinite(r) || !isFinite(g) || !isFinite(b) || !isFinite(a)) {
        return null;
      }

      return {
        r: clampColor(r),
        g: clampColor(g),
        b: clampColor(b),
        a: Math.max(0, Math.min(1, a)),
      };
    }

    var hexMatch = color.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
    if (hexMatch) {
      var hex = hexMatch[1];
      if (hex.length === 3) {
        return {
          r: parseInt(hex.charAt(0) + hex.charAt(0), 16),
          g: parseInt(hex.charAt(1) + hex.charAt(1), 16),
          b: parseInt(hex.charAt(2) + hex.charAt(2), 16),
          a: 1,
        };
      }

      return {
        r: parseInt(hex.slice(0, 2), 16),
        g: parseInt(hex.slice(2, 4), 16),
        b: parseInt(hex.slice(4, 6), 16),
        a: 1,
      };
    }

    var canvas = document.createElement('canvas');
    var context = canvas.getContext('2d');
    if (!context) {
      return null;
    }

    context.fillStyle = '#000000';
    context.fillStyle = color;

    var resolved = context.fillStyle;
    if (!resolved || resolved === '#000000' && color.toLowerCase() !== '#000000' && color.toLowerCase() !== 'black') {
      return null;
    }

    return parseColorToRgb(resolved);
  }

  function rgbToHex(r, g, b) {
    return '#' + toHex(r) + toHex(g) + toHex(b);
  }

  function toHex(value) {
    var hex = value.toString(16);
    return hex.length === 1 ? '0' + hex : hex;
  }

  function clampColor(value) {
    if (!isFinite(value)) {
      return 0;
    }

    return Math.max(0, Math.min(255, value));
  }

  function isPositiveDimension(value) {
    return isFinite(value) && value > 0;
  }

  function getFilename(wrapper, extension) {
    var classList = wrapper.className ? wrapper.className.split(/\s+/) : [];

    for (var i = 0; i < classList.length; i += 1) {
      var className = classList[i];
      var match = className.match(/-(\d+)-(\d+)(?:-\d+)?$/);
      if (match) {
        return filenamePrefix + '-' + match[1] + '-' + match[2] + '.' + extension;
      }
    }

    fallbackCounter += 1;
    return filenamePrefix + '-' + fallbackCounter + '.' + extension;
  }

  function downloadBlob(blob, filename) {
    var blobUrl = URL.createObjectURL(blob);
    var anchor = document.createElement('a');

    anchor.href = blobUrl;
    anchor.download = filename;
    anchor.style.display = 'none';

    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);

    setTimeout(function () {
      URL.revokeObjectURL(blobUrl);
    }, 1000);
  }

  function downloadDataUrl(dataUrl, filename) {
    var anchor = document.createElement('a');
    anchor.href = dataUrl;
    anchor.download = filename;
    anchor.style.display = 'none';

    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
  }

  function hasDirectChildWithClass(wrapper, className) {
    var children = wrapper.children;
    for (var i = 0; i < children.length; i += 1) {
      var child = children[i];
      if (child && child.classList && child.classList.contains(className)) {
        return true;
      }
    }

    return false;
  }

  function getDirectGradientDefs(wrapper) {
    var defsList = [];
    var children = wrapper.children;

    for (var i = 0; i < children.length; i += 1) {
      var child = children[i];
      if (
        child &&
        child.tagName &&
        child.tagName.toLowerCase() === 'svg' &&
        child.classList &&
        child.classList.contains(gradientSvgClass)
      ) {
        var defs = child.querySelector('defs');
        if (defs) {
          defsList.push(defs);
        }
      }
    }

    return defsList;
  }

  function cssEscape(value) {
    if (window.CSS && typeof window.CSS.escape === 'function') {
      return window.CSS.escape(value);
    }

    return String(value).replace(/[^a-zA-Z0-9_-]/g, '\\$&');
  }

  function escapeHtml(text) {
    return String(text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getDownloadIconSvg() {
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a1 1 0 0 1 1 1v8.59l2.3-2.3a1 1 0 1 1 1.4 1.42l-4 4a1 1 0 0 1-1.4 0l-4-4a1 1 0 1 1 1.4-1.42l2.3 2.3V4a1 1 0 0 1 1-1Zm-7 14a1 1 0 0 1 1 1v1h12v-1a1 1 0 1 1 2 0v2a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-2a1 1 0 0 1 1-1Z"/></svg>';
  }

  function getEditIconSvg() {
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15.2 3.5a2.7 2.7 0 0 1 3.8 0l1.5 1.5a2.7 2.7 0 0 1 0 3.8l-9.7 9.7a1 1 0 0 1-.45.26l-4 1a1 1 0 0 1-1.22-1.22l1-4a1 1 0 0 1 .26-.45l9.84-9.59Zm3.38 2.92-1.5-1.5a.7.7 0 0 0-.98 0l-1.22 1.2 2.48 2.48 1.22-1.2a.7.7 0 0 0 0-.98ZM8 15.31 7.37 17.8l2.5-.62 6.07-6.07-2.48-2.48L8 15.31Z"/></svg>';
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initialize);
  } else {
    initialize();
  }
})();
