import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
import { Lang, defaultLang } from '../common/i18n/lang';
import { tri } from '../common/i18n/translate';
import { CHURCH } from '../common/i18n/glossary';
import { EMAIL } from '../common/i18n/texts';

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

    async sendEmail(to: string, subject: string, text: string, html?: string, lang: Lang = defaultLang()) {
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
        const content = html || `<p>${this.esc(text).replace(/\n/g, '<br>')}</p>`;
        const brandedHtml = this.generateEmailTemplate(subject, content, lang);

        try {
            await this.transporter.sendMail({
                from: `"EPR Church Management" <${from}>`,
                to,
                subject,
                text,
                html: brandedHtml,
            });
            this.logger.log(`Email sent to ${to} from ${from}`);
        } catch (error) {
            this.logger.error(`Failed to send email to ${to} from ${from}`, error.stack);
        }
    }

    /** Escapes user-provided text placed inside email HTML. */
    private esc(v: string | undefined | null): string {
        return String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
    }

    private button(href: string, label: string): string {
        return `<div style="text-align:center;margin:30px 0;"><a href="${href}" style="background:#008751;color:#fff;padding:14px 28px;text-decoration:none;border-radius:8px;font-weight:bold;display:inline-block;">${label}</a></div>`;
    }

    private frontend(): string {
        return (this.configService.get<string>('FRONTEND_URL') || 'http://localhost:4001').replace(/\/$/, '');
    }

    async sendInvitation(email: string, token: string, lang: Lang = defaultLang(), firstName?: string) {
        const link = `${this.frontend()}/auth/set-password?token=${encodeURIComponent(token)}`;
        const t = EMAIL.invitation;
        const content = `
            <h2 style="color:#008751;margin-top:0;">${tri(t.heading, lang)}</h2>
            ${firstName ? `<p style="font-size:16px;color:#374151;">${tri(EMAIL.hello, lang).replace('{name}', this.esc(firstName))}</p>` : ''}
            <p style="font-size:16px;color:#374151;">${tri(t.body, lang)}</p>
            ${this.button(link, tri(t.button, lang))}
            <p style="font-size:14px;color:#6b7280;margin-top:20px;">${tri(t.expiry, lang)}</p>
            <p style="font-size:14px;color:#6b7280;">${tri(EMAIL.linkFallback, lang)}</p>
            <p style="font-size:12px;color:#4b5563;word-break:break-all;">${link}</p>`;
        await this.sendEmail(email, tri(t.subject, lang), `${tri(t.body, lang)}\n\n${link}`, content, lang);
    }

    async sendPasswordResetEmail(email: string, token: string, firstName: string, lang: Lang = defaultLang()) {
        const link = `${this.frontend()}/auth/set-password?token=${encodeURIComponent(token)}`;
        const t = EMAIL.reset;
        const content = `
            <h2 style="color:#008751;margin-top:0;">${tri(t.heading, lang)}</h2>
            <p style="font-size:16px;color:#374151;">${tri(EMAIL.hello, lang).replace('{name}', this.esc(firstName))}</p>
            <p style="font-size:16px;color:#374151;">${tri(t.body, lang)}</p>
            ${this.button(link, tri(t.button, lang))}
            <p style="font-size:14px;color:#6b7280;margin-top:20px;">${tri(t.ignore, lang)}</p>
            <p style="font-size:14px;color:#6b7280;">${tri(EMAIL.linkFallback, lang)}</p>
            <p style="font-size:12px;color:#4b5563;word-break:break-all;">${link}</p>`;
        await this.sendEmail(email, tri(t.subject, lang), `${tri(t.body, lang)}\n\n${link}`, content, lang);
    }

    async sendNotificationEmail(email: string, title: string, message: string, lang: Lang = defaultLang()) {
        const content = `
            <h2 style="color:#008751;margin-top:0;">${this.esc(title)}</h2>
            <p style="font-size:16px;color:#374151;">${this.esc(message).replace(/\n/g, '<br>')}</p>
            ${this.button(`${this.frontend()}/epr-dashboard`, tri(EMAIL.openSystem, lang))}`;
        await this.sendEmail(email, title, message, content, lang);
    }

    private generateEmailTemplate(title: string, content: string, lang: Lang): string {
        const year = new Date().getFullYear();
        const f = EMAIL.footer;
        return `<!DOCTYPE html>
<html lang="${lang}">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${this.esc(title)}</title>
</head>
<body style="font-family:Arial,sans-serif;line-height:1.6;margin:0;padding:0;background:#f8fafc;color:#1e293b;">
    <div style="max-width:600px;margin:40px auto;background:#fff;border-radius:12px;overflow:hidden;border:1px solid #e2e8f0;">
        <div style="background:#008751;padding:32px;text-align:center;">
            <h1 style="color:#fff;margin:0;font-size:20px;">${tri(CHURCH.church, lang)}</h1>
        </div>
        <div style="padding:40px;">${content}</div>
        <div style="background:#f1f5f9;padding:25px;text-align:center;font-size:11px;color:#64748b;border-top:1px solid #e2e8f0;">
            <p style="font-weight:bold;color:#475569;">&copy; ${year} ${tri(CHURCH.church, lang)} (EPR)</p>
            <p>${tri(f.address, lang)}</p>
            <p>${tri(f.automated, lang)}</p>
        </div>
    </div>
</body>
</html>`;
    }
}
