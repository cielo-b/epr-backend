import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Notification } from '../entities/notification.entity';
import { SlackService } from './slack.service';
import { User } from '../entities/user.entity';
import { NotificationsGateway } from './notifications.gateway';
import { EmailService } from '../email/email.service';
import { PushNotificationService } from './push-notification.service';
import { Lang, Tri, defaultLang } from '../common/i18n/lang';

@Injectable()
export class NotificationsService {
    constructor(
        @InjectRepository(Notification)
        private readonly notificationsRepository: Repository<Notification>,
        @InjectRepository(User)
        private readonly usersRepository: Repository<User>,
        private readonly notificationsGateway: NotificationsGateway,
        private readonly emailService: EmailService,
        private readonly slackService: SlackService,
        private readonly pushNotificationService: PushNotificationService,
    ) { }

    /**
     * title/message may be plain text or a text in all three languages; the copy sent by push and
     * email uses the recipient's language, and all three are kept for the in-app list.
     */
    async notifyUser(userId: string, titleIn: string | Tri, messageIn: string | Tri, type: 'INFO' | 'SUCCESS' | 'WARNING' | 'ERROR' = 'INFO', options?: { skipEmail?: boolean, skipPush?: boolean, skipSlack?: boolean }) {
        const user = await this.usersRepository.findOneBy({ id: userId });
        const lang: Lang = user?.preferredLanguage ?? defaultLang();
        const asTri = (v: string | Tri): Tri => (typeof v === 'string' ? { en: v, fr: v, rw: v } : v);
        const title = asTri(titleIn)[lang];
        const message = asTri(messageIn)[lang];
        // 1. Save to DB
        const notification = this.notificationsRepository.create({
            userId,
            title,
            message,
            type,
            translations: { title: asTri(titleIn), message: asTri(messageIn) },
        });
        const saved = await this.notificationsRepository.save(notification);

        // 2. Emit via WebSocket
        this.notificationsGateway.sendToUser(userId, saved);

        // 3. Send Browser Push Notification
        if (!options?.skipPush) {
            await this.pushNotificationService.sendPushNotification(userId, {
                title,
                body: message,
                data: { notificationId: saved.id, type },
            });
        }

        // 4. Send Email
        if (user && user.email && !options?.skipEmail) {
            await this.emailService.sendNotificationEmail(user.email, title, message, lang);
        }

        // 5. Send to Slack
        if (!options?.skipSlack) {
            let slackMessage = message;
            if (user) {
                slackMessage = `*Recipient: ${user.firstName} ${user.lastName}*\n${message}`;
            }
            await this.slackService.sendNotification(title, slackMessage, type);
        }

        return saved;
    }

    async findAllForUser(userId: string) {
        return this.notificationsRepository.find({
            where: { userId },
            order: { createdAt: 'DESC' },
        });
    }

    async markAsRead(id: string, userId: string) {
        await this.notificationsRepository.update({ id, userId }, { isRead: true });
        return { message: 'Marked as read' };
    }

    async markAllAsRead(userId: string) {
        await this.notificationsRepository.update({ userId, isRead: false }, { isRead: true });
        return { message: 'All marked as read' };
    }
}
