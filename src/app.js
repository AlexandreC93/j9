require('dotenv').config();
require('reflect-metadata');
const express = require('express');
const session = require('express-session');
const passport = require('./config/passport');
const RedisStore = require('connect-redis').default;
const redis = require('./config/redis');
const AppDataSource = require('./config/db');
const authRoutes = require('./routes/auth.routes');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const httpServer = http.createServer(app);

const io = new Server(httpServer, {
    cors: {
        origin: '*',
        methods: ['GET', 'POST']
    }
});

app.use(express.json());
app.use(express.static('public'));


const sessionMiddleware = session({
    store: new RedisStore({ client: redis }),
    secret: 'supersecret',
    resave: false,
    saveUninitialized: false,
    cookie: {
        secure: false, // https only
        httpOnly: true,
        maxAge: 86400 * 1000 // 1 day   
    }
});

app.use(sessionMiddleware);
app.use(passport.initialize());
app.use(passport.session());

AppDataSource.setOptions({ entities: [require('./entities/User'), require('./entities/Message'), require('./entities/Product')] });
AppDataSource.initialize()
    .then(() => {
        console.log('Database connected (SQLite)');
    })
    .catch((err) => {
        console.error('Database connection error:', err);
    });

const wrap = middleware => (socket, next) => middleware(socket.request, {}, next);

io.use(wrap(sessionMiddleware));
io.use(wrap(passport.initialize()));
io.use(wrap(passport.session()));

io.use((socket, next) => {
    if (socket.request.user) {
        next();
    } else {
        console.warn('⚠️ Unauthenticated connection allowed for testing');
        socket.request.user = { id: 0, username: 'Guest' };
        next();
    }
});

io.on('connection', (socket) => {
    const user = socket.request.user;
    console.log(`⚡ Client connecté : ${socket.id} (${user.username})`);

    socket.join(`user:${user.id}`);
    socket.join('general');

    socket.on('my_ping', (data) => {
        console.log('Received ping:', data);
    });

    socket.on('send_message', async (data) => {
        try {
            const { content } = data;
            const messageRepository = AppDataSource.getRepository('Message');

            const newMessage = messageRepository.create({
                content,
                sender: user,
                room: 'general'
            });

            await messageRepository.save(newMessage);

            io.to('general').emit('new_message', {
                from: user.username,
                content,
                time: newMessage.createdAt
            });
        } catch (error) {
            console.error('Error saving message:', error);
        }
    });
});

app.use('/', authRoutes);

const statsRoutes = require('./routes/stats.routes');
app.use('/', statsRoutes);

const productRoutes = require('./routes/product.routes');
app.use('/products', productRoutes);

const scrapingRoutes = require('./routes/scraping.routes');
app.use('/api', scrapingRoutes);

const cluster = require('cluster');
const os = require('os');

const heavyRoutes = require('./routes/heavy.routes');
app.use('/', heavyRoutes);

const PORT = process.env.PORT || 3000;

if (cluster.isPrimary) {
    const numCPUs = os.cpus().length;
    console.log(`Primary ${process.pid} is running`);
    console.log(`Forking for ${numCPUs} CPUs...`);

    for (let i = 0; i < numCPUs; i++) {
        cluster.fork();
    }

    cluster.on('exit', (worker, code, signal) => {
        console.log(`Worker ${worker.process.pid} died. Restarting...`);
        cluster.fork();
    });
} else {
    httpServer.listen(PORT, () => {
        console.log(`Worker ${process.pid} started on port ${PORT}`);
    });
}

module.exports = app;
