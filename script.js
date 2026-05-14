'use strict';

/* ── DOM refs ── */
const fileInput = document.getElementById('file-input');
const fileLabel = document.querySelector('.file-label');
const dragOverlay = document.getElementById('drag-overlay');
const previewSection = document.getElementById('preview-section');
const previewImg = document.getElementById('preview-img');
const resetBtn = document.getElementById('reset-btn');
const downloadBtn = document.getElementById('download-btn');
const formatSelect = document.getElementById('format-select');
const qualitySlider = document.getElementById('quality-slider');
const qualityValue = document.getElementById('quality-value');
const widthInput = document.getElementById('width-input');
const heightInput = document.getElementById('height-input');
const keepAspectCheckbox = document.getElementById('keep-aspect');
const filterSelect = document.getElementById('filter-select');
const filterIntensitySlider = document.getElementById('filter-intensity');
const filterValue = document.getElementById('filter-value');

/* ── State ── */
let originalImage = null; // {dataURL, width, height}
let transformedBlob = null;

/* ── Init ── */
updateQualityDisplay();
updateFilterDisplay();

/* ── File handling ── */
function handleFileSelect(e) {
  const files = e.target.files || e.dataTransfer.files;
  if (!files.length) return;
  const file = files[0];
  if (!file.type.match('image.*')) {
    alert('画像ファイルを選択してください');
    return;
  }
  const reader = new FileReader();
  reader.onload = (event) => {
    originalImage = {
      dataURL: event.target.result,
      width: 0,
      height: 0
    };
    // Create an image to get natural dimensions
    const img = new Image();
    img.onload = () => {
      originalImage.width = img.width;
      originalImage.height = img.height;
      previewImg.src = originalImage.dataURL;
      previewSection.hidden = false;
      updateDownloadButton();
    };
    img.onerror = () => {
      alert('画像の読み込みに失敗しました');
    };
    img.src = originalImage.dataURL;
  };
  reader.onerror = () => {
    alert('ファイルの読み込みに失敗しました');
  };
  reader.readAsDataURL(file);
  fileInput.value = ''; // reset for same file selection
}

fileInput.addEventListener('change', handleFileSelect);
fileLabel.addEventListener('dragover', (e) => {
  e.preventDefault();
  e.stopPropagation();
  fileLabel.classList.add('drag-over');
});
fileLabel.addEventListener('dragleave', (e) => {
  e.preventDefault();
  e.stopPropagation();
  fileLabel.classList.remove('drag-over');
});
fileLabel.addEventListener('drop', (e) => {
  e.preventDefault();
  e.stopPropagation();
  fileLabel.classList.remove('drag-over');
  handleFileSelect(e);
});

/* ── Reset ── */
resetBtn.addEventListener('click', () => {
  originalImage = null;
  transformedBlob = null;
  previewImg.src = '';
  previewSection.hidden = true;
  widthInput.value = '';
  heightInput.value = '';
  keepAspectCheckbox.checked = false;
  formatSelect.value = 'png';
  qualitySlider.value = 90;
  filterSelect.value = 'none';
  filterIntensitySlider.value = 0;
  updateQualityDisplay();
  updateFilterDisplay();
  updateDownloadButton();
});

/* ── Transform & Download ── */
function applyTransformations() {
  if (!originalImage) return null;

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');

  // Determine dimensions
  let targetWidth = parseInt(widthInput.value) || originalImage.width;
  let targetHeight = parseInt(heightInput.value) || originalImage.height;

  if (keepAspectCheckbox.checked) {
    const ratio = Math.min(targetWidth / originalImage.width, targetHeight / originalImage.height);
    targetWidth = Math.round(originalImage.width * ratio);
    targetHeight = Math.round(originalImage.height * ratio);
  }

  canvas.width = targetWidth;
  canvas.height = targetHeight;

  // Draw original image
  const img = new Image();
  img.src = originalImage.dataURL;
  img.onload = () => {
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

    // Apply filters
    const filter = filterSelect.value;
    const intensity = parseInt(filterIntensitySlider.value) / 100; // 0-1
    if (filter !== 'none' && intensity > 0) {
      ctx.filter = getCSSFilter(filter, intensity);
      // Need to redraw with filter
      ctx.save();
      ctx.filter = getCSSFilter(filter, intensity);
      ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
      ctx.restore();
    }

    // Convert to blob based on format
    const format = formatSelect.value;
    let mimeType = 'image/png';
    let quality = parseInt(qualitySlider.value) / 100;
    switch (format) {
      case 'jpeg':
        mimeType = 'image/jpeg';
        break;
      case 'webp':
        mimeType = 'image/webp';
        break;
      case 'bmp':
        mimeType = 'image/bmp';
        break;
      default:
        mimeType = 'image/png';
    }

    canvas.toBlob((blob) => {
      transformedBlob = blob;
      updateDownloadButton();
    }, mimeType, quality);
  };
}

function getCSSFilter(filter, intensity) {
  switch (filter) {
    case 'grayscale':
      return `grayscale(${intensity})`;
    case 'sepia':
      return `sepia(${intensity})`;
    case 'invert':
      return `invert(${intensity})`;
    case 'blur':
      return `blur(${intensity * 8}px)`; // max 8px blur
    case 'sharpen':
      // Approximate sharpen with contrast and brightness adjustments
      return `contrast(${1 + intensity}) brightness(${1 + intensity * 0.5})`;
    default:
      return 'none';
  }
}

function updateDownloadButton() {
  if (transformedBlob) {
    downloadBtn.disabled = false;
    downloadBtn.href = URL.createObjectURL(transformedBlob);
    const format = formatSelect.value.toUpperCase();
    downloadBtn.download = `transformed.${format === 'JPEG' ? 'jpg' : format.toLowerCase()}`;
  } else {
    downloadBtn.disabled = true;
    downloadBtn.href = '';
    downloadBtn.download = '';
  }
}

/* ── Event listeners for controls ── */
formatSelect.addEventListener('change', () => {
  applyTransformations();
});
qualitySlider.addEventListener('input', () => {
  updateQualityDisplay();
  applyTransformations();
});
widthInput.addEventListener('change', applyTransformations);
heightInput.addEventListener('change', applyTransformations);
keepAspectCheckbox.addEventListener('change', applyTransformations);
filterSelect.addEventListener('change', () => {
  applyTransformations();
});
filterIntensitySlider.addEventListener('input', () => {
  updateFilterDisplay();
  applyTransformations();
});

/* ── Display updates ── */
function updateQualityDisplay() {
  qualityValue.textContent = `${qualitySlider.value}%`;
}
function updateFilterDisplay() {
  filterValue.textContent = filterIntensitySlider.value;
}

/* ── Service worker registration ── */
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('service-worker.js').catch(() => {});
  });
}

/* ── Auto-update copyright year ── */
const yearEl = document.getElementById('year');
if (yearEl) yearEl.textContent = new Date().getFullYear();