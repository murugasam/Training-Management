// Mobile navigation toggle
const menuToggle = document.getElementById('menuToggle');
const navLinks = document.getElementById('navLinks');

if (menuToggle && navLinks) {
  menuToggle.addEventListener('click', () => {
    navLinks.classList.toggle('open');
  });

  navLinks.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => navLinks.classList.remove('open'));
  });
}

// Course category filtering
const filterButtons = document.querySelectorAll('#courseFilters .filter-btn');
const courseCards = document.querySelectorAll('#coursesGrid .course-card');

filterButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    filterButtons.forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    const filter = btn.getAttribute('data-filter');

    courseCards.forEach((card) => {
      const category = card.getAttribute('data-category');
      const show = filter === 'all' || category === filter;
      card.style.display = show ? 'flex' : 'none';
    });
  });
});

// FAQ accordion
document.querySelectorAll('.faq-q').forEach((button) => {
  button.addEventListener('click', () => {
    const item = button.parentElement;
    if (item) item.classList.toggle('open');
  });
});

// Pre-fill course when clicking "Enquire Now"
document.querySelectorAll('.enroll-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const course = btn.getAttribute('data-course') || '';
    const select = document.getElementById('leadCourse');
    if (select) select.value = course;
    const contact = document.getElementById('contact');
    if (contact) contact.scrollIntoView({ behavior: 'smooth' });
  });
});

// Offline-capable contact callback form
const contactForm = document.getElementById('contactForm');
const formStatus = document.getElementById('formStatus');

if (contactForm && formStatus) {
  contactForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const lead = {
      name: document.getElementById('leadName').value.trim(),
      phone: document.getElementById('leadPhone').value.trim(),
      course: document.getElementById('leadCourse').value,
      savedAt: new Date().toISOString(),
    };

    try {
      const existing = JSON.parse(localStorage.getItem('sf_inquiries') || '[]');
      existing.push(lead);
      localStorage.setItem('sf_inquiries', JSON.stringify(existing));
    } catch {
      // Ignore storage errors
    }

    const modeNote = navigator.onLine ? '' : ' (saved offline)';
    formStatus.textContent = `Thanks, ${lead.name}! We received your request for ${lead.course}${modeNote}.`;
    contactForm.reset();
  });
}
