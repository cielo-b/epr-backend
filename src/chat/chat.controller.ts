import {
  BadRequestException, Body, Controller, Delete, Get, NotFoundException, Param, ParseUUIDPipe, Patch, Post, Query, Res, UploadedFile, UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';
import { diskStorage } from 'multer';
import type { Response } from 'express';
import * as crypto from 'crypto';
import * as path from 'path';
import { ChatService } from './chat.service';
import { ChatGateway } from './chat.gateway';
import { CreateConversationDto } from './dto/create-conversation.dto';
import { SendMessageDto } from './dto/send-message.dto';
import { UpdateConversationDto } from './dto/update-conversation.dto';
import { AddParticipantsDto } from './dto/add-participants.dto';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { User } from '../entities/user.entity';
import { CHAT_DIR, signedChatLink, verifiedChatFile } from './chat-files';
import { Public } from '../common/decorators/public.decorator';

class UpdateMessageDto {
  @IsString()
  @MinLength(1)
  @MaxLength(5000)
  content: string;
}

const uploadDir = CHAT_DIR;

/** Allowed attachment types and the extension they are saved with (never the client's own name). */
const ATTACHMENTS: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'application/pdf': '.pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': '.xlsx',
  'audio/mpeg': '.mp3',
  'audio/webm': '.webm',
};

@ApiTags('Chat')
@ApiBearerAuth()
@Controller('chat')
export class ChatController {
  constructor(
    private readonly chatService: ChatService,
    private readonly chatGateway: ChatGateway,
  ) {}

  @Post('upload')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: uploadDir,
        filename: (_req, file, cb) => cb(null, `${crypto.randomUUID()}${ATTACHMENTS[file.mimetype]}`),
      }),
      limits: { fileSize: 10 * 1024 * 1024, files: 1 },
      fileFilter: (_req, file, cb) =>
        ATTACHMENTS[file.mimetype] ? cb(null, true) : cb(new BadRequestException('File type not allowed'), false),
    }),
  )
  uploadFile(@UploadedFile() file: Express.Multer.File) {
    if (!file) throw new BadRequestException('No file uploaded');
    const url = `/uploads/chats/${file.filename}`;
    return { url, link: signedChatLink(url), type: file.mimetype };
  }

  /**
   * An attachment, through the signed link the API puts on each message (attachmentLink).
   * Needs no sign-in, because images are shown with <img>; the signature expires instead.
   */
  @Public()
  @Get('files/:name')
  file(@Param('name') name: string, @Query('exp') exp: string, @Query('sig') sig: string, @Res() res: Response) {
    const file = verifiedChatFile(name, exp, sig);
    if (!file) throw new NotFoundException('File not found');
    const ext = path.extname(name).toLowerCase();
    const type = Object.entries(ATTACHMENTS).find(([, e]) => e === ext)?.[0] ?? 'application/octet-stream';
    const inline = /^(image\/|audio\/|application\/pdf)/.test(type);
    res.set({
      'Content-Type': type,
      'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename="${name}"`,
      'Cache-Control': 'private, max-age=3600',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; img-src 'self'; media-src 'self'; style-src 'unsafe-inline'",
    });
    res.sendFile(file);
  }

  @Post('conversations')
  async createConversation(@CurrentUser() user: User, @Body() dto: CreateConversationDto) {
    const conversation = await this.chatService.createConversation(dto, user.id);
    this.chatGateway.broadcastParticipantsAdded(conversation.id, conversation);
    return conversation;
  }

  @Get('conversations')
  getUserConversations(@CurrentUser() user: User) {
    return this.chatService.getUserConversations(user.id);
  }

  @Get('conversations/:id')
  async getConversation(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: User) {
    await this.chatService.assertParticipant(id, user.id);
    return this.chatService.findOne(id);
  }

  @Delete('conversations/:id')
  async deleteConversation(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: User) {
    await this.chatService.assertParticipant(id, user.id);
    const conversation = await this.chatService.findOne(id);
    const participantIds = conversation.participants.map((p) => p.user.id);
    await this.chatService.deleteConversation(id);
    this.chatGateway.broadcastConversationDeleted(id, participantIds);
    return { success: true };
  }

  @Post('messages')
  async sendMessage(@CurrentUser() user: User, @Body() dto: SendMessageDto) {
    const message = await this.chatService.sendMessage(dto.conversationId, user.id, dto.content, dto.attachmentUrl, dto.attachmentType);
    this.chatGateway.broadcastNewMessage(message);
    return message;
  }

  @Patch('messages/:id')
  async updateMessage(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string, @Body() body: UpdateMessageDto) {
    const message = await this.chatService.updateMessage(id, body.content, user.id);
    this.chatGateway.broadcastMessageUpdated(message);
    return message;
  }

  @Delete('messages/:id')
  async deleteMessage(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    const updated = await this.chatService.deleteMessage(id, user.id);
    this.chatGateway.broadcastMessageUpdated(updated);
    return { success: true };
  }

  @Get('conversations/:id/messages')
  async getMessages(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: User, @Query('limit') limit?: string) {
    await this.chatService.assertParticipant(id, user.id);
    return this.chatService.getMessages(id, Number(limit) || 500);
  }

  @Patch('conversations/:id')
  async updateConversation(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateConversationDto, @CurrentUser() user: User) {
    await this.chatService.assertParticipant(id, user.id);
    if (!dto.name) throw new BadRequestException('Nothing to update');
    const conversation = await this.chatService.updateConversation(id, dto.name);
    this.chatGateway.broadcastConversationUpdate(conversation);
    return conversation;
  }

  @Post('conversations/:id/participants')
  async addParticipants(@Param('id', ParseUUIDPipe) id: string, @Body() dto: AddParticipantsDto, @CurrentUser() user: User) {
    await this.chatService.assertParticipant(id, user.id);
    const conversation = await this.chatService.addParticipants(id, dto.userIds);
    this.chatGateway.broadcastParticipantsAdded(id, conversation);
    return conversation;
  }

  @Delete('conversations/:id/participants/:userId')
  async removeParticipant(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('userId', ParseUUIDPipe) userId: string,
    @CurrentUser() user: User,
  ) {
    await this.chatService.assertParticipant(id, user.id);
    await this.chatService.removeParticipant(id, userId);
    this.chatGateway.broadcastParticipantRemoved(id, userId);
    return { success: true };
  }
}
