import { OmitType, PartialType } from '@nestjs/swagger';
import { CreateUserDto } from './create-user.dto';

/** Admin update of another user. Passwords change only through the reset flow or /users/me/password. */
export class UpdateUserDto extends PartialType(OmitType(CreateUserDto, ['password'] as const)) {}
