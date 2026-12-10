import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../../common/auth/jwt-auth.guard.js';
import { Roles } from '../../common/auth/roles.decorator.js';
import { RolesGuard } from '../../common/auth/roles.guard.js';
import type { Farmer } from '../../generated/prisma/client.js';
import { Role } from '../../generated/prisma/enums.js';
import { CreateFarmerDto } from './dto/create-farmer.dto.js';
import { UpdateFarmerDto } from './dto/update-farmer.dto.js';
import { FarmersService } from './farmers.service.js';

@Controller('farmers')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN, Role.FIELD_AGENT)
export class FarmersController {
  constructor(private readonly farmers: FarmersService) {}

  @Post()
  create(@Body() dto: CreateFarmerDto): Promise<Farmer> {
    return this.farmers.create(dto);
  }

  @Get()
  findAll(): Promise<Farmer[]> {
    return this.farmers.findAll();
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string): Promise<Farmer> {
    return this.farmers.findOne(id);
  }

  @Patch(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateFarmerDto,
  ): Promise<Farmer> {
    return this.farmers.update(id, dto);
  }
}
