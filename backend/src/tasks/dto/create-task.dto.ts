export class CreateTaskDto {
  title: string;   // 任务包名称
  rawData: string; // 需要标注的原始数据（比如一段文本或图片的 URL）
}