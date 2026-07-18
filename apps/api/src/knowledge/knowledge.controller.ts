import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { SessionGuard } from '../session.js';
import { ZodValidationPipe } from '../validation.js';
import {
  CurrentOrganization,
  OrganizationContextGuard,
  PermissionGuard,
  RequirePermission,
} from '../organizations/organization.authorization.js';
import type { OrganizationContext } from '../organizations/organization.repository.js';
import {
  activeSchema,
  documentIdSchema,
  retrievalSchema,
  uploadMetadataSchema,
  type RetrievalInput,
  type UploadMetadata,
} from './knowledge.schemas.js';
import { KnowledgeService } from './knowledge.service.js';

@Controller('v1/organizations/:organizationId/knowledge')
@UseGuards(SessionGuard, OrganizationContextGuard, PermissionGuard)
export class KnowledgeController {
  constructor(private readonly service: KnowledgeService) {}
  @Get() @RequirePermission('knowledge.read') list(
    @CurrentOrganization() context: OrganizationContext,
  ) {
    return this.service.list(context);
  }
  @Post()
  @RequirePermission('knowledge.manage')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 10 * 1024 * 1024, files: 1 } }))
  upload(
    @CurrentOrganization() context: OrganizationContext,
    @Body(new ZodValidationPipe(uploadMetadataSchema)) metadata: UploadMetadata,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    return this.service.upload(context, metadata, file);
  }
  @Post('retrieve') @RequirePermission('knowledge.retrieve') retrieve(
    @CurrentOrganization() context: OrganizationContext,
    @Body(new ZodValidationPipe(retrievalSchema)) input: RetrievalInput,
  ) {
    return this.service.retrieve(context, input);
  }
  @Get(':documentId/versions')
  @RequirePermission('knowledge.read')
  versions(
    @CurrentOrganization() context: OrganizationContext,
    @Param('documentId', new ZodValidationPipe(documentIdSchema)) documentId: string,
  ) {
    return this.service.listVersions(context, documentId);
  }
  @Get(':documentId/versions/:versionId/chunks/:chunkId')
  @RequirePermission('knowledge.read')
  citation(
    @CurrentOrganization() context: OrganizationContext,
    @Param('documentId', new ZodValidationPipe(documentIdSchema)) documentId: string,
    @Param('versionId', new ZodValidationPipe(documentIdSchema)) versionId: string,
    @Param('chunkId', new ZodValidationPipe(documentIdSchema)) chunkId: string,
  ) {
    return this.service.citation(context, documentId, versionId, chunkId);
  }
  @Post(':documentId/replace')
  @RequirePermission('knowledge.manage')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 10 * 1024 * 1024, files: 1 } }))
  replace(
    @CurrentOrganization() context: OrganizationContext,
    @Param('documentId', new ZodValidationPipe(documentIdSchema)) documentId: string,
    @Body(new ZodValidationPipe(uploadMetadataSchema)) metadata: UploadMetadata,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    return this.service.replace(context, documentId, metadata, file);
  }
  @Post(':documentId/reprocess') @RequirePermission('knowledge.manage') reprocess(
    @CurrentOrganization() context: OrganizationContext,
    @Param('documentId', new ZodValidationPipe(documentIdSchema)) documentId: string,
  ) {
    return this.service.reprocess(context, documentId);
  }
  @Patch(':documentId') @RequirePermission('knowledge.manage') active(
    @CurrentOrganization() context: OrganizationContext,
    @Param('documentId', new ZodValidationPipe(documentIdSchema)) documentId: string,
    @Body(new ZodValidationPipe(activeSchema)) input: { active: boolean },
  ) {
    return this.service.setActive(context, documentId, input.active);
  }
  @Delete(':documentId') @HttpCode(204) @RequirePermission('knowledge.manage') async remove(
    @CurrentOrganization() context: OrganizationContext,
    @Param('documentId', new ZodValidationPipe(documentIdSchema)) documentId: string,
  ) {
    await this.service.remove(context, documentId);
  }
}
