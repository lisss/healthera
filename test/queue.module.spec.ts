import { Test, TestingModule } from '@nestjs/testing';
import { QueueModule } from '../src/messaging/queue.module';

describe('QueueModule', () => {
  let module: TestingModule;

  beforeEach(async () => {
    module = await Test.createTestingModule({
      imports: [QueueModule],
    }).compile();
  });

  it('should be defined', () => {
    expect(module).toBeDefined();
  });
});