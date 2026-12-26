(() => {
  const CACHE_KEY = 'cm_offline_courses_cache';
  let authMode = 'login';
  let currentUser = null;

  const landingView = document.getElementById('landingView');
  const authView = document.getElementById('authView');
  const appView = document.getElementById('appView');

  const showView = (view) => {
    landingView.hidden = view !== 'landing';
    authView.hidden = view !== 'auth';
    appView.hidden = view !== 'app';
  };

  const setAuthMode = (mode) => {
    authMode = mode;
    document.getElementById('tabLogin').classList.toggle('active', mode === 'login');
    document.getElementById('tabSignup').classList.toggle('active', mode === 'signup');
    document.getElementById('nameField').hidden = mode !== 'signup';
    document.getElementById('authTitle').textContent =
      mode === 'login' ? 'Log in to Course Manager' : 'Create your account';
    document.getElementById('authSubmitBtn').textContent =
      mode === 'login' ? 'Log in' : 'Sign up';
    document.getElementById('authError').hidden = true;
  };

  const showNotice = (msg) => {
    const el = document.getElementById('appNotice');
    el.textContent = msg;
    el.hidden = !msg;
    if (msg) setTimeout(() => { el.hidden = true; }, 3500);
  };

  const showAppError = (msg) => {
    const el = document.getElementById('appError');
    el.textContent = msg;
    el.hidden = !msg;
  };

  async function api(url, options = {}) {
    const res = await fetch(url, {
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
      ...options,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
    return data;
  }

  function renderCourses({ myData = [], sharedWithMe = [] }) {
    const myEl = document.getElementById('myDataList');
    const sharedEl = document.getElementById('sharedList');
    myEl.innerHTML = '';
    sharedEl.innerHTML = '';

    if (myData.length === 0) {
      myEl.innerHTML = '<p class="muted">No courses yet. Add your first course above.</p>';
    } else {
      myData.forEach((c) => {
        const row = document.createElement('div');
        row.className = 'course-row';
        const sharesHtml = (c.shares || [])
          .map(
            (s) =>
              `<span class="badge ${s.role}">${s.email} (${s.role}) <button type="button" data-unshare="${c.id}:${s.userId}" style="border:none;background:none;cursor:pointer;font-weight:700;">×</button></span>`
          )
          .join(' ');
        row.innerHTML = `
          <div class="course-row-head">
            <div>
              <strong>${c.name}</strong> ${c.code ? `<span class="badge">${c.code}</span>` : ''}
              <div class="muted">${c.credits || 0} credits${c.description ? ' · ' + c.description : ''}</div>
            </div>
            <div>
              <button type="button" class="btn btn-outline btn-sm" data-edit='${JSON.stringify(c)}'>Edit</button>
              <button type="button" class="btn btn-danger btn-sm" data-del="${c.id}">Delete</button>
            </div>
          </div>
          <div class="share-bar">
            <input type="email" placeholder="Share with email" data-share-email="${c.id}" />
            <select data-share-role="${c.id}">
              <option value="viewer">Viewer</option>
              <option value="admin">Admin</option>
            </select>
            <button type="button" class="btn btn-secondary btn-sm" data-share-btn="${c.id}">Share</button>
            ${sharesHtml}
          </div>
        `;
        myEl.appendChild(row);
      });
    }

    if (sharedWithMe.length === 0) {
      sharedEl.innerHTML = '<p class="muted">No courses have been shared with you yet.</p>';
    } else {
      sharedWithMe.forEach((c) => {
        const row = document.createElement('div');
        row.className = 'course-row shared';
        const editBtn =
          c.role === 'admin'
            ? `<button type="button" class="btn btn-outline btn-sm" data-edit='${JSON.stringify(c)}'>Edit</button>`
            : '';
        row.innerHTML = `
          <div class="course-row-head">
            <div>
              <strong>${c.name}</strong> ${c.code ? `<span class="badge">${c.code}</span>` : ''}
              <span class="badge ${c.role}">${c.role}</span>
              <div class="muted">Owner: ${c.ownerName} · ${c.credits || 0} credits${c.description ? ' · ' + c.description : ''}</div>
            </div>
            <div>${editBtn}</div>
          </div>
        `;
        sharedEl.appendChild(row);
      });
    }

    document.querySelectorAll('[data-edit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const c = JSON.parse(btn.getAttribute('data-edit'));
        document.getElementById('editCourseId').value = c.id;
        document.getElementById('courseName').value = c.name || '';
        document.getElementById('courseCode').value = c.code || '';
        document.getElementById('courseCredits').value = c.credits || '';
        document.getElementById('courseDesc').value = c.description || '';
        document.getElementById('courseFormTitle').textContent = 'Edit course';
        document.getElementById('cancelEditBtn').hidden = false;
      });
    });

    document.querySelectorAll('[data-del]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try {
          await api(`/api/courses/${btn.getAttribute('data-del')}`, { method: 'DELETE' });
          showNotice('Course deleted.');
          await loadCourses();
        } catch (err) {
          showAppError(err.message);
        }
      });
    });

    document.querySelectorAll('[data-share-btn]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-share-btn');
        const email = document.querySelector(`[data-share-email="${id}"]`).value.trim();
        const role = document.querySelector(`[data-share-role="${id}"]`).value;
        try {
          await api(`/api/courses/${id}/shares`, {
            method: 'POST',
            body: JSON.stringify({ email, role }),
          });
          showNotice(`Shared with ${email} as ${role}.`);
          await loadCourses();
        } catch (err) {
          showAppError(err.message);
        }
      });
    });

    document.querySelectorAll('[data-unshare]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const [courseId, userId] = btn.getAttribute('data-unshare').split(':');
        try {
          await api(`/api/courses/${courseId}/shares/${userId}`, { method: 'DELETE' });
          showNotice('Access removed.');
          await loadCourses();
        } catch (err) {
          showAppError(err.message);
        }
      });
    });
  }

  async function loadCourses() {
    showAppError('');
    try {
      const data = await api('/api/courses');
      try { localStorage.setItem(`${CACHE_KEY}_${currentUser.id}`, JSON.stringify(data)); } catch {}
      renderCourses(data);
    } catch (err) {
      const cached = localStorage.getItem(`${CACHE_KEY}_${currentUser.id}`);
      if (cached) {
        renderCourses(JSON.parse(cached));
        showNotice('Offline mode: showing cached records.');
      } else {
        showAppError(err.message);
      }
    }
  }

  // Wire navigation & auth buttons
  const openAuth = (mode) => { setAuthMode(mode); showView('auth'); };
  document.getElementById('navLoginBtn').addEventListener('click', () => openAuth('login'));
  document.getElementById('navSignupBtn').addEventListener('click', () => openAuth('signup'));
  document.getElementById('heroLoginBtn').addEventListener('click', () => openAuth('login'));
  document.getElementById('heroSignupBtn').addEventListener('click', () => openAuth('signup'));
  document.getElementById('authBackBtn').addEventListener('click', () => showView('landing'));
  document.getElementById('tabLogin').addEventListener('click', () => setAuthMode('login'));
  document.getElementById('tabSignup').addEventListener('click', () => setAuthMode('signup'));

  document.getElementById('authForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errEl = document.getElementById('authError');
    errEl.hidden = true;
    const payload = {
      name: document.getElementById('authName').value.trim(),
      email: document.getElementById('authEmail').value.trim(),
      password: document.getElementById('authPassword').value,
    };
    try {
      const res = await api(authMode === 'login' ? '/api/auth/login' : '/api/auth/signup', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      currentUser = res.user;
      document.getElementById('userLabel').textContent = `${currentUser.name} (${currentUser.email})`;
      showView('app');
      await loadCourses();
    } catch (err) {
      errEl.textContent = err.message;
      errEl.hidden = false;
    }
  });

  document.getElementById('logoutBtn').addEventListener('click', async () => {
    try { await api('/api/auth/logout', { method: 'POST' }); } catch {}
    currentUser = null;
    showView('landing');
  });

  document.getElementById('cancelEditBtn').addEventListener('click', () => {
    document.getElementById('courseForm').reset();
    document.getElementById('editCourseId').value = '';
    document.getElementById('courseFormTitle').textContent = 'Add a course';
    document.getElementById('cancelEditBtn').hidden = true;
  });

  document.getElementById('courseForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('editCourseId').value;
    const payload = {
      name: document.getElementById('courseName').value.trim(),
      code: document.getElementById('courseCode').value.trim(),
      credits: Number(document.getElementById('courseCredits').value || 0),
      description: document.getElementById('courseDesc').value.trim(),
    };
    try {
      if (id) {
        await api(`/api/courses/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
        showNotice('Course updated.');
      } else {
        await api('/api/courses', { method: 'POST', body: JSON.stringify(payload) });
        showNotice('Course saved.');
      }
      document.getElementById('cancelEditBtn').click();
      await loadCourses();
    } catch (err) {
      showAppError(err.message);
    }
  });

  // Restore session if already logged in
  api('/api/auth/me')
    .then((res) => {
      currentUser = res.user;
      document.getElementById('userLabel').textContent = `${currentUser.name} (${currentUser.email})`;
      showView('app');
      return loadCourses();
    })
    .catch(() => showView('landing'));
})();
