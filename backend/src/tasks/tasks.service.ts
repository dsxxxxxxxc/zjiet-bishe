import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Task } from './task.entity';
import { CreateTaskDto } from './dto/create-task.dto';
import { UpdateTaskDto } from './dto/update-task.dto';

@Injectable()
export class TasksService {
  constructor(
    @InjectRepository(Task)
    private tasksRepository: Repository<Task>,
  ) {}

  // --- 基础 CRUD ---
  async create(createTaskDto: CreateTaskDto) {
    const newTask = this.tasksRepository.create({
      title: createTaskDto.title,
      rawData: createTaskDto.rawData,
      status: 'pending', 
    });
    return await this.tasksRepository.save(newTask);
  }

  async findAll() {
    return await this.tasksRepository.find({ relations: ['assignee'] });
  }

  async findOne(id: number) {
    const task = await this.tasksRepository.findOne({
      where: { id },
      relations: ['assignee']
    });
    if (!task) {
      throw new NotFoundException(`没找到 ID 为 ${id} 的任务`);
    }
    return task;
  }

  async update(id: number, updateTaskDto: UpdateTaskDto) {
    await this.tasksRepository.update(id, updateTaskDto);
    return this.findOne(id);
  }

  async remove(id: number) {
    await this.tasksRepository.delete(id);
    return { message: `任务 ID ${id} 已成功删除` };
  }

  // 👇 --- 新增：核心业务流转 --- 👇

  // 6. 标注员认领任务
  async claimTask(taskId: number, userId: number) {
    const task = await this.findOne(taskId);
    
    // 防御性编程：检查任务状态
    if (task.status !== 'pending') {
      throw new BadRequestException('该任务已被领取或已完成，手慢无！');
    }

    // 将任务分配给该用户，并改变状态
    task.assignee = { id: userId } as any; // 关联 User 表的主键
    task.status = 'in_progress';
    
    return await this.tasksRepository.save(task);
  }

  // 7. 提交标注结果
  async submitTask(taskId: number, annotationResult: string) {
    const task = await this.findOne(taskId);

    if (task.status !== 'in_progress') {
      throw new BadRequestException('只能提交处于“标注中”状态的任务！');
    }

    // 写入标注结果并完成任务
    task.annotationResult = annotationResult;
    task.status = 'completed';

    return await this.tasksRepository.save(task);
  }
}