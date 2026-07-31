import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Public } from '../auth/decorators/public.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '../generated/prisma/client';
import { AttributeOptionsService } from './attribute-options.service';
import { CreateAttributeOptionDto } from './dto/create-attribute-option.dto';
import { FindAttributeOptionsDto } from './dto/find-attribute-options.dto';
import { UpdateAttributeOptionDto } from './dto/update-attribute-option.dto';

@ApiTags('attribute-options')
@Controller('attribute-options')
export class AttributeOptionsController {
  constructor(
    private readonly attributeOptionsService: AttributeOptionsService,
  ) {}

  @Public()
  @Get()
  findActive(@Query() query: FindAttributeOptionsDto) {
    return this.attributeOptionsService.findActive(query.groupKey);
  }

  @Public()
  @Get('version')
  getVersion() {
    return this.attributeOptionsService.getVersion();
  }

  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  @Get('all')
  findAll(@Query() query: FindAttributeOptionsDto) {
    return this.attributeOptionsService.findAll(query.groupKey);
  }

  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  @Get('groups')
  groups() {
    return this.attributeOptionsService.groups();
  }

  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  @Post()
  create(@Body() dto: CreateAttributeOptionDto) {
    return this.attributeOptionsService.create(dto);
  }

  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateAttributeOptionDto) {
    return this.attributeOptionsService.update(id, dto);
  }

  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.attributeOptionsService.remove(id);
  }
}
