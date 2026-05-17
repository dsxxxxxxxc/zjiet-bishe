import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { TasksService } from './tasks.service';
import { CreateTaskDto } from './dto/create-task.dto';
import { UpdateTaskDto } from './dto/update-task.dto';
import { AssignTaskDto } from './dto/assign-task.dto';
import { ReassignTaskDto } from './dto/reassign-task.dto';
import { SupervisorActionDto } from './dto/supervisor-action.dto';

@Controller('tasks')
export class TasksController {
  constructor(private readonly tasksService: TasksService) {}

  @Post()
  create(@Body() createTaskDto: CreateTaskDto) {
    return this.tasksService.create(createTaskDto);
  }

  @Get()
  findAll() {
    return this.tasksService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.tasksService.findOne(+id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateTaskDto: UpdateTaskDto) {
    return this.tasksService.update(+id, updateTaskDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.tasksService.remove(+id);
  }

  // 👇 新增的认领任务接口
  @Post(':id/claim')
  claimTask(
    @Param('id') id: string, 
    @Body('userId') userId: number
  ) {
    return this.tasksService.claimTask(+id, userId);
  }

  // 👇 新增的提交结果接口
  @Post(':id/submit')
  submitTask(
    @Param('id') id: string, 
    @Body('annotationResult') result: string
  ) {
    return this.tasksService.submitTask(+id, result);
  }

  @Post(':id/assign')
  assignTask(
    @Param('id') id: string,
    @Body() assignTaskDto: AssignTaskDto
  ) {
    return this.tasksService.assignTask(+id, assignTaskDto.supervisorId, assignTaskDto.assigneeId);
  }

  @Post(':id/reassign')
  reassignTask(
    @Param('id') id: string,
    @Body() reassignTaskDto: ReassignTaskDto
  ) {
    return this.tasksService.reassignTask(+id, reassignTaskDto.supervisorId, reassignTaskDto.assigneeId);
  }

  @Post(':id/force-complete')
  forceComplete(
    @Param('id') id: string,
    @Body() actionDto: SupervisorActionDto
  ) {
    return this.tasksService.forceComplete(+id, actionDto.supervisorId);
  }

  @Post(':id/reset')
  resetToPending(
    @Param('id') id: string,
    @Body() actionDto: SupervisorActionDto
  ) {
    return this.tasksService.resetToPending(+id, actionDto.supervisorId);
  }

  @Post(':id/reopen')
  reopenTask(
    @Param('id') id: string,
    @Body() actionDto: SupervisorActionDto
  ) {
    return this.tasksService.reopenTask(+id, actionDto.supervisorId);
  }
} // 👈 必须确保最后一个大括号包住了所有的方法！