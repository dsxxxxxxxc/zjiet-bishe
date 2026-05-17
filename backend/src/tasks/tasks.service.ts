import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Task } from './task.entity';
import { User } from '../users/user.entity';
import { CreateTaskDto } from './dto/create-task.dto';
import { UpdateTaskDto } from './dto/update-task.dto';

@Injectable()
export class TasksService {
  constructor(
    @InjectRepository(Task)
    private tasksRepository: Repository<Task>,
    @InjectRepository(User)
    private usersRepository: Repository<User>,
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

  async assignTask(taskId: number, supervisorId: number, assigneeId: number) {
    const task = await this.findOne(taskId);

    if (task.status !== 'pending') {
      throw new BadRequestException('只能分配处于“待领取”状态的任务');
    }

    const supervisor = await this.usersRepository.findOneBy({ id: supervisorId });
    if (!supervisor || supervisor.role !== 'supervisor') {
      throw new BadRequestException('只有主管可以分配任务');
    }

    const assignee = await this.usersRepository.findOneBy({ id: assigneeId });
    if (!assignee) {
      throw new BadRequestException('未找到被分配的用户');
    }

    task.assignee = { id: assigneeId } as User;
    task.status = 'in_progress';

    return await this.tasksRepository.save(task);
  }

  async reassignTask(taskId: number, supervisorId: number, assigneeId: number) {
    const task = await this.findOne(taskId);

    if (task.status !== 'in_progress' && task.status !== 'completed') {
      throw new BadRequestException('只能改派处于“标注中/已完成”状态的任务');
    }

    const supervisor = await this.usersRepository.findOneBy({ id: supervisorId });
    if (!supervisor || supervisor.role !== 'supervisor') {
      throw new BadRequestException('只有主管可以改派任务');
    }

    const assignee = await this.usersRepository.findOneBy({ id: assigneeId });
    if (!assignee) {
      throw new BadRequestException('未找到被分配的用户');
    }

    task.assignee = { id: assigneeId } as User;
    return await this.tasksRepository.save(task);
  }

  async forceComplete(taskId: number, supervisorId: number) {
    const task = await this.findOne(taskId);

    if (task.status !== 'in_progress') {
      throw new BadRequestException('只能强制完成处于“标注中”状态的任务');
    }

    const supervisor = await this.usersRepository.findOneBy({ id: supervisorId });
    if (!supervisor || supervisor.role !== 'supervisor') {
      throw new BadRequestException('只有主管可以强制完成任务');
    }

    task.status = 'completed';
    return await this.tasksRepository.save(task);
  }

  async resetToPending(taskId: number, supervisorId: number) {
    const task = await this.findOne(taskId);

    if (task.status !== 'in_progress' && task.status !== 'completed') {
      throw new BadRequestException('只能撤回处于“标注中/已完成”状态的任务');
    }

    const supervisor = await this.usersRepository.findOneBy({ id: supervisorId });
    if (!supervisor || supervisor.role !== 'supervisor') {
      throw new BadRequestException('只有主管可以撤回任务');
    }

    task.assignee = null;
    task.status = 'pending';
    return await this.tasksRepository.save(task);
  }

  async reopenTask(taskId: number, supervisorId: number) {
    const task = await this.findOne(taskId);

    if (task.status !== 'completed') {
      throw new BadRequestException('只能重新打开处于“已完成”状态的任务');
    }

    const supervisor = await this.usersRepository.findOneBy({ id: supervisorId });
    if (!supervisor || supervisor.role !== 'supervisor') {
      throw new BadRequestException('只有主管可以重新打开任务');
    }

    task.status = 'in_progress';
    return await this.tasksRepository.save(task);
  }
}