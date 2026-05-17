import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TasksService } from './tasks.service';
import { TasksController } from './tasks.controller';
import { Task } from './task.entity';
import { User } from '../users/user.entity';

@Module({
  // 👇 把 Task 实体注册到当前模块
  imports: [TypeOrmModule.forFeature([Task, User])], 
  controllers: [TasksController],
  providers: [TasksService],
})
export class TasksModule {}