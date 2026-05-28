const links = document.querySelectorAll('.nav a');
const currentPage = document.body.dataset.page || 'home';

function updateActiveNav() {
  links.forEach(a => {
    const page = a.dataset.page;
    a.classList.toggle('active', page === currentPage);
  });
}
updateActiveNav();

const STORAGE_KEY = 'shineStudioWebsiteDataV1';
const ADMIN_LOGIN_KEY = 'shineStudioAdminLoggedIn';
const ADMIN_PASSWORD = 'shine2026';
const STUDIO_EMAIL = 'shine.studiolk@gmail.com';
const DEFAULT_WHATSAPP_NUMBER = '+94 766 997 303';
const FIXED_HOTLINE_NUMBER = '+94 766 997 303';
const BOOKING_DAYS = 60; // Two-month booking period
const API_GET_DATA = '/.netlify/functions/get-site-data';
const API_SAVE_DATA = '/.netlify/functions/save-site-data';
const ADMIN_PASSWORD_SESSION_KEY = 'shineStudioAdminPassword';
let onlineStorageReady = false;

const openingHour = 9;
const closingHour = 21; // last slot starts at 20:00 and ends at 21:00

function toDateValue(date) {
  const d = new Date(date);
  const tz = d.getTimezoneOffset() * 60000;
  return new Date(d - tz).toISOString().slice(0, 10);
}

function addDays(date, days) {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

function todayValue() {
  return toDateValue(new Date());
}

function maxBookingDateValue(startDateValue = todayValue()) {
  return toDateValue(addDays(new Date(startDateValue + 'T00:00:00'), BOOKING_DAYS));
}

function laterDateValue(dateA, dateB) {
  return dateA > dateB ? dateA : dateB;
}


function cleanPhoneNumber(value) {
  return String(value || '').replace(/[^+\d]/g, '');
}

function whatsappDigits(value) {
  let cleaned = cleanPhoneNumber(value);
  if (cleaned.startsWith('+')) cleaned = cleaned.slice(1);
  if (cleaned.startsWith('0')) cleaned = '94' + cleaned.slice(1);
  return cleaned;
}

function prettyPhoneNumber(value) {
  const cleaned = cleanPhoneNumber(value) || cleanPhoneNumber(DEFAULT_WHATSAPP_NUMBER);
  if (cleaned.startsWith('+94') && cleaned.length === 12) {
    return `${cleaned.slice(0, 3)} ${cleaned.slice(3, 6)} ${cleaned.slice(6, 9)} ${cleaned.slice(9)}`;
  }
  return cleaned || DEFAULT_WHATSAPP_NUMBER;
}

function updateContactLinks(data = loadSiteData()) {
  const hotlineNumber = prettyPhoneNumber(FIXED_HOTLINE_NUMBER);
  const hotlineHref = 'tel:' + cleanPhoneNumber(hotlineNumber);
  const whatsappNumber = prettyPhoneNumber(data.whatsappNumber || DEFAULT_WHATSAPP_NUMBER);
  const waHref = 'https://wa.me/' + whatsappDigits(whatsappNumber);

  // Hotline is fixed. Only the WhatsApp booking number is editable in developer.html.
  document.querySelectorAll('[data-hotline-link]').forEach(link => {
    link.href = hotlineHref;
    link.textContent = 'Hotline: ' + hotlineNumber;
  });
  document.querySelectorAll('[data-hotline-number]').forEach(el => {
    el.textContent = hotlineNumber;
    if (el.tagName === 'A') el.href = hotlineHref;
  });
  document.querySelectorAll('[data-whatsapp-link]').forEach(link => {
    link.href = waHref;
    link.target = '_blank';
    link.rel = 'noopener';
  });
}

function setupHomeSlideshow() {
  const slideshow = document.querySelector('[data-home-slideshow]');
  if (!slideshow) return;

  const slides = Array.from(slideshow.querySelectorAll('.home-slide'));
  const dots = Array.from(slideshow.querySelectorAll('[data-slide-dot]'));
  const prev = slideshow.querySelector('[data-slide-prev]');
  const next = slideshow.querySelector('[data-slide-next]');
  applyHomeSlideshowImages();

  let current = 0;
  let timer = null;

  function showSlide(index) {
    current = (index + slides.length) % slides.length;
    slides.forEach((slide, i) => slide.classList.toggle('active', i === current));
    dots.forEach((dot, i) => dot.classList.toggle('active', i === current));
  }

  function restartTimer() {
    if (timer) clearInterval(timer);
    timer = setInterval(() => showSlide(current + 1), 4500);
  }

  dots.forEach((dot, index) => {
    dot.addEventListener('click', () => {
      showSlide(index);
      restartTimer();
    });
  });

  if (prev) {
    prev.addEventListener('click', () => {
      showSlide(current - 1);
      restartTimer();
    });
  }

  if (next) {
    next.addEventListener('click', () => {
      showSlide(current + 1);
      restartTimer();
    });
  }

  showSlide(0);
  restartTimer();
}

function applyHomeSlideshowImages(data = loadSiteData()) {
  const slideshow = document.querySelector('[data-home-slideshow]');
  if (!slideshow) return;
  const slides = Array.from(slideshow.querySelectorAll('.home-slide'));
  const slideshowImages = normalizedSlideshowImages(data.slideshowImages);
  slides.forEach((slide, index) => {
    if (slideshowImages[index]) {
      slide.src = slideshowImages[index];
      slide.alt = `Shine Studio slideshow image ${index + 1}`;
    }
  });
}

function formatLongDate(dateStr) {
  const d = new Date(dateStr + 'T00:00:00');
  return new Intl.DateTimeFormat('en', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }).format(d);
}

function formatTime(time24) {
  const [h, m] = time24.split(':').map(Number);
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hr = ((h + 11) % 12) + 1;
  return `${hr}:${String(m).padStart(2, '0')} ${suffix}`;
}

function getSlotTimes() {
  const slotTimes = [];
  for (let hour = openingHour; hour < closingHour; hour++) {
    const start = String(hour).padStart(2, '0') + ':00';
    const end = String(hour + 1).padStart(2, '0') + ':00';
    slotTimes.push({ start, end, label: formatTime(start) + ' - ' + formatTime(end) });
  }
  return slotTimes;
}

function defaultSlideshowImages() {
  return [
    'assets/studio-view-1.jpg',
    'assets/studio-view-2.jpg',
    'assets/studio-view-3.jpg'
  ];
}

function normalizedSlideshowImages(images) {
  const defaults = defaultSlideshowImages();
  const provided = Array.isArray(images) ? images : [];
  return defaults.map((fallback, index) => {
    const value = String(provided[index] || '').trim();
    return value || fallback;
  });
}

function defaultCaseStudies() {
  return [
    {
      tag: 'Project 01',
      title: 'Vocal Session',
      categories: 'Recording, Editing',
      description: 'A focused session for vocal recording with clear monitoring and a clean workflow.',
      image: 'assets/studio-view-1.jpg'
    },
    {
      tag: 'Project 02',
      title: 'Beat & Arrangement',
      categories: 'Production, Arrangement',
      description: 'Creative support for building musical ideas into structured production-ready tracks.',
      image: 'assets/studio-view-3.jpg'
    },
    {
      tag: 'Project 03',
      title: 'Studio Branding',
      categories: 'Identity, Visuals',
      description: 'A bold visual identity that supports the studio’s professional and modern presence online.',
      image: 'assets/shine-logo.png'
    }
  ];
}

function defaultAvailabilityForDate(dateStr) {
  const day = new Date(dateStr + 'T00:00:00').getDay();
  const slotTimes = getSlotTimes();
  const slots = {};

  slotTimes.forEach(slot => {
    slots[slot.start] = 'available';
  });

  // Starter schedule. You can change every slot from developer.html.
  const weeklyDefaults = {
    0: { closed: ['09:00', '10:00'], booked: ['14:00', '15:00'] },
    1: { closed: [], booked: ['11:00'] },
    2: { closed: ['09:00'], booked: ['13:00', '16:00'] },
    3: { closed: [], booked: ['12:00'] },
    4: { closed: [], booked: ['18:00'] },
    5: { closed: ['21:00'], booked: ['10:00', '17:00'] },
    6: { closed: ['09:00', '20:00'], booked: ['15:00'] }
  };

  const rule = weeklyDefaults[day] || { closed: [], booked: [] };
  rule.closed.forEach(time => { if (slots[time]) slots[time] = 'closed'; });
  rule.booked.forEach(time => { if (slots[time]) slots[time] = 'booked'; });
  return slots;
}

function buildTwoMonthAvailability(existingAvailability = {}, startDateValue = todayValue()) {
  const availability = {};
  const startDate = new Date(startDateValue + 'T00:00:00');
  for (let i = 0; i <= BOOKING_DAYS; i++) {
    const dateStr = toDateValue(addDays(startDate, i));
    availability[dateStr] = {
      ...defaultAvailabilityForDate(dateStr),
      ...(existingAvailability[dateStr] || {})
    };
  }
  return availability;
}

function resetAvailabilityPeriod(startDateValue = todayValue()) {
  return {
    bookingStartDate: startDateValue,
    availability: buildTwoMonthAvailability({}, startDateValue)
  };
}

function getDefaultData() {
  const bookingStartDate = todayValue();
  return {
    updatedAt: new Date().toISOString(),
    bookingStartDate,
    availability: buildTwoMonthAvailability({}, bookingStartDate),
    cases: defaultCaseStudies(),
    whatsappNumber: DEFAULT_WHATSAPP_NUMBER,
    slideshowImages: defaultSlideshowImages()
  };
}

function getLocalSiteData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const saved = raw ? JSON.parse(raw) : {};
    const bookingStartDate = saved.bookingStartDate || todayValue();
    return {
      updatedAt: saved.updatedAt || new Date().toISOString(),
      bookingStartDate,
      availability: buildTwoMonthAvailability(saved.availability || {}, bookingStartDate),
      cases: Array.isArray(saved.cases) && saved.cases.length ? saved.cases : defaultCaseStudies(),
      whatsappNumber: saved.whatsappNumber || DEFAULT_WHATSAPP_NUMBER,
      slideshowImages: normalizedSlideshowImages(saved.slideshowImages)
    };
  } catch (error) {
    console.warn('Could not load Shine Studio saved data.', error);
    return getDefaultData();
  }
}

let siteDataCache = getLocalSiteData();

function normalizeSiteData(data = {}) {
  const bookingStartDate = data.bookingStartDate || todayValue();
  return {
    updatedAt: data.updatedAt || new Date().toISOString(),
    bookingStartDate,
    availability: buildTwoMonthAvailability(data.availability || {}, bookingStartDate),
    cases: Array.isArray(data.cases) && data.cases.length ? data.cases : defaultCaseStudies(),
    whatsappNumber: data.whatsappNumber || DEFAULT_WHATSAPP_NUMBER,
    slideshowImages: normalizedSlideshowImages(data.slideshowImages)
  };
}

function loadSiteData() {
  return siteDataCache;
}

function saveSiteData(data) {
  const cleanData = normalizeSiteData(data);
  siteDataCache = cleanData;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(cleanData));
  return cleanData;
}

async function loadSiteDataOnline() {
  try {
    const response = await fetch(API_GET_DATA, { cache: 'no-store' });
    if (!response.ok) throw new Error('Could not load online website data.');
    const remoteData = await response.json();
    onlineStorageReady = true;
    return saveSiteData(remoteData);
  } catch (error) {
    onlineStorageReady = false;
    console.warn('Using browser saved data because online storage is not available yet.', error);
    return loadSiteData();
  }
}

async function saveSiteDataOnline(data, password) {
  const cleanData = saveSiteData(data);
  const response = await fetch(API_SAVE_DATA, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Admin-Password': password || sessionStorage.getItem(ADMIN_PASSWORD_SESSION_KEY) || ''
    },
    body: JSON.stringify(cleanData)
  });

  if (!response.ok) {
    let message = 'Could not save website data online.';
    try {
      const details = await response.json();
      if (details && details.error) message = details.error;
    } catch (_) {}
    throw new Error(message);
  }

  onlineStorageReady = true;
  const saved = await response.json();
  return saveSiteData(saved);
}


function statusLabel(status) {
  if (status === 'available') return 'Available';
  if (status === 'booked') return 'Booked';
  return 'Not available';
}

function getCaseImage(imageValue) {
  return imageValue && String(imageValue).trim() ? String(imageValue).trim() : 'assets/shine-logo.png';
}

function escapeAttribute(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function renderPublicCases() {
  const caseGrid = document.getElementById('case-grid');
  if (!caseGrid) return;

  const data = loadSiteData();
  caseGrid.innerHTML = '';

  data.cases.forEach(item => {
    const categories = String(item.categories || '')
      .split(',')
      .map(cat => cat.trim())
      .filter(Boolean);

    const article = document.createElement('article');
    article.className = 'case-card';
    article.innerHTML = `
      <div class="thumb"><img src="${getCaseImage(item.image)}" alt="${item.title || 'Shine Studio project'}"></div>
      <div class="content">
        <span class="tag">${item.tag || 'Project'}</span>
        <h3>${item.title || 'Untitled Project'}</h3>
        <div class="meta">${categories.map(cat => `<span class="tag">${cat}</span>`).join('')}</div>
        <p>${item.description || ''}</p>
      </div>
    `;
    caseGrid.appendChild(article);
  });
}

function setupBookingPage() {
  const bookingRoot = document.querySelector('[data-booking-root]');
  if (!bookingRoot) return;

  let siteData = loadSiteData();
  const slotTimes = getSlotTimes();

  const dateInput = document.getElementById('booking-date');
  const nameInput = document.getElementById('guest-name');
  const phoneInput = document.getElementById('guest-phone');
  const noteInput = document.getElementById('guest-note');
  const selectedDisplay = document.getElementById('selected-slot');
  const slotGrid = document.getElementById('slot-grid');
  const selectedDateDisplay = document.getElementById('selected-date');
  const requestBtn = document.getElementById('send-request');
  const whatsappBtn = document.getElementById('send-whatsapp');
  const resetBtn = document.getElementById('clear-selection');

  function updateBookingDateLimits() {
    const startDate = siteData.bookingStartDate || todayValue();
    const minimumSelectableDate = laterDateValue(todayValue(), startDate);
    dateInput.min = minimumSelectableDate;
    dateInput.max = maxBookingDateValue(startDate);
    dateInput.value = minimumSelectableDate > dateInput.max ? dateInput.max : minimumSelectableDate;
  }

  updateBookingDateLimits();

  let selectedSlot = null;

  function getSlotStatus(dateStr, startTime) {
    const dayAvailability = siteData.availability[dateStr] || defaultAvailabilityForDate(dateStr);
    return dayAvailability[startTime] || 'available';
  }

  function renderSlots() {
    siteData = loadSiteData();
    const startDate = siteData.bookingStartDate || todayValue();
    dateInput.min = laterDateValue(todayValue(), startDate);
    dateInput.max = maxBookingDateValue(startDate);
    const dateStr = dateInput.value;
    if (!dateStr) return;

    selectedDateDisplay.textContent = formatLongDate(dateStr);
    slotGrid.innerHTML = '';
    selectedSlot = null;
    selectedDisplay.value = 'No slot selected yet';

    slotTimes.forEach(slot => {
      const status = getSlotStatus(dateStr, slot.start);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `slot ${status}`;
      btn.innerHTML = `<span class="time">${slot.label}</span><span class="status">${statusLabel(status)}</span>`;
      btn.disabled = status !== 'available';
      btn.addEventListener('click', () => {
        selectedSlot = { date: dateStr, ...slot };
        document.querySelectorAll('.slot.selected').forEach(el => el.classList.remove('selected'));
        btn.classList.add('selected');
        selectedDisplay.value = `${formatLongDate(dateStr)} • ${slot.label}`;
      });
      slotGrid.appendChild(btn);
    });
  }

  dateInput.addEventListener('change', renderSlots);
  resetBtn.addEventListener('click', () => {
    selectedSlot = null;
    selectedDisplay.value = 'No slot selected yet';
    nameInput.value = '';
    phoneInput.value = '';
    noteInput.value = '';
    renderSlots();
  });

  function getBookingRequestText() {
    const name = nameInput.value.trim();
    const phone = phoneInput.value.trim();
    const note = noteInput.value.trim();

    if (!selectedSlot) {
      alert('Please select an available time slot first.');
      return null;
    }
    if (!name || !phone) {
      alert('Please enter your name and contact number.');
      return null;
    }

    return [
      'Hello Shine Studio,',
      '',
      'I would like to request a booking.',
      '',
      `Name: ${name}`,
      `Contact Number: ${phone}`,
      `Requested Date: ${formatLongDate(selectedSlot.date)}`,
      `Time Period: ${selectedSlot.label}`,
      note ? `Message: ${note}` : ''
    ].filter(Boolean).join('\n');
  }

  requestBtn.addEventListener('click', () => {
    const body = getBookingRequestText();
    if (!body) return;
    const subject = `Booking Request - Shine Studio`;
    const mailto = `mailto:${STUDIO_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    window.location.href = mailto;
  });

  if (whatsappBtn) {
    whatsappBtn.addEventListener('click', () => {
      const body = getBookingRequestText();
      if (!body) return;
      const latestData = loadSiteData();
      const waNumber = whatsappDigits(latestData.whatsappNumber || DEFAULT_WHATSAPP_NUMBER);
      window.open(`https://wa.me/${waNumber}?text=${encodeURIComponent(body)}`, '_blank', 'noopener');
    });
  }

  renderSlots();
  loadSiteDataOnline().then(() => {
    siteData = loadSiteData();
    updateBookingDateLimits();
    renderSlots();
  });
}

function setupDeveloperPage() {
  const adminRoot = document.querySelector('[data-admin-root]');
  if (!adminRoot) return;

  let siteData = loadSiteData();
  let selectedDate = todayValue();
  const slotTimes = getSlotTimes();

  const loginPanel = document.getElementById('admin-login-panel');
  const editorPanel = document.getElementById('admin-editor-panel');
  const passwordInput = document.getElementById('admin-password');
  const loginBtn = document.getElementById('admin-login-btn');
  const logoutBtn = document.getElementById('admin-logout-btn');
  const loginError = document.getElementById('admin-login-error');
  const adminDate = document.getElementById('admin-date');
  const periodStartDate = document.getElementById('period-start-date');
  const resetPeriodBtn = document.getElementById('reset-period');
  const periodSummary = document.getElementById('period-summary');
  const adminSlotGrid = document.getElementById('admin-slot-grid');
  const adminDateTitle = document.getElementById('admin-date-title');
  const saveAvailabilityBtn = document.getElementById('save-availability');
  const closeAllBtn = document.getElementById('close-all-slots');
  const openAllBtn = document.getElementById('open-all-slots');
  const resetDefaultBtn = document.getElementById('reset-default-slots');
  const caseList = document.getElementById('admin-case-list');
  const addCaseBtn = document.getElementById('add-case');
  const saveCasesBtn = document.getElementById('save-cases');
  const resetCasesBtn = document.getElementById('reset-cases');
  const slideshowList = document.getElementById('admin-slideshow-list');
  const saveSlideshowBtn = document.getElementById('save-slideshow');
  const resetSlideshowBtn = document.getElementById('reset-slideshow');
  const whatsappNumberInput = document.getElementById('whatsapp-number');
  const saveWhatsappBtn = document.getElementById('save-whatsapp-number');
  const exportBtn = document.getElementById('export-data');
  const importInput = document.getElementById('import-data');
  const adminStatus = document.getElementById('admin-status');

  function setStatus(message) {
    adminStatus.textContent = message;
    clearTimeout(setStatus.timer);
    setStatus.timer = setTimeout(() => { adminStatus.textContent = ''; }, 3500);
  }

  function isLoggedIn() {
    return sessionStorage.getItem(ADMIN_LOGIN_KEY) === 'yes';
  }

  function showEditor() {
    loginPanel.hidden = true;
    editorPanel.hidden = false;
    const bookingStartDate = siteData.bookingStartDate || todayValue();
    periodStartDate.value = bookingStartDate;
    periodSummary.textContent = `${formatLongDate(bookingStartDate)} to ${formatLongDate(maxBookingDateValue(bookingStartDate))}`;
    adminDate.min = bookingStartDate;
    adminDate.max = maxBookingDateValue(bookingStartDate);
    selectedDate = laterDateValue(selectedDate, bookingStartDate);
    if (selectedDate > adminDate.max) selectedDate = bookingStartDate;
    adminDate.value = selectedDate;
    renderAdminSlots();
    renderCaseEditor();
    renderSlideshowEditor();
    if (whatsappNumberInput) whatsappNumberInput.value = prettyPhoneNumber(siteData.whatsappNumber || DEFAULT_WHATSAPP_NUMBER);
  }

  function showLogin() {
    loginPanel.hidden = false;
    editorPanel.hidden = true;
  }

  loginBtn.addEventListener('click', async () => {
    const enteredPassword = passwordInput.value;
    if (enteredPassword === ADMIN_PASSWORD) {
      sessionStorage.setItem(ADMIN_LOGIN_KEY, 'yes');
      sessionStorage.setItem(ADMIN_PASSWORD_SESSION_KEY, enteredPassword);
      passwordInput.value = '';
      loginError.textContent = '';
      siteData = await loadSiteDataOnline();
      showEditor();
    } else {
      loginError.textContent = 'Wrong password. Please try again.';
    }
  });

  passwordInput.addEventListener('keydown', event => {
    if (event.key === 'Enter') loginBtn.click();
  });

  logoutBtn.addEventListener('click', () => {
    sessionStorage.removeItem(ADMIN_LOGIN_KEY);
    sessionStorage.removeItem(ADMIN_PASSWORD_SESSION_KEY);
    showLogin();
  });

  function getSelectedDateSlots() {
    if (!siteData.availability[selectedDate]) {
      siteData.availability[selectedDate] = defaultAvailabilityForDate(selectedDate);
    }
    return siteData.availability[selectedDate];
  }

  function renderAdminSlots() {
    selectedDate = adminDate.value || todayValue();
    adminDateTitle.textContent = formatLongDate(selectedDate);
    adminSlotGrid.innerHTML = '';
    const slots = getSelectedDateSlots();

    slotTimes.forEach(slot => {
      const row = document.createElement('div');
      row.className = 'admin-slot-row';
      row.innerHTML = `
        <strong>${slot.label}</strong>
        <select aria-label="Status for ${slot.label}" data-slot-time="${slot.start}">
          <option value="available">Available</option>
          <option value="booked">Booked</option>
          <option value="closed">Not available</option>
        </select>
      `;
      const select = row.querySelector('select');
      select.value = slots[slot.start] || 'available';
      select.addEventListener('change', () => {
        slots[slot.start] = select.value;
      });
      adminSlotGrid.appendChild(row);
    });
  }

  adminDate.addEventListener('change', renderAdminSlots);

  saveAvailabilityBtn.addEventListener('click', async () => {
    try {
      siteData = await saveSiteDataOnline(siteData);
      setStatus('Availability saved online successfully.');
    } catch (error) {
      setStatus(error.message + ' Browser copy saved only.');
    }
  });

  closeAllBtn.addEventListener('click', () => {
    const slots = getSelectedDateSlots();
    slotTimes.forEach(slot => { slots[slot.start] = 'closed'; });
    renderAdminSlots();
    setStatus('All slots changed to Not available. Click Save Availability to keep it.');
  });

  openAllBtn.addEventListener('click', () => {
    const slots = getSelectedDateSlots();
    slotTimes.forEach(slot => { slots[slot.start] = 'available'; });
    renderAdminSlots();
    setStatus('All slots changed to Available. Click Save Availability to keep it.');
  });

  resetDefaultBtn.addEventListener('click', () => {
    siteData.availability[selectedDate] = defaultAvailabilityForDate(selectedDate);
    renderAdminSlots();
    setStatus('Selected date reset to the default schedule. Click Save Availability to keep it.');
  });


  resetPeriodBtn.addEventListener('click', async () => {
    const newStartDate = periodStartDate.value || todayValue();
    if (!confirm(`Reset the full 60-day availability period from ${formatLongDate(newStartDate)}? This will clear the previous availability schedule.`)) return;
    const freshPeriod = resetAvailabilityPeriod(newStartDate);
    siteData.bookingStartDate = freshPeriod.bookingStartDate;
    siteData.availability = freshPeriod.availability;
    selectedDate = newStartDate;
    try {
      siteData = await saveSiteDataOnline(siteData);
      showEditor();
      setStatus(`60-day period reset online from ${formatLongDate(newStartDate)}.`);
    } catch (error) {
      siteData = saveSiteData(siteData);
      showEditor();
      setStatus(error.message + ' Browser copy saved only.');
    }
  });

  function renderSlideshowEditor() {
    if (!slideshowList) return;
    siteData.slideshowImages = normalizedSlideshowImages(siteData.slideshowImages);
    slideshowList.innerHTML = '';

    siteData.slideshowImages.forEach((imageValue, index) => {
      const card = document.createElement('div');
      card.className = 'admin-case-item';
      card.innerHTML = `
        <div class="admin-case-head">
          <strong>Homepage Slide ${index + 1}</strong>
        </div>
        <div class="field"><label>Image path or uploaded image</label><input data-slide-field="${index}" value="${escapeAttribute(imageValue || '')}" placeholder="assets/studio-view-${index + 1}.jpg or upload an image below"></div>
        <div class="case-image-tools">
          <div class="case-image-preview"><img src="${getCaseImage(imageValue)}" alt="Homepage slide ${index + 1} preview"></div>
          <div class="case-image-actions">
            <label class="btn btn-dark" for="slide-image-upload-${index}">Upload Slide Image</label>
            <input id="slide-image-upload-${index}" type="file" accept="image/*" hidden data-slide-upload="${index}">
            <button type="button" class="btn btn-dark clear-slide-image">Reset Image</button>
            <small>Only 3 slideshow images are used on the home page.</small>
          </div>
        </div>
      `;

      const imageInput = card.querySelector('[data-slide-field]');
      const previewImg = card.querySelector('.case-image-preview img');
      imageInput.addEventListener('input', () => {
        siteData.slideshowImages[index] = imageInput.value;
        previewImg.src = getCaseImage(imageInput.value);
      });

      card.querySelector('[data-slide-upload]').addEventListener('change', event => {
        const file = event.target.files[0];
        if (!file) return;
        if (!file.type.startsWith('image/')) {
          alert('Please choose an image file.');
          event.target.value = '';
          return;
        }
        if (file.size > 900000) {
          alert('This image is quite large. Please use an image under 900 KB for a faster website.');
        }
        const reader = new FileReader();
        reader.onload = () => {
          siteData.slideshowImages[index] = reader.result;
          imageInput.value = reader.result;
          previewImg.src = reader.result;
          setStatus('Slideshow image added. Click Save Slideshow Images to keep it.');
        };
        reader.readAsDataURL(file);
      });

      card.querySelector('.clear-slide-image').addEventListener('click', () => {
        const fallback = defaultSlideshowImages()[index];
        siteData.slideshowImages[index] = fallback;
        imageInput.value = fallback;
        previewImg.src = fallback;
        setStatus('Slide image reset. Click Save Slideshow Images to keep it.');
      });

      slideshowList.appendChild(card);
    });
  }

  function renderCaseEditor() {
    caseList.innerHTML = '';
    siteData.cases.forEach((item, index) => {
      const card = document.createElement('div');
      card.className = 'admin-case-item';
      card.innerHTML = `
        <div class="admin-case-head">
          <strong>Case Study ${index + 1}</strong>
          <button type="button" class="btn btn-dark remove-case" data-index="${index}">Remove</button>
        </div>
        <div class="field"><label>Small Tag</label><input data-case-field="tag" value="${item.tag || ''}" placeholder="Project 01"></div>
        <div class="field"><label>Title</label><input data-case-field="title" value="${item.title || ''}" placeholder="Vocal Session"></div>
        <div class="field"><label>Categories</label><input data-case-field="categories" value="${item.categories || ''}" placeholder="Recording, Editing"></div>
        <div class="field"><label>Description</label><textarea data-case-field="description" placeholder="Write project details">${item.description || ''}</textarea></div>
        <div class="field"><label>Image path or uploaded image</label><input data-case-field="image" value="${escapeAttribute(item.image || '')}" placeholder="assets/studio-view-1.jpg or upload an image below"></div>
        <div class="case-image-tools">
          <div class="case-image-preview"><img src="${getCaseImage(item.image)}" alt="Case study image preview"></div>
          <div class="case-image-actions">
            <label class="btn btn-dark" for="case-image-upload-${index}">Upload Image</label>
            <input id="case-image-upload-${index}" type="file" accept="image/*" hidden data-case-upload="${index}">
            <button type="button" class="btn btn-dark clear-case-image">Clear Image</button>
            <small>For best loading speed, use JPG/WebP images under 500 KB.</small>
          </div>
        </div>
      `;

      card.querySelectorAll('[data-case-field]').forEach(input => {
        input.addEventListener('input', () => {
          siteData.cases[index][input.dataset.caseField] = input.value;
        });
      });

      const imageInput = card.querySelector('[data-case-field="image"]');
      const previewImg = card.querySelector('.case-image-preview img');
      imageInput.addEventListener('input', () => {
        previewImg.src = getCaseImage(imageInput.value);
      });

      card.querySelector('[data-case-upload]').addEventListener('change', event => {
        const file = event.target.files[0];
        if (!file) return;
        if (!file.type.startsWith('image/')) {
          alert('Please choose an image file.');
          event.target.value = '';
          return;
        }
        if (file.size > 900000) {
          alert('This image is quite large. Please use an image under 900 KB for a faster website.');
        }
        const reader = new FileReader();
        reader.onload = () => {
          siteData.cases[index].image = reader.result;
          imageInput.value = reader.result;
          previewImg.src = reader.result;
          setStatus('Image added. Click Save Case Studies to keep it.');
        };
        reader.readAsDataURL(file);
      });

      card.querySelector('.clear-case-image').addEventListener('click', () => {
        siteData.cases[index].image = '';
        imageInput.value = '';
        previewImg.src = getCaseImage('');
        setStatus('Image cleared. Click Save Case Studies to keep it.');
      });

      card.querySelector('.remove-case').addEventListener('click', () => {
        siteData.cases.splice(index, 1);
        renderCaseEditor();
      });

      caseList.appendChild(card);
    });
  }

  addCaseBtn.addEventListener('click', () => {
    siteData.cases.push({
      tag: `Project ${String(siteData.cases.length + 1).padStart(2, '0')}`,
      title: 'New Case Study',
      categories: 'Recording, Production',
      description: 'Add your new project description here.',
      image: 'assets/studio-view-1.jpg'
    });
    renderCaseEditor();
  });

  saveCasesBtn.addEventListener('click', async () => {
    try {
      siteData = await saveSiteDataOnline(siteData);
      renderPublicCases();
      setStatus('Case studies saved online successfully.');
    } catch (error) {
      renderPublicCases();
      setStatus(error.message + ' Browser copy saved only.');
    }
  });

  resetCasesBtn.addEventListener('click', () => {
    if (!confirm('Reset all case studies to the original examples?')) return;
    siteData.cases = defaultCaseStudies();
    saveSiteDataOnline(siteData).then(saved => {
      siteData = saved;
      renderCaseEditor();
      setStatus('Case studies reset online.');
    }).catch(error => {
      siteData = saveSiteData(siteData);
      renderCaseEditor();
      setStatus(error.message + ' Browser copy saved only.');
    });
  });

  if (saveSlideshowBtn) {
    saveSlideshowBtn.addEventListener('click', async () => {
      siteData.slideshowImages = normalizedSlideshowImages(siteData.slideshowImages);
      try {
        siteData = await saveSiteDataOnline(siteData);
        setStatus('Slideshow images saved online successfully. Refresh the home page to see the changes.');
      } catch (error) {
        setStatus(error.message + ' Browser copy saved only.');
      }
    });
  }

  if (resetSlideshowBtn) {
    resetSlideshowBtn.addEventListener('click', () => {
      if (!confirm('Reset the 3 home page slideshow images to the original studio images?')) return;
      siteData.slideshowImages = defaultSlideshowImages();
      saveSiteDataOnline(siteData).then(saved => {
        siteData = saved;
        renderSlideshowEditor();
        setStatus('Slideshow images reset online.');
      }).catch(error => {
        siteData = saveSiteData(siteData);
        renderSlideshowEditor();
        setStatus(error.message + ' Browser copy saved only.');
      });
    });
  }

  exportBtn.addEventListener('click', () => {
    siteData = saveSiteData(siteData);
    const blob = new Blob([JSON.stringify(siteData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'shine-studio-website-data.json';
    a.click();
    URL.revokeObjectURL(url);
    setStatus('Website data exported.');
  });


  if (saveWhatsappBtn) {
    saveWhatsappBtn.addEventListener('click', async () => {
      const rawNumber = whatsappNumberInput.value.trim();
      if (!rawNumber) {
        alert('Please enter the WhatsApp number.');
        return;
      }
      if (whatsappDigits(rawNumber).length < 9) {
        alert('Please enter a valid WhatsApp number with country code, for example +94 766 997 303.');
        return;
      }
      siteData.whatsappNumber = prettyPhoneNumber(rawNumber);
      whatsappNumberInput.value = siteData.whatsappNumber;
      try {
        siteData = await saveSiteDataOnline(siteData);
        updateContactLinks(siteData);
        setStatus('WhatsApp number saved online successfully.');
      } catch (error) {
        siteData = saveSiteData(siteData);
        updateContactLinks(siteData);
        setStatus(error.message + ' Browser copy saved only.');
      }
    });
  }

  importInput.addEventListener('change', event => {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const imported = JSON.parse(reader.result);
        siteData = await saveSiteDataOnline({
          bookingStartDate: imported.bookingStartDate || todayValue(),
          availability: imported.availability || {},
          cases: imported.cases || defaultCaseStudies(),
          whatsappNumber: imported.whatsappNumber || siteData.whatsappNumber || DEFAULT_WHATSAPP_NUMBER,
          slideshowImages: imported.slideshowImages || siteData.slideshowImages || defaultSlideshowImages()
        });
        renderAdminSlots();
        renderCaseEditor();
        renderSlideshowEditor();
        setStatus('Website data imported and saved online successfully.');
      } catch (error) {
        alert('Could not import this file. Please use a valid Shine Studio JSON export.');
      }
    };
    reader.readAsText(file);
  });

  isLoggedIn() ? showEditor() : showLogin();
}

updateContactLinks();
setupHomeSlideshow();
setupBookingPage();
renderPublicCases();
setupDeveloperPage();

loadSiteDataOnline().then(data => {
  updateContactLinks(data);
  applyHomeSlideshowImages(data);
  renderPublicCases();
});

const yearEl = document.getElementById('current-year');
if (yearEl) yearEl.textContent = new Date().getFullYear();
