const assert = require('assert');
const mongoose = require('mongoose');
const { createApp } = require('../index');
const { Organization } = require('../models/organization');
const { User } = require('../models/user');
const { Subject } = require('../models/subject');
const { Course } = require('../models/course');
const { Batch } = require('../models/batch');
const { Student } = require('../models/students');

async function jsonReq(baseUrl, method, path, token, body) {
    const res = await fetch(`${baseUrl}${path}`, {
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
    const mongoUri = process.env.MONGODB_URI;
    if (!mongoUri) {
        console.error('MONGODB_URI is required in backend/.env to run isolation tests.');
        process.exit(1);
    }

    await mongoose.connect(mongoUri);
    const app = createApp();
    const server = await new Promise((resolve) => {
        const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    const { port } = server.address();
    const base = `http://127.0.0.1:${port}`;

    const suffix = Date.now().toString(36);
    const createdOrgIds = [];

    try {
        // 1. Unauthenticated access must fail with 401
        const unauth = await jsonReq(base, 'GET', '/api/students');
        assert.strictEqual(unauth.status, 401, 'Unauthenticated GET /api/students must return 401');

        // 2. Sign up Tenant A & Tenant B
        const orgA = await jsonReq(base, 'POST', '/api/auth/signup', null, {
            name: 'Admin A',
            email: `admin-a-${suffix}@test.local`,
            password: 'password123',
            organizationName: `Institute A ${suffix}`,
        });
        assert.strictEqual(orgA.status, 201, 'Tenant A signup should succeed');
        createdOrgIds.push(orgA.data.user.organizationId);

        const orgB = await jsonReq(base, 'POST', '/api/auth/signup', null, {
            name: 'Admin B',
            email: `admin-b-${suffix}@test.local`,
            password: 'password123',
            organizationName: `Institute B ${suffix}`,
        });
        assert.strictEqual(orgB.status, 201, 'Tenant B signup should succeed');
        createdOrgIds.push(orgB.data.user.organizationId);

        // 3. Tenant A creates 2 subjects, 1 course, 1 batch, 1 student
        const s1 = await jsonReq(base, 'POST', '/api/subjects', orgA.data.token, { name: `JS-${suffix}` });
        const s2 = await jsonReq(base, 'POST', '/api/subjects', orgA.data.token, { name: `TS-${suffix}` });
        assert.strictEqual(s1.status, 201);
        assert.strictEqual(s2.status, 201);

        const cA = await jsonReq(base, 'POST', '/api/courses', orgA.data.token, {
            name: `FullStack-${suffix}`,
            subjects: [s1.data._id, s2.data._id],
            fees: 25000,
        });
        assert.strictEqual(cA.status, 201);

        const bA = await jsonReq(base, 'POST', '/api/batches', orgA.data.token, {
            name: `Morning-${suffix}`,
            course: cA.data._id,
            starttime: '2027-01-10T09:00:00Z',
            endtime: '2027-01-10T11:00:00Z',
        });
        assert.strictEqual(bA.status, 201);

        const stuA = await jsonReq(base, 'POST', '/api/students', orgA.data.token, {
            name: `Alice-${suffix}`,
            course: cA.data._id,
            batch: bA.data._id,
            // Attempted spoofed organization in body must be ignored by server
            organization: orgB.data.user.organizationId,
        });
        assert.strictEqual(stuA.status, 201);
        assert.strictEqual(
            stuA.data.organization,
            orgA.data.user.organizationId,
            'Server must ignore spoofed organization ID in request body'
        );

        // 4. Tenant B must see ZERO of Tenant A's records
        const bStudents = await jsonReq(base, 'GET', '/api/students', orgB.data.token);
        assert.strictEqual(bStudents.status, 200);
        assert.strictEqual(bStudents.data.length, 0, 'Tenant B student list must be empty');

        const bCourses = await jsonReq(base, 'GET', '/api/courses', orgB.data.token);
        assert.strictEqual(bCourses.data.length, 0, 'Tenant B course list must be empty');

        // 5. IDOR checks: Tenant B requesting/updating/deleting Tenant A's student ID must return 404
        const idorGet = await jsonReq(base, 'GET', `/api/students/${stuA.data._id}`, orgB.data.token);
        assert.strictEqual(idorGet.status, 404, 'Cross-tenant GET by ID must return 404');

        const idorPut = await jsonReq(base, 'PUT', `/api/students/${stuA.data._id}`, orgB.data.token, {
            name: 'Hacked',
        });
        assert.strictEqual(idorPut.status, 404, 'Cross-tenant PUT by ID must return 404');

        const idorDel = await jsonReq(base, 'DELETE', `/api/students/${stuA.data._id}`, orgB.data.token);
        assert.strictEqual(idorDel.status, 404, 'Cross-tenant DELETE by ID must return 404');

        // 6. RBAC checks: Trainer inside Tenant A cannot delete courses or create users
        const trainerUser = await jsonReq(base, 'POST', '/api/auth/users', orgA.data.token, {
            name: 'Trainer A',
            email: `trainer-a-${suffix}@test.local`,
            password: 'password123',
            role: 'trainer',
        });
        assert.strictEqual(trainerUser.status, 201);

        const trainerLogin = await jsonReq(base, 'POST', '/api/auth/login', null, {
            email: `trainer-a-${suffix}@test.local`,
            password: 'password123',
        });
        assert.strictEqual(trainerLogin.status, 200);

        const trainerDelCourse = await jsonReq(
            base,
            'DELETE',
            `/api/courses/${cA.data._id}`,
            trainerLogin.data.token
        );
        assert.strictEqual(trainerDelCourse.status, 403, 'Trainer must not delete courses (403)');

        const trainerCreateUser = await jsonReq(
            base,
            'POST',
            '/api/auth/users',
            trainerLogin.data.token,
            {
                name: 'Unauthorized',
                email: `unauth-${suffix}@test.local`,
                password: 'password123',
                role: 'staff',
            }
        );
        assert.strictEqual(trainerCreateUser.status, 403, 'Trainer must not create users (403)');

        // 7. Tenant A still sees its student intact
        const aStudents = await jsonReq(base, 'GET', '/api/students', orgA.data.token);
        assert.strictEqual(aStudents.data.length, 1);

        console.log('ALL MULTI-TENANT ISOLATION & RBAC TESTS PASSED');
    } finally {
        await Student.deleteMany({ organization: { $in: createdOrgIds } });
        await Batch.deleteMany({ organization: { $in: createdOrgIds } });
        await Course.deleteMany({ organization: { $in: createdOrgIds } });
        await Subject.deleteMany({ organization: { $in: createdOrgIds } });
        await User.deleteMany({ organization: { $in: createdOrgIds } });
        await Organization.deleteMany({ _id: { $in: createdOrgIds } });
        server.close();
        await mongoose.disconnect();
    }
})();
