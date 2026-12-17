import { Body, Controller, Get, Post, Patch, Delete, Param, Req, UseGuards, BadRequestException, Inject } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UsersService } from './users.service';
import { InviteMemberDto } from './dto/invite-member.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { ValidatedBody } from '../../common/validated-body.decorator';

@ApiTags('users')
@Controller('users')
export class UsersController {
  constructor(@Inject(UsersService) private readonly usersService: UsersService) {}

  @Get('me')
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiOperation({ summary: "Get the signed-in user's profile (Settings → Account)" })
  async getMe(@Req() req: any) {
    return { data: await this.usersService.getProfile(req.user.id) };
  }

  @Patch('me')
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiOperation({ summary: "Update the signed-in user's name and/or profile photo" })
  async updateMe(@Req() req: any, @ValidatedBody(UpdateProfileDto) dto: UpdateProfileDto) {
    return { data: await this.usersService.updateProfile(req.user.id, dto) };
  }

  @Get('organization')
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get current user organization info with limits' })
  async getOrganizationInfo(@Req() req: any) {
    const userId = req.user?.id;
    if (!userId || !this.usersService) {
      return { data: null };
    }
    const info = await this.usersService.getUserOrganizationInfo(userId);
    return { data: info };
  }

  /** US-EDIT-069 — the organization's market and its AI image policy (read by the editor and Settings). */
  @Get('organization/market')
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiOperation({ summary: "Get the organization's market (country) and AI image policy" })
  async getMarket(@Req() req: any) {
    return { data: await this.usersService.getMarket(req.user.organizationId ?? null) };
  }

  /** US-EDIT-069 — Settings › Organization: set the market. Any member, like the other organization settings (no roles exist). */
  @Patch('organization/market')
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiOperation({ summary: "Set the organization's market (country, optional region)" })
  async setMarket(@Req() req: any, @Body() body: unknown) {
    return { data: await this.usersService.setMarket(req.user.organizationId ?? null, body) };
  }

  @Get('organization/members')
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get organization members' })
  async getOrganizationMembers(@Req() req: any) {
    const organizationId = req.user.organizationId;
    if (!organizationId) {
      throw new BadRequestException('User not part of an organization');
    }
    const members = await this.usersService.getOrganizationUsers(organizationId);
    return { data: members };
  }

  @Get('organization/slots')
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get remaining user slots for organization' })
  async getRemainingSlots(@Req() req: any) {
    const organizationId = req.user.organizationId;
    if (!organizationId) {
      return { data: { current: 1, limit: 1, remaining: 0 } };
    }
    const slots = await this.usersService.getRemainingUserSlots(organizationId);
    return { data: slots };
  }

  @Post('organization/members/invite')
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Add member by email (account must already exist)' })
  async inviteMember(@Req() req: any, @ValidatedBody(InviteMemberDto) dto: InviteMemberDto) {
    const organizationId = req.user.organizationId;
    if (!organizationId) {
      throw new BadRequestException('User not part of an organization');
    }
    await this.usersService.inviteUserByEmail(organizationId, dto.email);
    return { success: true, message: 'User added to organization' };
  }

  @Post('organization/members/:userId')
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Add user to organization (with limit check)' })
  async addMember(@Req() req: any, @Param('userId') userId: string) {
    const organizationId = req.user.organizationId;
    if (!organizationId) {
      throw new BadRequestException('User not part of an organization');
    }
    await this.usersService.addUserToOrganization(userId, organizationId);
    return { success: true, message: 'User added to organization' };
  }

  @Delete('organization/members/:userId')
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Remove user from organization' })
  async removeMember(@Req() req: any, @Param('userId') userId: string) {
    const organizationId = req.user.organizationId;
    if (!organizationId) {
      throw new BadRequestException('User not part of an organization');
    }
    await this.usersService.removeUserFromOrganization(organizationId, userId);
    return { success: true, message: 'User removed from organization' };
  }
}
