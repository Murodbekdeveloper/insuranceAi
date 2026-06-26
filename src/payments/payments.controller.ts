import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import {
  CurrentUser,
  type AuthUser,
} from '../common/decorators/current-user.decorator';
import { PaymentsService } from './payments.service';
import { AddCardDto } from './dto/add-card.dto';

@ApiTags('payments')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Get('cards')
  @ApiOperation({ summary: 'Saqlangan kartalar ro\'yxati' })
  listCards(@CurrentUser() user: AuthUser) {
    return this.paymentsService.listCards(user.userId);
  }

  @Post('cards')
  @ApiOperation({ summary: 'Yangi karta qo\'shish (mock tokenization)' })
  addCard(@CurrentUser() user: AuthUser, @Body() dto: AddCardDto) {
    return this.paymentsService.addCard(user.userId, dto);
  }

  @Delete('cards/:id')
  @ApiOperation({ summary: 'Kartani o\'chirish' })
  removeCard(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.paymentsService.removeCard(user.userId, id);
  }
}
