import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import {
  CurrentUser,
  AuthenticatedUser,
} from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { TransactionsService } from './transactions.service';
import { Throttle } from '@nestjs/throttler';

@ApiTags('Transactions')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('transactions')
export class TransactionsController {
  constructor(private readonly transactionsService: TransactionsService) {}

  @Get(':id/history')
  @ApiOperation({
    summary: 'Get transaction history',
    description:
      'Returns the state transition audit log in chronological order.',
  })
  @ApiResponse({ status: 200, description: 'History returned' })
  @ApiResponse({ status: 404, description: 'Transaction not found' })
  async history(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ) {
    const data = await this.transactionsService.getHistory(user.id, id);
    return { success: true, data };
  }
}
