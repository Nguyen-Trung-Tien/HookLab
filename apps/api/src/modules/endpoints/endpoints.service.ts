import { HttpStatus, Injectable } from '@nestjs/common';
import {
  ERROR_CODES,
  type CreateEndpointDto,
  type EndpointDto,
  type UpdateEndpointDto,
} from '@hooklab/shared';
import { AppException } from '../../common/exceptions/app.exception';
import { EndpointsRepository, type EndpointRow } from './endpoints.repository';

function isPgUniqueViolation(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code: unknown }).code === '23505'
  );
}

@Injectable()
export class EndpointsService {
  constructor(private readonly endpointsRepo: EndpointsRepository) {}

  async list(workspaceId: string): Promise<EndpointDto[]> {
    const rows = await this.endpointsRepo.listByWorkspace(workspaceId);
    return rows.map((row) => this.toDto(row));
  }

  async getById(id: string, workspaceId: string): Promise<EndpointDto> {
    const row = await this.endpointsRepo.findByIdInWorkspace(id, workspaceId);
    if (!row) {
      throw new AppException(
        ERROR_CODES.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        `Endpoint ${id} not found.`,
      );
    }
    return this.toDto(row);
  }

  async create(
    workspaceId: string,
    userId: string,
    dto: CreateEndpointDto,
  ): Promise<EndpointDto> {
    try {
      const created = await this.endpointsRepo.create({
        workspaceId,
        name: dto.name,
        slug: dto.slug,
        description: dto.description ?? null,
        createdBy: userId,
      });
      return this.toDto(created);
    } catch (err: unknown) {
      if (isPgUniqueViolation(err)) {
        throw new AppException(
          ERROR_CODES.CONFLICT,
          HttpStatus.CONFLICT,
          `Endpoint slug "${dto.slug}" already exists.`,
          { slug: dto.slug },
        );
      }
      throw err;
    }
  }

  async update(
    id: string,
    workspaceId: string,
    dto: UpdateEndpointDto,
  ): Promise<EndpointDto> {
    const updated = await this.endpointsRepo.updateInWorkspace(id, workspaceId, {
      ...(dto.name !== undefined ? { name: dto.name } : {}),
      ...(dto.description !== undefined ? { description: dto.description } : {}),
      ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
    });

    if (!updated) {
      throw new AppException(
        ERROR_CODES.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        `Endpoint ${id} not found.`,
      );
    }
    return this.toDto(updated);
  }

  async remove(id: string, workspaceId: string): Promise<EndpointRow> {
    const deleted = await this.endpointsRepo.deleteInWorkspace(id, workspaceId);
    if (!deleted) {
      throw new AppException(
        ERROR_CODES.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        `Endpoint ${id} not found.`,
      );
    }
    return deleted;
  }

  toDto(row: EndpointRow): EndpointDto {
    return {
      id: row.id,
      workspaceId: row.workspaceId,
      name: row.name,
      slug: row.slug,
      description: row.description,
      isActive: row.isActive,
      createdBy: row.createdBy,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }
}
