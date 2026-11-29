import { IsEmail, IsEnum, IsIn, MaxLength } from 'class-validator';
import { UserRole } from '../access-control';
import { InvitationRecipientType } from '../entities/identity-invitation.entity';

export class CreateInvitationDto {
  @IsIn([InvitationRecipientType.EMAIL])
  recipientType!: InvitationRecipientType;

  @MaxLength(320)
  @IsEmail()
  recipient!: string;

  @IsEnum(UserRole)
  role!: UserRole.TEACHER | UserRole.ADMIN;
}
