import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../../common/decorators/current-user.decorator';
import { CorrelationId } from '../../common/decorators/correlation-id.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { AddCardDto } from './dto/add-card.dto';
import { CardsService } from './cards.service';

@ApiTags('Cards')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('cards')
export class CardsController {
  constructor(private readonly cards: CardsService) {}

  @Post()
  @ApiOperation({
    summary: 'Add card',
    description: 'Encrypts, stores, and tokenizes a card.',
  })
  @ApiResponse({ status: 201, description: 'Card added' })
  async add(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: AddCardDto,
    @CorrelationId() correlationId: string,
  ) {
    return {
      success: true,
      data: await this.cards.addCard(user.id, dto, correlationId),
    };
  }

  @Get()
  @ApiOperation({
    summary: 'List cards',
    description: 'Lists active masked cards.',
  })
  async list(@CurrentUser() user: AuthenticatedUser) {
    return { success: true, data: await this.cards.listCards(user.id) };
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Remove card',
    description: 'Soft deletes a card and deactivates tokens.',
  })
  async remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @CorrelationId() correlationId: string,
  ): Promise<void> {
    await this.cards.removeCard(user.id, id, correlationId);
  }
}
