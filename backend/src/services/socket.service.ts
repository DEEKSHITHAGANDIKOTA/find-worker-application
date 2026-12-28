import http from 'http';
import { Server as SocketIOServer } from 'socket.io';
import { Pool, PoolClient } from 'pg';
import { env } from '../config/env';
import { pool } from '../config/db';
import { verifyAccessToken } from '../middleware/auth';

let io: SocketIOServer | null = null;

export function initSocket(server: http.Server): SocketIOServer {
  const origins = env.CLIENT_ORIGIN.split(',').map((s) => s.trim());
  io = new SocketIOServer(server, {
    cors: {
      origin: origins.includes('*') ? true : origins,
      credentials: true,
    },
  });

  io.use((socket, next) => {
    const token = socket.handshake.auth?.token as string | undefined;
    if (token) {
      try {
        const user = verifyAccessToken(token);
        socket.data.userId = user.userId;
      } catch {
        // Allow anonymous connection without user room
      }
    }
    next();
  });

  io.on('connection', (socket) => {
    const userId = socket.data.userId as string | undefined;
    if (userId) {
      socket.join(`user:${userId}`);
    }
  });

  return io;
}

export function emitToUser(userId: string, event: string, payload: unknown) {
  if (io) {
    io.to(`user:${userId}`).emit(event, payload);
  }
}

export function broadcastEvent(event: string, payload: unknown) {
  if (io) {
    io.emit(event, payload);
  }
}

export async function createAndEmitNotification(
  db: Pool | PoolClient = pool,
  params: {
    userId: string;
    type: string;
    title: string;
    message: string;
    metadata?: Record<string, unknown>;
  }
) {
  const result = await db.query(
    `INSERT INTO notifications (user_id, type, title, message, metadata)
     VALUES ($1, $2, $3, $4, $5::jsonb)
     RETURNING id, user_id, type, title, message, metadata, is_read, created_at`,
    [
      params.userId,
      params.type,
      params.title,
      params.message,
      JSON.stringify(params.metadata ?? {}),
    ]
  );

  const notification = result.rows[0];
  emitToUser(params.userId, 'notification:new', notification);
  return notification;
}
