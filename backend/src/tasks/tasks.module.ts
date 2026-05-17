import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TasksService } from './tasks.service';
import { TasksController } from './tasks.controller';
import { Task } from './task.entity'; // 👈 引入刚刚建好的 Task 实体

@Module({
  // 👇 把 Task 实体注册到当前模块
  imports: [TypeOrmModule.forFeature([Task])], 
  controllers: [TasksController],
  providers: [TasksService],
})
export class TasksModule {}