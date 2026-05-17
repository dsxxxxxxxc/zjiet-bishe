import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, UpdateDateColumn, ManyToOne, JoinColumn } from 'typeorm';
import { User } from '../users/user.entity';

@Entity('tasks')
export class Task {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ length: 255 })
  title: string; // 任务包名称

  @Column({ type: 'text' })
  rawData: string; // 需要标注的原始数据（比如一段文本或图片URL）

  @Column({ type: 'text', nullable: true })
  annotationResult: string; // 标注员提交的结果（通常存 JSON 字符串）

  @Column({ default: 'pending' })
  status: string; // 状态：'pending' (待领取), 'in_progress' (标注中), 'completed' (已完成)

  @Column({ type: 'int', nullable: true })
  qualityScore: number; // 质检评分 (0-100)，用于后续生成质量报表

  // 关联：这个任务是被哪个标注员领走的？
  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({ name: 'assigneeId' })
  assignee: User | null;

  @CreateDateColumn()
  createdAt: Date; // 任务发布时间

  @UpdateDateColumn()
  updatedAt: Date; // 任务最后更新时间（完成时间）
}