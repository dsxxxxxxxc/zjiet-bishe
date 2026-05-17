import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from './user.entity';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private usersRepository: Repository<User>,
  ) {}

  // 1. 创建用户 (Create)
  async create(createUserDto: CreateUserDto) {
    const newUser = this.usersRepository.create({
      username: createUserDto.username,
      passwordHash: createUserDto.passwordHash,
      role: 'annotator'
    });
    return await this.usersRepository.save(newUser);
  }

  // 2. 查询所有用户 (Read All)
  async findAll() {
    return await this.usersRepository.find();
  }

  // 3. 查询单个用户 (Read One) - 刚刚缺少的
  async findOne(id: number) {
    const user = await this.usersRepository.findOneBy({ id });
    if (!user) {
      throw new NotFoundException(`没找到 ID 为 ${id} 的用户`);
    }
    return user;
  }

  // 4. 更新用户 (Update) - 刚刚缺少的
  async update(id: number, updateUserDto: UpdateUserDto) {
    await this.usersRepository.update(id, updateUserDto);
    return this.findOne(id); // 更新完后再查一次返回最新数据
  }

  // 5. 删除用户 (Delete) - 刚刚缺少的
  async remove(id: number) {
    await this.usersRepository.delete(id);
    return { message: `用户 ID ${id} 已成功删除` };
  }
}