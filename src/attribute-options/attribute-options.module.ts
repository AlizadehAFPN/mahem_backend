import { Module } from '@nestjs/common';
import { AttributeOptionsController } from './attribute-options.controller';
import { AttributeOptionsService } from './attribute-options.service';

@Module({
  controllers: [AttributeOptionsController],
  providers: [AttributeOptionsService],
})
export class AttributeOptionsModule {}
