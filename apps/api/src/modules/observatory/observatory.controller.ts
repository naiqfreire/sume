import { Controller, Get, Header, Query } from '@nestjs/common';
import { ObservatoryQueryDto } from './dto/observatory-query.dto.js';
import {
  ObservatoryService,
  type ObservatoryResponse,
} from './observatory.service.js';

@Controller('observatory')
export class ObservatoryController {
  constructor(private readonly observatory: ObservatoryService) {}

  @Get('h3')
  @Header('Cache-Control', 'public, max-age=60')
  findCells(@Query() query: ObservatoryQueryDto): Promise<ObservatoryResponse> {
    return this.observatory.findCells(query);
  }
}
