import { IsString, IsNotEmpty, IsUUID, IsOptional, MaxLength } from 'class-validator';

export class SendMessageDto {
    @IsOptional()
    @IsString()
    @MaxLength(5000)
    content: string;

    @IsOptional()
    @IsString()
    attachmentUrl?: string;

    @IsOptional()
    @IsString()
    attachmentType?: string;

    @IsNotEmpty()
    @IsUUID()
    conversationId: string;
}
