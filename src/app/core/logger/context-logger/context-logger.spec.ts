import { ContextLogger } from './context-logger';
import type { LoggerService } from '../logger/logger.service';

type Method = 'debug' | 'info' | 'warn' | 'error';

describe('ContextLogger', () => {
  let logger: Record<Method, ReturnType<typeof vi.fn>>;
  let contextLogger: ContextLogger;

  beforeEach(() => {
    logger = { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() };
    contextLogger = new ContextLogger(logger as unknown as LoggerService, 'TestContext');
  });

  it.each<Method>(['debug', 'info', 'warn', 'error'])(
    'prefixes %s() messages with the context and passes params through',
    (method) => {
      const error = new Error('boom');

      contextLogger[method]('message', error, 2);

      expect(logger[method]).toHaveBeenCalledExactlyOnceWith('[TestContext] message', error, 2);
    },
  );

  it('stringifies a non-string message', () => {
    contextLogger.error(new Error('boom'));

    expect(logger.error).toHaveBeenCalledWith('[TestContext] Error: boom');
  });
});
