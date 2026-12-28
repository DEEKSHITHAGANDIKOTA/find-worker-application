import http from 'http';
import { app } from './app';
import { env } from './config/env';
import { runMigrations } from './db/migrate';
import { seed } from './db/seed';
import { initSocket } from './services/socket.service';

async function bootstrap() {
  await runMigrations();
  await seed();

  const server = http.createServer(app);
  initSocket(server);

  server.listen(env.PORT, () => {
    console.log(`Find Worker API listening on http://localhost:${env.PORT}`);
    console.log(`Swagger Docs available at http://localhost:${env.PORT}/api-docs`);
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
