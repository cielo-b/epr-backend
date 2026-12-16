import {
  BadRequestException, Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query, UploadedFile, UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';
import { diskStorage } from 'multer';
import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import { ChatService } from './chat.service';
import { ChatGateway } from './chat.gateway';
import { CreateConversationDto } from './dto/create-conversation.dto';
import { SendMessageDto } from './dto/send-message.dto';
import { UpdateConversationDto } from './dto/update-conversation.dto';
import { AddParticipantsDto } from './dto/add-participants.dto';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { User } from '../entities/user.entity';
import { dataPath } from '../common/paths';

class UpdateMessageDto {
  @IsString()
  @MinLength(1)
  @MaxLength(5000)
  content: string;
}

const uploadDir = dataPath('uploads', 'chats');
fs.mkdirSync(uploadDir, { recursive: true });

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
    return { url: `/uploads/chats/${file.filename}`, type: file.mimetype };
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
