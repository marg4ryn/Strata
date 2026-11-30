import { TestBed } from '@angular/core/testing';
import type { MockInstance } from 'vitest';

import { environment } from '@env/environment';
import { ContextLogger } from '../context-logger/context-logger';
import { LogLevel } from '../logger.model';
import { LoggerService } from './logger.service';

vi.mock('@env/environment', () => ({
  environment: {
    production: false,
    apiUrl: 'http://localhost:8080/api',
    enableLogging: true,
    logLevel: LogLevel.DEBUG,
  },
}));

type Method = 'debug' | 'info' | 'warn' | 'error';

const METHODS: Method[] = ['debug', 'info', 'warn', 'error'];

const CONSOLE_METHOD = {
  debug: 'log',
  info: 'info',
  warn: 'warn',
  error: 'error',
} as const satisfies Record<Method, keyof Console>;

describe('LoggerService', () => {
  let console$: Record<Method, MockInstance>;

  beforeEach(() => {
    const silence = (method: Method) =>
      vi.spyOn(console, CONSOLE_METHOD[method]).mockImplementation(() => undefined);

    console$ = {
      debug: silence('debug'),
      info: silence('info'),
      warn: silence('warn'),
      error: silence('error'),
    };
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  /** The service reads the environment once, when it is created. */
  function createLogger(enableLogging = true, logLevel = LogLevel.DEBUG): LoggerService {
    environment.enableLogging = enableLogging;
    environment.logLevel = logLevel;
    return TestBed.inject(LoggerService);
  }

  function loggedMethods(): Method[] {
    return METHODS.filter((method) => console$[method].mock.calls.length > 0);
  }

  it.each(METHODS.map((method) => [method, CONSOLE_METHOD[method]]))(
    'writes %s() messages to console.%s',
    (method) => {
      createLogger()[method as Method]('message');

      expect(loggedMethods()).toEqual([method]);
    },
  );

  it('prefixes messages with a timestamp and the level and passes params through', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(Date.UTC(2000, 0, 1, 1, 1, 1, 1)));
    const params = [{ foo: 'foo' }, { bar: 'bar' }];

    createLogger().warn('message', ...params);

    expect(console$.warn).toHaveBeenCalledWith(
      '[2000-01-01T01:01:01.001Z] [WARN]',
      'message',
      ...params,
    );
  });

  it.each([
    [LogLevel.DEBUG, ['debug', 'info', 'warn', 'error']],
    [LogLevel.INFO, ['info', 'warn', 'error']],
    [LogLevel.WARN, ['warn', 'error']],
    [LogLevel.ERROR, ['error']],
  ])('at level %s logs only messages of that level or higher', (level, expected) => {
    const logger = createLogger(true, level);

    METHODS.forEach((method) => logger[method]('message'));

    expect(loggedMethods()).toEqual(expected);
  });

  it('logs nothing when logging is disabled', () => {
    const logger = createLogger(false);

    METHODS.forEach((method) => logger[method]('message'));

    expect(loggedMethods()).toEqual([]);
  });

  it('ignores an unknown log level', () => {
    expect(() => createLogger().log(999 as LogLevel, 'message')).not.toThrow();
    expect(loggedMethods()).toEqual([]);
  });

  describe('withContext', () => {
    it('returns a ContextLogger', () => {
      expect(createLogger().withContext('StorageService')).toBeInstanceOf(ContextLogger);
    });

    it('prefixes messages with the context', () => {
      createLogger().withContext('StorageService').info('message');

      expect(console$.info).toHaveBeenCalledWith(
        expect.stringContaining('[INFO]'),
        '[StorageService] message',
      );
    });
  });
});
