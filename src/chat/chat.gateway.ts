import { WebSocketGateway, WebSocketServer, SubscribeMessage, OnGatewayConnection, MessageBody, ConnectedSocket, WsException } from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Logger, UseFilters } from '@nestjs/common';
import { I18nWsExceptionFilter } from '../common/filters/i18n-ws-exception.filter';
import { isUUID } from 'class-validator';
import { ChatService } from './chat.service';
import { NotificationsService } from '../notifications/notifications.service';
import { NOTIFY } from '../common/i18n/texts';
import { corsOrigins } from '../common/config/cors';
import { WsAuthService } from '../common/ws/ws-auth.service';

@UseFilters(new I18nWsExceptionFilter())
@WebSocketGateway({ cors: { origin: corsOrigins(), credentials: true }, namespace: 'chat' })
export class ChatGateway implements OnGatewayConnection {
    @WebSocketServer()
    server: Server;

    private readonly logger = new Logger(ChatGateway.name);

    constructor(
        private readonly chatService: ChatService,
        private readonly notificationsService: NotificationsService,
        private readonly wsAuth: WsAuthService,
    ) { }

    async handleConnection(client: Socket) {
        const user = await this.wsAuth.authenticate(client);
        if (user) client.join(`user_${user.id}`);
    }

    private userId(client: Socket): string {
        const id = client.data?.user?.id;
        if (!id) throw new WsException('Unauthorized');
        return id;
    }

    /** Only participants may join a conversation's room. */
    @SubscribeMessage('joinConversation')
    async handleJoinConversation(@MessageBody() conversationId: string, @ConnectedSocket() client: Socket) {
        if (!isUUID(conversationId)) throw new WsException('Invalid conversation');
        await this.chatService.assertParticipant(conversationId, this.userId(client));
        client.join(`conversation_${conversationId}`);
        return { joined: conversationId };
    }

    @SubscribeMessage('leaveConversation')
    handleLeaveConversation(@MessageBody() conversationId: string, @ConnectedSocket() client: Socket) {
        client.leave(`conversation_${conversationId}`);
    }

    /** The sender is always the authenticated socket user, never a field from the client. */
    @SubscribeMessage('sendMessage')
    async handleSendMessage(@MessageBody() payload: { conversationId: string; content: string }, @ConnectedSocket() client: Socket) {
        if (!payload || !isUUID(payload.conversationId)) throw new WsException('Invalid conversation');
        const content = String(payload.content ?? '').slice(0, 5000);
        if (!content.trim()) throw new WsException('Empty message');
        const message = await this.chatService.sendMessage(payload.conversationId, this.userId(client), content);
        this.broadcastNewMessage(message);
        return message;
    }

    broadcastNewMessage(message: any) {
        this.server.to(`conversation_${message.conversation.id}`).emit('newMessage', message);

        // Notify participants who are NOT looking at the chat (via Notifications namespace)
        if (message.conversation && message.conversation.participants) {
            message.conversation.participants.forEach(p => {
                if (p.user.id !== message.sender.id) {
                    const name = `${message.sender.firstName} ${message.sender.lastName}`;
                    const body = Object.fromEntries(
                        Object.entries(NOTIFY.newMessageBody).map(([l, t]) => [l, t.replace('{name}', name)]),
                    ) as any;
                    this.notificationsService.notifyUser(p.user.id, NOTIFY.newMessageTitle, body, 'INFO', { skipEmail: true, skipSlack: true });
                }
            });
        }
    }

    broadcastConversationUpdate(conversation: any) {
        this.server.to(`conversation_${conversation.id}`).emit('conversationUpdated', conversation);
    }

    broadcastParticipantsAdded(conversationId: string, conversation: any) {
        // We broadcast to the conversation room so existing members see it
        this.server.to(`conversation_${conversationId}`).emit('conversationUpdated', conversation);

        // We also need to notify the NEW users so they can fetch the conversation
        // Since they are not in the room yet (unless they joined just now), we target their user rooms
        // We can just rely on 'conversationUpdated' if we iterate users, but 'conversationUpdated' usually updates local state.
        // Let's iterate newly added participants and tell them they were added?
        // Actually, simplest is just to emit 'conversationUpdated' to the room AND to each new user's private room.
        conversation.participants.forEach(p => {
            this.server.to(`user_${p.user.id}`).emit('conversationUpdated', conversation);
        });
    }

    broadcastParticipantRemoved(conversationId: string, userId: string) {
        this.server.to(`conversation_${conversationId}`).emit('participantRemoved', { conversationId, userId });
        this.server.to(`user_${userId}`).emit('participantRemoved', { conversationId, userId });
    }

    broadcastMessageUpdated(message: any) {
        if (message.conversation) {
            this.server.to(`conversation_${message.conversation.id}`).emit('messageUpdated', message);
        }
    }

    broadcastMessageDeleted(messageId: string, conversationId: string) {
        this.server.to(`conversation_${conversationId}`).emit('messageDeleted', { messageId, conversationId });
    }

    broadcastConversationDeleted(conversationId: string, participantIds: string[]) {
        // notify all participants
        participantIds.forEach(id => {
            this.server.to(`user_${id}`).emit('conversationDeleted', { conversationId });
        });
    }
}
