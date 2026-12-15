import { Injectable, Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Socket } from 'socket.io';
import { UsersService } from '../../users/users.service';
import { User } from '../../entities/user.entity';

/** Verifies the JWT a socket presents when it connects; the user id comes from the token only. */
@Injectable()
export class WsAuthService {
  private readonly logger = new Logger(WsAuthService.name);

  constructor(
    private readonly jwt: JwtService,
    private readonly users: UsersService,
  ) {}

  private token(client: Socket): string | undefined {
    const auth = client.handshake.auth?.token as string | undefined;
    if (auth) return auth.replace(/^Bearer\s+/i, '');
    const header = client.handshake.headers?.authorization;
    if (header?.startsWith('Bearer ')) return header.slice(7);
    return undefined;
  }

  /** Returns the user, or disconnects the socket and returns null. */
  async authenticate(client: Socket): Promise<User | null> {
    try {
      const token = this.token(client);
      if (!token) throw new Error('no token');
      const payload = await this.jwt.verifyAsync<{ sub: string; iat: number }>(token);
      const user = await this.users.findOne(payload.sub);
      if (!user || !user.isActive) throw new Error('inactive user');
      if (user.passwordChangedAt && payload.iat * 1000 < user.passwordChangedAt.getTime() - 1000) throw new Error('token predates password change');
      client.data.user = user;
      return user;
    } catch (e) {
      this.logger.debug(`Socket ${client.id} rejected: ${(e as Error).message}`);
      client.emit('unauthorized');
      client.disconnect(true);
      return null;
    }
  }
}
