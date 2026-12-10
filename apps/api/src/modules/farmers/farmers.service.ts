import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service.js';
import { Prisma, type Farmer } from '../../generated/prisma/client.js';
import type { CreateFarmerDto } from './dto/create-farmer.dto.js';
import type { UpdateFarmerDto } from './dto/update-farmer.dto.js';

const isPrismaError = (error: unknown, code: string): boolean =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === code;

@Injectable()
export class FarmersService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateFarmerDto): Promise<Farmer> {
    try {
      return await this.prisma.farmer.create({ data: dto });
    } catch (error) {
      if (isPrismaError(error, 'P2002')) {
        throw new ConflictException('Tax ID already registered');
      }
      throw error;
    }
  }

  findAll(): Promise<Farmer[]> {
    return this.prisma.farmer.findMany({ orderBy: { createdAt: 'desc' } });
  }

  async findOne(id: string): Promise<Farmer> {
    const farmer = await this.prisma.farmer.findUnique({ where: { id } });

    if (!farmer) {
      throw new NotFoundException('Farmer not found');
    }

    return farmer;
  }

  async update(id: string, dto: UpdateFarmerDto): Promise<Farmer> {
    try {
      return await this.prisma.farmer.update({ where: { id }, data: dto });
    } catch (error) {
      if (isPrismaError(error, 'P2025')) {
        throw new NotFoundException('Farmer not found');
      }
      if (isPrismaError(error, 'P2002')) {
        throw new ConflictException('Tax ID already registered');
      }
      throw error;
    }
  }
}
