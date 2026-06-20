import './loadEnv.js';

import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { createServer } from 'http';
import { Server } from 'socket.io';
import path from 'path';
import { fileURLToPath } from 'url';
import { existsSync } from 'fs';

// Routes
import authRoutes from './routes/auth.js';
import userRoutes from './routes/users.js';
import clinicRoutes from './routes/clinics.js';
import appointmentRoutes from './routes/appointments.js';
import queueRoutes from './routes/queue.js';
import ratingRoutes from './routes/ratings.js';

// Middleware
import { errorHandler } from './middleware/errorHandler.js';

const app = express();
const PORT = process.env.PORT || 5000;

const MONGODB_URI =
  process.env.MONGODB_URI ||
  'mongodb://database:27017/doctor-patient-portal';

// IMPORTANT: frontend origin (Vite default)
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distPath = path.join(__dirname, '..', 'dist');

// HTTP + Socket
const httpServer = createServer(app);

const io = new Server(httpServer, {
  cors: {
    origin: CLIENT_ORIGIN,
    methods: ['GET', 'POST'],
    credentials: true,
  },
});

global.io = io;

// Socket
io.on('connection', (socket) => {
  console.log('User connected:', socket.id);

  socket.on('joinClinic', (clinicId) => {
    socket.join(`clinic:${clinicId}`);
  });

  socket.on('leaveClinic', (clinicId) => {
    socket.leave(`clinic:${clinicId}`);
  });

  socket.on('disconnect', () => {
    console.log('User disconnected:', socket.id);
  });
});

// Middleware
app.use(express.json());
app.use(cookieParser());
app.use(
  cors({
    origin: CLIENT_ORIGIN,
    credentials: true,
  })
);

// =====================
// API ROUTES
// =====================
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/clinics', clinicRoutes);
app.use('/api/appointments', appointmentRoutes);
app.use('/api/queue', queueRoutes);
app.use('/api/ratings', ratingRoutes);

// =====================
// ROOT ROUTE (FIX "Cannot GET /")
// =====================
app.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'Doctor Patient Portal API is running',
  });
});

// =====================
// SERVE FRONTEND (ONLY IF BUILT)
// =====================
if (existsSync(distPath)) {
  app.use(express.static(distPath));

  app.get('*', (req, res) => {
    if (req.path.startsWith('/api')) return;
    res.sendFile(path.join(distPath, 'index.html'));
  });
}

// =====================
// 404 HANDLER
// =====================
app.use((req, res) => {
  if (req.path.startsWith('/api')) {
    return res.status(404).json({
      success: false,
      message: 'API route not found',
    });
  }

  res.status(404).send('Not found');
});

// =====================
// ERROR HANDLER
// =====================
app.use(errorHandler);

// =====================
// START SERVER
// =====================
const startServer = async () => {
  try {
    await mongoose.connect(MONGODB_URI);
    console.log('Connected to MongoDB');
  } catch (err) {
    console.error('MongoDB error:', err.message);
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on port ${PORT}`);
  });
};

startServer();

export default app;