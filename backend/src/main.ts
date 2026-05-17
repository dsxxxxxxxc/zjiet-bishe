import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  
  // 👇 新增这一行：允许跨域请求（极其重要）
  app.enableCors(); 
  
  await app.listen(3000);
}
bootstrap();