import { Server, Connection, PublicKeyAuthContext } from 'ssh2';
import { readFileSync } from 'fs';
import { serverConfig } from '../config';
import { authenticatePublicKey } from './auth';
import { handleSession } from './session-handler';
import { logger } from '../logger';

export function createSSHServer(): Server {
  const hostKey = readFileSync(serverConfig.hostKeyPath);

  const server = new Server(
    {
      hostKeys: [hostKey],
      banner: '\n  Git Challenge Server v1.0\n  Push your code to run tests!\n\n',
    },
    (client: Connection, info: { ip: string; port: number }) => {
      logger.info(`Client connected from ${info.ip}:${info.port}`);

      let authenticatedUser: string | null = null;

      client.on('authentication', (ctx) => {
        // Only accept 'git' as username (standard for Git servers)
        if (ctx.username !== 'git') {
          logger.warn(`Rejected non-git username: ${ctx.username}`);
          return ctx.reject(['publickey']);
        }

        if (ctx.method === 'publickey') {
          authenticatePublicKey(ctx as PublicKeyAuthContext, (err, userId) => {
            if (err || !userId) {
              logger.warn(`Auth failed: ${err?.message || 'Unknown key'}`);
              return ctx.reject();
            }
            authenticatedUser = userId;
            ctx.accept();
          });
        } else {
          // Only accept public key authentication
          ctx.reject(['publickey']);
        }
      });

      client.on('ready', () => {
        logger.info(`User ${authenticatedUser} authenticated`);

        client.on('session', (accept) => {
          const session = accept();
          handleSession(session, authenticatedUser!);
        });
      });

      client.on('error', (err) => {
        logger.error(`Client error: ${err.message}`);
      });

      client.on('end', () => {
        logger.info(`Client disconnected: ${authenticatedUser || 'unknown'}`);
      });
    }
  );

  return server;
}

export function startServer(): void {
  const server = createSSHServer();

  server.listen(serverConfig.sshPort, '0.0.0.0', () => {
    logger.info(`SSH server listening on port ${serverConfig.sshPort}`);
    logger.info('Ready to accept connections');
    logger.info('');
    logger.info('Users can connect with:');
    logger.info(`  git clone git@localhost:${serverConfig.sshPort}/challenge-1`);
  });
}
