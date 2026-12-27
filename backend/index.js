const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const express = require('express');
const cors = require('cors');

const envPath = path.join(__dirname, '.env');
if (fs.existsSync(envPath)) {
    for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
        const match = line.match(/^\s*(?:export\s+)?([\w.-]+)\s*=\s*(.*)?\s*$/);
        if (!match || process.env[match[1]] !== undefined) continue;

        let value = (match[2] || '').trim();
        if ((value.startsWith('"') && value.endsWith('"')) ||
            (value.startsWith("'") && value.endsWith("'"))) {
            value = value.slice(1, -1);
        }
        process.env[match[1]] = value;
    }
}

function createApp() {
    const app = express();
    app.set('trust proxy', 1);

    const configuredOrigins = (process.env.FRONTEND_URL || '')
        .split(',')
        .map(origin => origin.trim().replace(/\/+$/, ''))
        .filter(Boolean);

    app.use(cors({
        credentials: true,
        origin(origin, callback) {
            if (!origin) return callback(null, true);
            if (configuredOrigins.includes(origin)) return callback(null, true);
            if (process.env.NODE_ENV !== 'production' &&
                /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
                return callback(null, true);
            }
            const error = new Error('Origin is not allowed by CORS');
            error.status = 403;
            return callback(error);
        },
    }));
    app.use(express.json());

    app.get('/api/health', (req, res) => {
        const states = ['disconnected', 'connected', 'connecting', 'disconnecting'];
        const dbState = states[mongoose.connection.readyState] || 'unknown';
        res.json({
            status: dbState === 'connected' ? 'ok' : 'degraded',
            database: dbState,
            timestamp: new Date().toISOString(),
        });
    });
    app.get('/health', (req, res) => res.redirect(307, '/api/health'));

    app.use('/api/auth', require('./routes/auth'));
    app.use('/api/dashboard', require('./routes/dashboard'));
    app.use('/api/subjects', require('./routes/subjects'));
    app.use('/api/courses', require('./routes/courses'));
    app.use('/api/batches', require('./routes/batches'));
    app.use('/api/students', require('./routes/students'));
    app.use('/api/trainers', require('./routes/trainers'));
    app.use('/api/attendance', require('./routes/attendance'));
    app.use('/api/payments', require('./routes/payments'));
    app.use('/api/enquiries', require('./routes/enquiries'));
    app.use('/api/schedules', require('./routes/schedules'));
    app.use('/api/exams', require('./routes/exams'));
    app.use('/api/certificates', require('./routes/certificates'));
    app.use('/api/notifications', require('./routes/notifications'));
    app.use('/api/reports', require('./routes/reports'));
    app.use('/api/organizations', require('./routes/organizations'));

    app.use((err, req, res, next) => {
        const status = err.status || 500;
        console.error('[request_error]', {
            status,
            method: req.method,
            path: req.path,
            message: err.message || 'Unknown error',
        });
        res.status(status).json({
            error: status >= 500 ? 'Internal server error' : (err.message || 'Request failed'),
        });
    });

    return app;
}

if (require.main === module) {
    const mongoUri = process.env.MONGODB_URI;
    if (!mongoUri) {
        console.error('MONGODB_URI is required. Copy .env.example to .env and configure it.');
        process.exit(1);
    }

    const app = createApp();
    const PORT = process.env.PORT || 5000;

    mongoose.connect(mongoUri)
        .then(() => {
            console.log('Connected to MongoDB');
            app.listen(PORT, '0.0.0.0', () => {
                console.log(`Server is running on port ${PORT}`);
            });
        })
        .catch(err => {
            console.error('Could not connect to MongoDB:', err.message);
            process.exit(1);
        });
}

module.exports = { createApp };
