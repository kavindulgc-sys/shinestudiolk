const BOOKING_DAYS = 60;
const DEFAULT_WHATSAPP_NUMBER = '+94 766 997 303';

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
  const slots = {};
  for (let hour = 9; hour < 21; hour++) {
    slots[String(hour).padStart(2, '0') + ':00'] = 'available';
  }

  const weeklyDefaults = {
    0: { closed: ['09:00', '10:00'], booked: ['14:00', '15:00'] },
    1: { closed: [], booked: ['11:00'] },
    2: { closed: ['09:00'], booked: ['13:00', '16:00'] },
    3: { closed: [], booked: ['12:00'] },
    4: { closed: [], booked: ['18:00'] },
    5: { closed: [], booked: ['10:00', '17:00'] },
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

export function getDefaultData() {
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

export function normalizeSiteData(data = {}) {
  const bookingStartDate = data.bookingStartDate || todayValue();
  return {
    updatedAt: new Date().toISOString(),
    bookingStartDate,
    availability: buildTwoMonthAvailability(data.availability || {}, bookingStartDate),
    cases: Array.isArray(data.cases) && data.cases.length ? data.cases : defaultCaseStudies(),
    whatsappNumber: data.whatsappNumber || DEFAULT_WHATSAPP_NUMBER,
    slideshowImages: normalizedSlideshowImages(data.slideshowImages)
  };
}

export function jsonResponse(statusCode, body) {
  return {
    statusCode,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store'
    },
    body: JSON.stringify(body)
  };
}
