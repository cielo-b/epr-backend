import { IsString, IsNotEmpty, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class SetPasswordDto {
    @ApiProperty({ example: 'your-reset-token' })
    @IsString()
    @IsNotEmpty()
    token: string;

    @ApiProperty({ example: 'a-long-passphrase', minLength: 8 })
    @IsString()
    @MinLength(8)
    newPassword: string;
}
