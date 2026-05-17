import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { User } from './users/user.entity';   // 👈 引入 User
import { Task } from './tasks/task.entity';   // 👈 引入 Task
import { UsersModule } from './users/users.module';
import { TasksModule } from './tasks/tasks.module';

@Module({
  imports: [
    TypeOrmModule.forRoot({
      type: 'mysql',
      host: 'localhost',
      port: 3306,
      username: 'root', 
      password: 'guc200523', // 保持你之前的密码
      database: 'annotation_platform', 
      entities: [User, Task], // 👈 关键：把实体类放进这个数组里
      synchronize: true, 
    }),
    UsersModule,
    TasksModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}