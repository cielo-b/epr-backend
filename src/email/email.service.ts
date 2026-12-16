import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
import { Lang, defaultLang } from '../common/i18n/lang';
import { tri } from '../common/i18n/translate';
import { CHURCH } from '../common/i18n/glossary';
import { EMAIL } from '../common/i18n/texts';
import { button, esc, fallbackLink, frame, heading, para, small } from './layout';

@Injectable()
export class EmailService {
    private transporter: nodemailer.Transporter;
    private readonly logger = new Logger(EmailService.name);

    constructor(private readonly configService: ConfigService) {
        const host = this.configService.get<string>('SMTP_HOST');
        const port = this.configService.get<number>('SMTP_PORT');
        const secureEnv = this.configService.get<string>('SMTP_SECURE');

        let secure = false;
        if (secureEnv !== undefined && secureEnv !== '') {
            secure = secureEnv === 'true';
        } else {
            secure = port === 465;
        }

        this.logger.log(`Configuring EmailService: Host=${host}, Port=${port}, Secure=${secure}`);

        this.transporter = nodemailer.createTransport({
            host,
            port,
            secure,
            auth: {
                user: this.configService.get<string>('SMTP_USER'),
                pass: this.configService.get<string>('SMTP_PASS'),
            },
        });
    }

    async sendEmail(to: string, subject: string, text: string, html?: string, lang: Lang = defaultLang(), preview?: string) {
        if (!this.configService.get<string>('SMTP_HOST')) {
            // No email server: outside production, print the text (and its link) so sign-up and
            // password resets can still be finished by whoever runs the server.
            if (this.configService.get<string>('NODE_ENV') === 'production') {
                this.logger.warn(`No SMTP_HOST set: email to ${to} ("${subject}") was not sent`);
            } else {
                this.logger.log(`[Mock Email] To: ${to}, Subject: ${subject}\n${text}`);
            }
            return;
        }

        const from = this.configService.get<string>('SMTP_FROM') || this.configService.get<string>('SMTP_USER');
        // The name people see in their inbox: "EPR" unless SMTP_FROM_NAME says otherwise.
        const fromName = (this.configService.get<string>('SMTP_FROM_NAME') || 'EPR').replace(/"/g, '');
        try {
            await this.transporter.sendMail({
                from: `"${fromName}" <${from}>`,
                to,
                subject,
                text,
                html: this.render(subject, html || para(esc(text).replace(/\n/g, '<br>')), lang, preview ?? text.split('\n')[0]),
            });
            this.logger.log(`Email sent to ${to} from ${from}`);
        } catch (error) {
            this.logger.error(`Failed to send email to ${to} from ${from}`, error.stack);
        }
    }

    /** The whole email around a body: logo, colours, footer. Public so it can be previewed. */
    render(title: string, body: string, lang: Lang, preview: string): string {
        return frame({
            lang,
            title,
            preview,
            body,
            logoUrl: this.configService.get<string>('EMAIL_LOGO_URL') || `${this.frontend()}/epr/logo.png`,
            churchName: tri(CHURCH.church, lang),
            appUrl: this.frontend(),
            footer: { address: tri(EMAIL.footer.address, lang), automated: tri(EMAIL.footer.automated, lang) },
        });
    }

    private frontend(): string {
        return (this.configService.get<string>('FRONTEND_URL') || 'http://localhost:4001').replace(/\/$/, '');
    }

    /** Body of the invitation email (exported for previews). */
    invitationBody(link: string, lang: Lang, firstName?: string): string {
        const t = EMAIL.invitation;
        return [
            heading(tri(t.heading, lang)),
            firstName ? para(esc(tri(EMAIL.hello, lang).replace('{name}', firstName))) : '',
            para(tri(t.body, lang)),
            button(link, tri(t.button, lang)),
            small(tri(t.expiry, lang)),
            fallbackLink(tri(EMAIL.linkFallback, lang), link),
        ].join('');
    }

    resetBody(link: string, lang: Lang, firstName: string): string {
        const t = EMAIL.reset;
        return [
            heading(tri(t.heading, lang)),
            para(esc(tri(EMAIL.hello, lang).replace('{name}', firstName))),
            para(tri(t.body, lang)),
            button(link, tri(t.button, lang)),
            small(tri(t.ignore, lang)),
            fallbackLink(tri(EMAIL.linkFallback, lang), link),
        ].join('');
    }

    notificationBody(title: string, message: string, lang: Lang): string {
        return [
            heading(esc(title)),
            para(esc(message).replace(/\n/g, '<br>')),
            button(`${this.frontend()}/epr-dashboard`, tri(EMAIL.openSystem, lang)),
        ].join('');
    }

    async sendInvitation(email: string, token: string, lang: Lang = defaultLang(), firstName?: string) {
        const link = `${this.frontend()}/auth/set-password?token=${encodeURIComponent(token)}`;
        const t = EMAIL.invitation;
        await this.sendEmail(email, tri(t.subject, lang), `${tri(t.body, lang)}\n\n${link}`, this.invitationBody(link, lang, firstName), lang, tri(t.body, lang));
    }

    async sendPasswordResetEmail(email: string, token: string, firstName: string, lang: Lang = defaultLang()) {
        const link = `${this.frontend()}/auth/set-password?token=${encodeURIComponent(token)}`;
        const t = EMAIL.reset;
        await this.sendEmail(email, tri(t.subject, lang), `${tri(t.body, lang)}\n\n${link}`, this.resetBody(link, lang, firstName), lang, tri(t.body, lang));
    }

    /** Tells the old address that someone else moved the account to a new one. */
    async sendEmailChangedNotice(oldEmail: string, newEmail: string, actorName: string, firstName: string, lang: Lang = defaultLang()) {
        const t = EMAIL.emailChanged;
        const body = tri(t.body, lang).replace('{actor}', actorName).replace('{email}', newEmail);
        const html = [
            heading(tri(t.heading, lang)),
            para(esc(tri(EMAIL.hello, lang).replace('{name}', firstName))),
            para(esc(body)),
            para(tri(t.warn, lang)),
        ].join('');
        await this.sendEmail(oldEmail, tri(t.subject, lang), `${body}\n\n${tri(t.warn, lang)}`, html, lang, body);
    }

    async sendNotificationEmail(email: string, title: string, message: string, lang: Lang = defaultLang()) {
        await this.sendEmail(email, title, message, this.notificationBody(title, message, lang), lang, message);
    }
}
