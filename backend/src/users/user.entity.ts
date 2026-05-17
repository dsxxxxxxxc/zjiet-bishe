import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn } from 'typeorm';

@Entity('users') // 在 MySQL 中对应的表名
export class User {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ length: 50, unique: true })
  username: string;

  @Column({ length: 100, unique: true, nullable: true })
  email: string;

  @Column({ select: false })
  passwordHash: string; // 实际项目中密码需要加密存储

  @Column({ default: 'annotator' })
  role: string; // 角色：'admin' (管理员) 或 'annotator' (标注员)

  @CreateDateColumn()
  createdAt: Date; // 账号创建时间
}
