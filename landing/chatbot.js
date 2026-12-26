(() => {
  const STORAGE_KEY = 'sf_chatbot_history';
  const toggleBtn = document.getElementById('chatbotToggle');
  const heroBtn = document.getElementById('openChatFromHero');
  const chatWindow = document.getElementById('chatbotWindow');
  const closeBtn = document.getElementById('chatClose');
  const clearBtn = document.getElementById('chatClear');
  const badge = document.getElementById('fabBadge');
  const messagesEl = document.getElementById('chatMessages');
  const form = document.getElementById('chatForm');
  const input = document.getElementById('chatInput');
  const chips = document.querySelectorAll('#chatSuggestions .chip');

  if (!toggleBtn || !chatWindow || !messagesEl || !form || !input) return;

  const defaultGreeting = {
    role: 'bot',
    text: "Hi! I'm the SkillForge Course Assistant 👋\nI work both online & offline. Ask me about courses, batches, fees, placements, or how to open the Training Management Portal.",
  };

  function loadHistory() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
      return Array.isArray(saved) && saved.length > 0 ? saved : [defaultGreeting];
    } catch {
      return [defaultGreeting];
    }
  }

  function saveHistory(history) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(history.slice(-40)));
    } catch {
      // Ignore storage errors
    }
  }

  let history = loadHistory();

  function render() {
    messagesEl.innerHTML = '';
    history.forEach((entry) => {
      const bubble = document.createElement('div');
      bubble.className = `msg ${entry.role}`;
      bubble.textContent = entry.text;
      messagesEl.appendChild(bubble);
    });
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  function getReply(raw) {
    const text = raw.toLowerCase();

    if (/^(hi|hello|hey|good morning|good evening)/.test(text)) {
      return 'Hello! Looking for a specific course, batch timing, or placement details?';
    }
    if (text.includes('course') || text.includes('program') || text.includes('syllabus') || text.includes('offer')) {
      return 'We offer:\n• Full Stack Web Development (4 mo)\n• Data Science & Analytics (4 mo)\n• AI & Machine Learning (5 mo)\n• Digital Marketing Mastery (3 mo)\n• UI/UX Product Design (3 mo)\n• Cyber Security & Ethical Hacking (4 mo)';
    }
    if (text.includes('online') || text.includes('offline') || text.includes('hybrid') || text.includes('mode')) {
      return 'All courses run in both Live Online and Offline Classroom modes (weekday & weekend batches). Our Training Management Portal also works offline using local caching and auto-syncs when reconnected!';
    }
    if (text.includes('fee') || text.includes('price') || text.includes('cost') || text.includes('duration')) {
      return 'Course durations range from 3 to 5 months with flexible installment options. Use the "Request a Free Callback" form at the bottom of the page for exact fee quotes and scholarships.';
    }
    if (text.includes('placement') || text.includes('job') || text.includes('intern')) {
      return 'Every career track includes live capstone projects, internship guidance, resume reviews, mock interviews, and placement assistance with our 250+ hiring partners.';
    }
    if (text.includes('portal') || text.includes('app') || text.includes('dashboard') || text.includes('admin')) {
      return 'Click "Open Portal" in the top navbar (http://localhost:5173) to manage Subjects, Courses, Batches, and Students both online and offline.';
    }
    if (text.includes('contact') || text.includes('phone') || text.includes('email') || text.includes('location')) {
      return 'Email: admissions@skillforgeacademy.edu\nPhone: +91 98765 43210\nCampuses: Tech Park Hub & Central Metro Campus.';
    }
    return 'I can help with courses, online/offline batches, fees & duration, placements & internships, contact info, or launching the Training Management Portal. What would you like to know?';
  }

  function sendMessage(messageText) {
    const clean = messageText.trim();
    if (!clean) return;

    history.push({ role: 'user', text: clean });
    saveHistory(history);
    render();
    input.value = '';

    setTimeout(() => {
      history.push({ role: 'bot', text: getReply(clean) });
      saveHistory(history);
      render();
    }, 320);
  }

  function openChat() {
    chatWindow.hidden = false;
    if (badge) badge.style.display = 'none';
    render();
    input.focus();
  }

  toggleBtn.addEventListener('click', () => {
    if (chatWindow.hidden) {
      openChat();
    } else {
      chatWindow.hidden = true;
    }
  });

  if (heroBtn) heroBtn.addEventListener('click', openChat);
  if (closeBtn) closeBtn.addEventListener('click', () => { chatWindow.hidden = true; });
  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      history = [defaultGreeting];
      saveHistory(history);
      render();
    });
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    sendMessage(input.value);
  });

  chips.forEach((chip) => {
    chip.addEventListener('click', () => {
      sendMessage(chip.getAttribute('data-msg') || chip.textContent || '');
    });
  });

  render();
})();
