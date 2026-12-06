import { randomUUID } from 'crypto';
import { deserialize, serialize } from 'v8';
import { TextDecoder, TextEncoder } from 'util';

// CRA's Jest DOM predates these browser APIs used by the resume editor.
Object.defineProperty(globalThis, 'crypto', { configurable: true, value: { randomUUID } });
Object.assign(globalThis, { TextEncoder, TextDecoder, structuredClone: (value: unknown) => deserialize(serialize(value)) });
