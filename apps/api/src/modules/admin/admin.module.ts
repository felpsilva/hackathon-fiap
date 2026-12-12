import { Module } from '@nestjs/common';
import { AdminInicialService } from './admin-inicial.service';
import { AdminController } from './admin.controller';

@Module({
  controllers: [AdminController],
  providers: [AdminInicialService],
})
export class AdminModule {}
