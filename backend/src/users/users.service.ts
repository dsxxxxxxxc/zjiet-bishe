import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { User } from './user.entity';
import { CreateUserDto } from './dto/create-user.dto';
import { LoginUserDto } from './dto/login-user.dto';
import { RegisterUserDto } from './dto/register-user.dto';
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

  async register(registerUserDto: RegisterUserDto) {
    const username = registerUserDto.username?.trim();
    const email = registerUserDto.email?.trim();
    const password = registerUserDto.password;

    if (!username || !email || !password) {
      throw new BadRequestException('username、email、password 不能为空');
    }

    const existing = await this.usersRepository.findOne({
      where: [{ username }, { email }],
    });

    if (existing) {
      throw new BadRequestException('用户名或邮箱已存在');
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const newUser = this.usersRepository.create({
      username,
      email,
      passwordHash,
      role: 'annotator',
    });

    const saved = await this.usersRepository.save(newUser);
    return this.sanitizeUser(saved);
  }

  async login(loginUserDto: LoginUserDto) {
    const account = loginUserDto.account?.trim();
    const password = loginUserDto.password;

    if (!account || !password) {
      throw new BadRequestException('account、password 不能为空');
    }

    const user = await this.usersRepository
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .where('user.username = :account OR user.email = :account', { account })
      .getOne();

    if (!user) {
      throw new BadRequestException('账号或密码错误');
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      throw new BadRequestException('账号或密码错误');
    }

    return this.sanitizeUser(user);
  }

  private sanitizeUser(user: User) {
    const { passwordHash, ...safeUser } = user as User & { passwordHash?: string };
    return safeUser;
  }
}