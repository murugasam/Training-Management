const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cm-test-'));
process.env.DATA_DIR = tmpDir;

const { createApp } = require('../server');

async function jsonReq(baseUrl, method, url, token, body) {
  const res = await fetch(`${baseUrl}${url}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

(async () => {
  const app = createApp();
  const server = app.listen(0, '127.0.0.1');
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    // 1. Create User A and User B
    const a = await jsonReq(base, 'POST', '/api/auth/signup', null, {
      name: 'Alice',
      email: 'alice@example.com',
      password: 'password123',
    });
    assert.strictEqual(a.status, 201, 'User A signup should succeed');

    const b = await jsonReq(base, 'POST', '/api/auth/signup', null, {
      name: 'Bob',
      email: 'bob@example.com',
      password: 'password123',
    });
    assert.strictEqual(b.status, 201, 'User B signup should succeed');

    // 2. User A adds 3 courses
    const c1 = await jsonReq(base, 'POST', '/api/courses', a.data.token, {
      name: 'Algorithms',
      code: 'CS201',
      credits: 4,
      description: 'Graphs and DP',
    });
    const c2 = await jsonReq(base, 'POST', '/api/courses', a.data.token, {
      name: 'Databases',
      code: 'CS202',
      credits: 3,
      description: 'SQL and indexing',
    });
    const c3 = await jsonReq(base, 'POST', '/api/courses', a.data.token, {
      name: 'Networks',
      code: 'CS203',
      credits: 3,
      description: 'TCP/IP',
    });
    assert.strictEqual(c1.status, 201);
    assert.strictEqual(c2.status, 201);
    assert.strictEqual(c3.status, 201);

    // 3. User B sees empty lists and gets 404 on User A's IDs
    const bList = await jsonReq(base, 'GET', '/api/courses', b.data.token);
    assert.strictEqual(bList.data.myData.length, 0, 'User B myData must be empty');
    assert.strictEqual(bList.data.sharedWithMe.length, 0, 'User B sharedWithMe must be empty');

    for (const id of [c1.data.id, c2.data.id, c3.data.id]) {
      const r = await jsonReq(base, 'GET', `/api/courses/${id}`, b.data.token);
      assert.strictEqual(r.status, 404, 'Unshared course must return 404');
    }

    // 4. Share c1 with User B as Viewer -> can read, CANNOT edit or delete
    const shareV = await jsonReq(base, 'POST', `/api/courses/${c1.data.id}/shares`, a.data.token, {
      email: 'bob@example.com',
      role: 'viewer',
    });
    assert.strictEqual(shareV.status, 201);

    const bEditV = await jsonReq(base, 'PUT', `/api/courses/${c1.data.id}`, b.data.token, {
      name: 'Hacked',
    });
    assert.strictEqual(bEditV.status, 403, 'Viewer must not edit');

    const bDelV = await jsonReq(base, 'DELETE', `/api/courses/${c1.data.id}`, b.data.token);
    assert.strictEqual(bDelV.status, 403, 'Viewer must not delete');

    // 5. Promote User B to Admin -> CAN edit, CANNOT delete or remove owner
    await jsonReq(base, 'POST', `/api/courses/${c1.data.id}/shares`, a.data.token, {
      email: 'bob@example.com',
      role: 'admin',
    });
    const bEditA = await jsonReq(base, 'PUT', `/api/courses/${c1.data.id}`, b.data.token, {
      name: 'Algorithms II',
    });
    assert.strictEqual(bEditA.status, 200, 'Admin must be able to edit');

    const bDelA = await jsonReq(base, 'DELETE', `/api/courses/${c1.data.id}`, b.data.token);
    assert.strictEqual(bDelA.status, 403, 'Admin must not delete owner course');

    const bRemoveOwner = await jsonReq(
      base,
      'DELETE',
      `/api/courses/${c1.data.id}/shares/${a.data.user.id}`,
      b.data.token
    );
    assert.strictEqual(bRemoveOwner.status, 403, 'Admin must not remove owner');

    // 6. Owner removes User B -> User B immediately loses access (404)
    const unshare = await jsonReq(
      base,
      'DELETE',
      `/api/courses/${c1.data.id}/shares/${b.data.user.id}`,
      a.data.token
    );
    assert.strictEqual(unshare.status, 200);

    const bAfter = await jsonReq(base, 'GET', `/api/courses/${c1.data.id}`, b.data.token);
    assert.strictEqual(bAfter.status, 404, 'Removed user must lose access');

    // 7. User A still has all 3 courses
    const aList = await jsonReq(base, 'GET', '/api/courses', a.data.token);
    assert.strictEqual(aList.data.myData.length, 3, 'User A must still have 3 courses');

    console.log('ALL ISOLATION & ROLE TESTS PASSED');
  } finally {
    server.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
})();
