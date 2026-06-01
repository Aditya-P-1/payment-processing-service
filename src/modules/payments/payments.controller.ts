import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  ParseIntPipe,
  Post,
  Query,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import {
  ApiBearerAuth,
  ApiHeader,
  ApiOperation,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../../common/decorators/current-user.decorator';
import { CorrelationId } from '../../common/decorators/correlation-id.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { IdempotencyInterceptor } from '../../common/interceptors/idempotency.interceptor';
import { TransactionStatus } from '../transactions/transaction-status.enum';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { PaymentsService } from './payments.service';

@ApiTags('Payments')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('payments')
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @Post()
  @UseInterceptors(IdempotencyInterceptor)
  @ApiHeader({
    name: 'Idempotency-Key',
    description: 'UUID v4 idempotency key',
  })
  @ApiOperation({
    summary: 'Create payment',
    description: 'Processes a tokenized-card payment.',
  })
  @ApiResponse({ status: 201, description: 'Payment created' })
  async create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreatePaymentDto,
    @Headers('Idempotency-Key') key: string,
    @CorrelationId() correlationId: string,
  ) {
    return {
      success: true,
      data: await this.payments.processPayment(
        user.id,
        dto,
        key,
        correlationId,
      ),
    };
  }

  @Get('idempotency-key')
  @ApiOperation({
    summary: 'Generate idempotency key',
    description:
      'Returns a valid UUID v4 for the payment Idempotency-Key header.',
  })
  @ApiResponse({ status: 200, description: 'Idempotency key generated' })
  generateIdempotencyKey() {
    return {
      success: true,
      data: { idempotencyKey: randomUUID() },
    };
  }

  @Get()
  @ApiOperation({
    summary: 'List payments',
    description: 'Returns paginated user payment history.',
  })
  @ApiQuery({
    name: 'status',
    required: false,
    type: String,
    enum: TransactionStatus,
    description: 'Optional payment status filter; omit to return all payments.',
  })
  @ApiQuery({
    name: 'page',
    required: false,
    type: Number,
    description: 'Page number for pagination. Defaults to 1.',
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    type: Number,
    description: 'Page size for pagination. Defaults to 20.',
  })
  async list(
    @CurrentUser() user: AuthenticatedUser,
    @Query('status') status?: TransactionStatus,
    @Query('page', new ParseIntPipe({ optional: true })) page = 1,
    @Query('limit', new ParseIntPipe({ optional: true })) limit = 20,
  ) {
    return {
      success: true,
      ...(await this.payments.list(user.id, status, page, limit)),
    };
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Get payment',
    description: 'Returns one payment by id.',
  })
  async get(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return { success: true, data: await this.payments.get(user.id, id) };
  }
}
