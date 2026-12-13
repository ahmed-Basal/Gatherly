import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  RawBodyRequest,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Request } from 'express';
import { AuthenticatedUser, CurrentUser, Public, Roles } from '../../common/decorators/auth.decorators';
import { ApiResponseDto } from '../../common/dto/api-response.dto';
import { CheckInTicketDto } from './dto/payments.dto';
import { PaymentsService } from './payments.service';

@ApiTags('Payments & Ticketing')
@Controller('api')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @ApiBearerAuth()
  @Post('payments/checkout/:activityId')
  @HttpCode(HttpStatus.OK)
  @ApiHeader({ name: 'Idempotency-Key', required: false })
  @ApiOperation({ summary: 'Reserve a 30-minute paid ticket seat and create Stripe or Sandbox checkout' })
  async createCheckout(
    @Param('activityId') activityId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    const session = await this.paymentsService.createCheckout(activityId, user, idempotencyKey);
    return ApiResponseDto.ok(session);
  }

  @ApiBearerAuth()
  @Post('payments/sandbox-complete/:orderId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Complete a sandbox demo checkout order and issue GATHERLY-* check-in code' })
  async sandboxComplete(
    @Param('orderId') orderId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const order = await this.paymentsService.sandboxCompleteOrder(orderId, user);
    return ApiResponseDto.ok(order, 'Sandbox ticket confirmed');
  }

  @Public()
  @Post('payments/webhook')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Stripe webhook endpoint (signature-verified, deduplicated)' })
  async handleWebhook(
    @Req() req: RawBodyRequest<Request>,
    @Headers('stripe-signature') signature?: string,
  ) {
    if (!req.rawBody || !signature) {
      throw new BadRequestException('Missing raw webhook body or Stripe-Signature header');
    }
    return this.paymentsService.processStripeWebhook(req.rawBody, signature);
  }

  @ApiBearerAuth()
  @Roles(Role.Organizer, Role.Admin)
  @Post('payments/check-in')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Check in an attendee ticket via GATHERLY-* QR code' })
  async checkIn(
    @Body() dto: CheckInTicketDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: Request,
  ) {
    const result = await this.paymentsService.checkInTicket(dto.checkInCode, user, req.ip);
    return ApiResponseDto.ok(result, 'Ticket checked in successfully');
  }

  @ApiBearerAuth()
  @Get('payments/my-orders')
  @ApiOperation({ summary: 'List ticket orders for the authenticated user' })
  async getMyOrders(@CurrentUser() user: AuthenticatedUser) {
    const orders = await this.paymentsService.getMyOrders(user.userId);
    return ApiResponseDto.ok(orders);
  }

  @ApiBearerAuth()
  @Get('payments/orders/:orderId/status')
  @ApiOperation({ summary: 'Get live status of a specific ticket order' })
  async getOrderStatus(
    @Param('orderId') orderId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const order = await this.paymentsService.getOrderStatus(orderId, user);
    return ApiResponseDto.ok(order);
  }

  @ApiBearerAuth()
  @Roles(Role.Admin)
  @Post('admin/orders/:orderId/refund')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Refund a paid ticket order and promote FIFO waitlist (Admin only)' })
  async refundOrder(
    @Param('orderId') orderId: string,
    @CurrentUser() actor: AuthenticatedUser,
    @Req() req: Request,
  ) {
    const refunded = await this.paymentsService.refundOrder(orderId, actor, req.ip);
    return ApiResponseDto.ok(refunded, 'Order refunded');
  }
}
