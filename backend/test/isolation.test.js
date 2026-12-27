const assert = require('assert');
const mongoose = require('mongoose');
const { createApp } = require('../index');
const { Organization } = require('../models/organization');
const { User } = require('../models/user');
const { Subject } = require('../models/subject');
const { Course } = require('../models/course');
const { Batch } = require('../models/batch');
const { Student } = require('../models/students');
const { Trainer } = require('../models/trainer');
const { Attendance } = require('../models/attendance');
const { Payment } = require('../models/payment');
const { Enquiry } = require('../models/enquiry');
const { Schedule } = require('../models/schedule');
const { Exam } = require('../models/exam');
const { Certificate } = require('../models/certificate');
const { Notification } = require('../models/notification');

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
        // 0. Unauthenticated access must fail with 401
        const unauthSubjects = await jsonReq(base, 'GET', '/api/subjects');
        assert.strictEqual(unauthSubjects.status, 401, 'Unauthenticated GET /api/subjects must return 401');
        const unauthDash = await jsonReq(base, 'GET', '/api/dashboard/summary');
        assert.strictEqual(unauthDash.status, 401, 'Unauthenticated GET /api/dashboard/summary must return 401');

        // Sign up User 1 (Institute A) & User 2 (Institute B)
        const u1 = await jsonReq(base, 'POST', '/api/auth/signup', null, {
            name: 'User One',
            email: `user1-${suffix}@test.local`,
            password: 'password123',
            organizationName: `Institute A ${suffix}`,
        });
        assert.strictEqual(u1.status, 201, 'User 1 signup should succeed');
        createdOrgIds.push(u1.data.user.organizationId);

        const u2 = await jsonReq(base, 'POST', '/api/auth/signup', null, {
            name: 'User Two',
            email: `user2-${suffix}@test.local`,
            password: 'password123',
            organizationName: `Institute B ${suffix}`,
        });
        assert.strictEqual(u2.status, 201, 'User 2 signup should succeed');
        createdOrgIds.push(u2.data.user.organizationId);

        // Create User 3 (Staff inside Institute A — same organization as User 1)
        const u3Create = await jsonReq(base, 'POST', '/api/auth/users', u1.data.token, {
            name: 'User Three Staff',
            email: `user3-${suffix}@test.local`,
            password: 'password123',
            role: 'staff',
        });
        assert.strictEqual(u3Create.status, 201);
        const u3 = await jsonReq(base, 'POST', '/api/auth/login', null, {
            email: `user3-${suffix}@test.local`,
            password: 'password123',
        });
        assert.strictEqual(u3.status, 200);

        // 1. User 1 creates "React"
        const u1React = await jsonReq(base, 'POST', '/api/subjects', u1.data.token, {
            name: 'React',
            ownerUserId: u2.data.user.id, // spoofed ownerUserId must be ignored
        });
        assert.strictEqual(u1React.status, 201, 'User 1 should create React');
        assert.strictEqual(u1React.data.ownerUserId, u1.data.user.id, 'Server must ignore spoofed ownerUserId');
        assert.strictEqual(u1React.data.normalizedName, 'react');

        // 2. User 2 creates "React" independently
        const u2React = await jsonReq(base, 'POST', '/api/subjects', u2.data.token, { name: 'React' });
        assert.strictEqual(u2React.status, 201, 'User 2 must be able to create React independently');
        assert.strictEqual(u2React.data.ownerUserId, u2.data.user.id);

        // 3. User 3 (same org as User 1) creates "React" independently
        const u3React = await jsonReq(base, 'POST', '/api/subjects', u3.data.token, { name: 'React' });
        assert.strictEqual(u3React.status, 201, 'User 3 in same org must also create React independently');

        // 4. Duplicate "  rEaCt  " creation by User 1 must be rejected (409)
        const u1Dup = await jsonReq(base, 'POST', '/api/subjects', u1.data.token, { name: '  rEaCt  ' });
        assert.strictEqual(u1Dup.status, 409, 'Duplicate normalized subject for same user must return 409');

        // 5. User 2 creates another subject "TypeScript"
        const u2Ts = await jsonReq(base, 'POST', '/api/subjects', u2.data.token, { name: 'TypeScript' });
        assert.strictEqual(u2Ts.status, 201);

        // 6. User 1 sees only their 1 subject; User 2 sees only their 2 subjects; User 3 sees only their 1 subject
        const u1List = await jsonReq(base, 'GET', '/api/subjects', u1.data.token);
        const u2List = await jsonReq(base, 'GET', '/api/subjects', u2.data.token);
        const u3List = await jsonReq(base, 'GET', '/api/subjects', u3.data.token);
        assert.strictEqual(u1List.data.length, 1);
        assert.strictEqual(u1List.data[0]._id, u1React.data._id);
        assert.strictEqual(u2List.data.length, 2);
        assert.strictEqual(u3List.data.length, 1);
        assert.strictEqual(u3List.data[0]._id, u3React.data._id);

        // 7. Cross-user IDOR checks on Subjects (GET / PUT / DELETE) -> 404
        const u1GetU2 = await jsonReq(base, 'GET', `/api/subjects/${u2React.data._id}`, u1.data.token);
        assert.strictEqual(u1GetU2.status, 404, 'User 1 must not read User 2 subject by ID');

        const u2PutU1 = await jsonReq(base, 'PUT', `/api/subjects/${u1React.data._id}`, u2.data.token, { name: 'Hacked' });
        assert.strictEqual(u2PutU1.status, 404, 'User 2 must not update User 1 subject by ID');

        const u2DelU1 = await jsonReq(base, 'DELETE', `/api/subjects/${u1React.data._id}`, u2.data.token);
        assert.strictEqual(u2DelU1.status, 404, 'User 2 must not delete User 1 subject by ID');

        const u3DelU1 = await jsonReq(base, 'DELETE', `/api/subjects/${u1React.data._id}`, u3.data.token);
        assert.strictEqual(u3DelU1.status, 404, 'Same-org User 3 must not delete User 1 subject');

        // 8. Full-stack module creation for User 1 (Node, Course, Trainer, Batch, Student, Attendance, Payment, Enquiry, Schedule, Exam, Certificate)
        const u1Node = await jsonReq(base, 'POST', '/api/subjects', u1.data.token, { name: 'Node.js' });
        assert.strictEqual(u1Node.status, 201);

        const u1Trainer = await jsonReq(base, 'POST', '/api/trainers', u1.data.token, { name: 'Trainer One' });
        assert.strictEqual(u1Trainer.status, 201);

        const u1Course = await jsonReq(base, 'POST', '/api/courses', u1.data.token, {
            name: 'FullStack',
            subjects: [u1React.data._id, u1Node.data._id],
            trainer: u1Trainer.data._id,
            fees: 15000,
        });
        assert.strictEqual(u1Course.status, 201);

        const u1Batch = await jsonReq(base, 'POST', '/api/batches', u1.data.token, {
            name: 'Morning',
            course: u1Course.data._id,
            trainer: u1Trainer.data._id,
            starttime: '2027-01-10T09:00:00Z',
            endtime: '2027-01-10T11:00:00Z',
        });
        assert.strictEqual(u1Batch.status, 201);

        const u1Student = await jsonReq(base, 'POST', '/api/students', u1.data.token, {
            name: 'Alice',
            course: u1Course.data._id,
            batch: u1Batch.data._id,
        });
        assert.strictEqual(u1Student.status, 201);

        const u1Att = await jsonReq(base, 'POST', '/api/attendance', u1.data.token, {
            batch: u1Batch.data._id,
            student: u1Student.data._id,
            dateKey: '2027-01-10',
            status: 'Present',
        });
        assert.strictEqual(u1Att.status, 201);

        const u1Pay = await jsonReq(base, 'POST', '/api/payments', u1.data.token, {
            student: u1Student.data._id,
            course: u1Course.data._id,
            totalFee: 15000,
            amountPaid: 10000,
        });
        assert.strictEqual(u1Pay.status, 201);

        const u1Enq = await jsonReq(base, 'POST', '/api/enquiries', u1.data.token, {
            name: 'Bob Lead',
            phone: '9999999999',
        });
        assert.strictEqual(u1Enq.status, 201);

        const u1Sched = await jsonReq(base, 'POST', '/api/schedules', u1.data.token, {
            title: 'Intro Class',
            course: u1Course.data._id,
            batch: u1Batch.data._id,
            dateKey: '2027-01-10',
            startTime: '09:00',
            endTime: '10:00',
        });
        assert.strictEqual(u1Sched.status, 201);

        const u1Exam = await jsonReq(base, 'POST', '/api/exams', u1.data.token, {
            title: 'Midterm',
            course: u1Course.data._id,
            batch: u1Batch.data._id,
            examDate: '2027-02-01',
        });
        assert.strictEqual(u1Exam.status, 201);

        const u1Cert = await jsonReq(base, 'POST', '/api/certificates', u1.data.token, {
            student: u1Student.data._id,
            course: u1Course.data._id,
        });
        assert.strictEqual(u1Cert.status, 201);

        // 9. User 2 and same-org User 3 must see ZERO of User 1's records across ALL modules
        for (const [label, tok] of [['User 2', u2.data.token], ['User 3 (same org)', u3.data.token]]) {
            for (const ep of [
                '/api/courses',
                '/api/batches',
                '/api/students',
                '/api/trainers',
                '/api/attendance',
                '/api/payments',
                '/api/enquiries',
                '/api/schedules',
                '/api/exams',
                '/api/certificates',
            ]) {
                const res = await jsonReq(base, 'GET', ep, tok);
                assert.strictEqual(res.status, 200, `${label} GET ${ep} should return 200`);
                assert.strictEqual(res.data.length, 0, `${label} must see 0 records on ${ep}`);
            }
        }

        // 10. Dashboard & Reports isolation
        const d1 = await jsonReq(base, 'GET', '/api/dashboard/summary', u1.data.token);
        const d2 = await jsonReq(base, 'GET', '/api/dashboard/summary', u2.data.token);
        const d3 = await jsonReq(base, 'GET', '/api/dashboard/summary', u3.data.token);
        assert.strictEqual(d1.data.metrics.totalStudents, 1);
        assert.strictEqual(d1.data.metrics.totalCourses, 1);
        assert.strictEqual(d1.data.metrics.totalSubjects, 2);
        assert.strictEqual(d2.data.metrics.totalStudents, 0);
        assert.strictEqual(d2.data.metrics.totalSubjects, 2);
        assert.strictEqual(d3.data.metrics.totalStudents, 0);
        assert.strictEqual(d3.data.metrics.totalSubjects, 1);

        const r2 = await jsonReq(base, 'GET', '/api/reports/overview', u2.data.token);
        assert.strictEqual(r2.data.studentRegistrations, 0);
        assert.strictEqual(r2.data.totalCollected, 0);

        // 11. User 1 can edit and delete their own unused Subject (create temp subject first)
        const u1Temp = await jsonReq(base, 'POST', '/api/subjects', u1.data.token, { name: 'TempSub' });
        assert.strictEqual(u1Temp.status, 201);
        const u1Edit = await jsonReq(base, 'PUT', `/api/subjects/${u1Temp.data._id}`, u1.data.token, { name: 'TempSubEdited' });
        assert.strictEqual(u1Edit.status, 200);
        assert.strictEqual(u1Edit.data.name, 'TempSubEdited');
        const u1Del = await jsonReq(base, 'DELETE', `/api/subjects/${u1Temp.data._id}`, u1.data.token);
        assert.strictEqual(u1Del.status, 200);

        // 12. RBAC: Staff (User 3) cannot create or delete users
        const staffCreateUser = await jsonReq(base, 'POST', '/api/auth/users', u3.data.token, {
            name: 'Unauth',
            email: `unauth-${suffix}@test.local`,
            password: 'password123',
            role: 'staff',
        });
        assert.strictEqual(staffCreateUser.status, 403);

        console.log('ALL USER-LEVEL DATA ISOLATION & RBAC TESTS PASSED');
    } finally {
        await Certificate.deleteMany({ organization: { $in: createdOrgIds } });
        await Exam.deleteMany({ organization: { $in: createdOrgIds } });
        await Schedule.deleteMany({ organization: { $in: createdOrgIds } });
        await Enquiry.deleteMany({ organization: { $in: createdOrgIds } });
        await Payment.deleteMany({ organization: { $in: createdOrgIds } });
        await Attendance.deleteMany({ organization: { $in: createdOrgIds } });
        await Student.deleteMany({ organization: { $in: createdOrgIds } });
        await Batch.deleteMany({ organization: { $in: createdOrgIds } });
        await Course.deleteMany({ organization: { $in: createdOrgIds } });
        await Trainer.deleteMany({ organization: { $in: createdOrgIds } });
        await Subject.deleteMany({ organization: { $in: createdOrgIds } });
        await Notification.deleteMany({ organization: { $in: createdOrgIds } });
        await User.deleteMany({ organization: { $in: createdOrgIds } });
        await Organization.deleteMany({ _id: { $in: createdOrgIds } });
        server.close();
        await mongoose.disconnect();
    }
})();
