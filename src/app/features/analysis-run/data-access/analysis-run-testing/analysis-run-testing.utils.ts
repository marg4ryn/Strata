/**
 * Test doubles for the browser APIs at the boundary of the analysis run: the analysis server
 * (WebSocket) and other browser tabs (Web Locks). Install them with `vi.stubGlobal` in specs.
 */

type SocketHandler<E = unknown> = ((event: E) => void) | null;

/** A WebSocket whose server side is driven by the test. */
export class FakeWebSocket {
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static readonly CLOSING = 2;
  static readonly CLOSED = 3;

  static instances: FakeWebSocket[] = [];

  /** The most recently opened connection. */
  static latest(): FakeWebSocket {
    const socket = FakeWebSocket.instances.at(-1);
    if (!socket) throw new Error('No WebSocket was opened');
    return socket;
  }

  readyState = FakeWebSocket.CONNECTING;
  /** Messages sent by the client, parsed from JSON. */
  readonly sent: unknown[] = [];

  onopen: SocketHandler = null;
  onmessage: SocketHandler<{ data: string }> = null;
  onerror: SocketHandler = null;
  onclose: SocketHandler = null;

  constructor(readonly url: string) {
    FakeWebSocket.instances.push(this);
  }

  /** Query parameters the client connected with. */
  get params(): Record<string, string> {
    return Object.fromEntries(new URL(this.url).searchParams);
  }

  send(data: string): void {
    if (this.readyState !== FakeWebSocket.OPEN) throw new Error('WebSocket is not open');
    this.sent.push(JSON.parse(data));
  }

  close(): void {
    if (this.readyState === FakeWebSocket.CLOSED) return;
    this.readyState = FakeWebSocket.CLOSED;
    this.onclose?.({});
  }

  // --- Server side ---

  /** The server accepts the connection. */
  accept(): void {
    this.readyState = FakeWebSocket.OPEN;
    this.onopen?.({});
  }

  /** The server sends a message. */
  receive(message: object): void {
    this.receiveRaw(JSON.stringify(message));
  }

  receiveRaw(data: string): void {
    this.onmessage?.({ data });
  }

  /** The connection fails, as when the server is unreachable. */
  fail(): void {
    this.onerror?.({});
    this.close();
  }
}

type LockCallback = (lock: { name: string } | null) => Promise<void> | void;

/** A Web Locks manager shared by this tab and simulated other tabs. */
export class FakeLockManager {
  private readonly heldByThisTab = new Set<string>();
  private readonly heldByOtherTabs = new Set<string>();

  /** Runs right before a lock is granted, e.g. to let another tab act in the meantime. */
  beforeGrant: ((name: string) => void) | null = null;

  async request(
    name: string,
    _options: { ifAvailable?: boolean; mode?: string },
    callback: LockCallback,
  ): Promise<void> {
    if (this.isHeld(name)) {
      await callback(null);
      return;
    }

    this.beforeGrant?.(name);
    this.heldByThisTab.add(name);
    try {
      await callback({ name });
    } finally {
      this.heldByThisTab.delete(name);
    }
  }

  isHeld(name: string): boolean {
    return this.heldByThisTab.has(name) || this.heldByOtherTabs.has(name);
  }

  isHeldByThisTab(name: string): boolean {
    return this.heldByThisTab.has(name);
  }

  /** Another tab takes the lock. */
  holdInAnotherTab(name: string): void {
    this.heldByOtherTabs.add(name);
  }

  /** The browser releases every lock of this tab, as on a page reload. */
  releaseThisTab(): void {
    this.heldByThisTab.clear();
  }
}
