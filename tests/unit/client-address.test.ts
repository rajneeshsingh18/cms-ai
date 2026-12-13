import { isIP } from 'node:net';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sendContactMessage } from '@/app/(public)/contact/actions';
import {
  UNKNOWN_CLIENT,
  clientAddress,
  normaliseAddress,
  parseProxyHops,
  trustedProxyHops,
} from '@/lib/client-address';

/*
 * The client address the public forms rate-limit on (src/lib/client-address.ts),
 * and the contact form's use of it. Next.js request headers, the database and
 * the logger are fakes; the rate limiters are the real ones.
 */

const mocks = vi.hoisted(() => ({
  requestHeaders: { current: new Headers() },
  createMessage: vi.fn(),
  warn: vi.fn(),
}));

vi.mock('next/headers', () => ({ headers: async () => mocks.requestHeaders.current }));
vi.mock('@/lib/prisma', () => ({ prisma: { contactMessage: { create: mocks.createMessage } } }));
vi.mock('@/lib/logger', () => ({ logger: { debug: vi.fn(), info: vi.fn(), warn: mocks.warn, error: vi.fn() } }));

beforeEach(() => {
  vi.resetAllMocks();
  // Whatever the machine running the tests has set, start from "unset".
  vi.stubEnv('TRUSTED_PROXY_HOPS', '');
});

afterEach(() => {
  vi.unstubAllEnvs();
});

const forwardedFor = (value: string): Headers => new Headers({ 'x-forwarded-for': value });

describe('normaliseAddress', () => {
  it('keeps IPv4 addresses and drops a port', () => {
    expect(normaliseAddress('203.0.113.7')).toBe('203.0.113.7');
    expect(normaliseAddress(' 203.0.113.7 ')).toBe('203.0.113.7');
    expect(normaliseAddress('203.0.113.7:51234')).toBe('203.0.113.7');
    expect(normaliseAddress('0.0.0.0')).toBe('0.0.0.0');
  });

  it('turns IPv4-mapped IPv6 into plain IPv4, however it is written', () => {
    for (const mapped of [
      '::ffff:203.0.113.7',
      '::FFFF:203.0.113.7',
      '0:0:0:0:0:ffff:203.0.113.7',
      '::ffff:cb00:7107',
      '[::ffff:203.0.113.7]:443',
      // RFC 6052 NAT64 well-known prefix.
      '64:ff9b::203.0.113.7',
      '64:ff9b::cb00:7107',
    ]) {
      expect(normaliseAddress(mapped)).toBe('203.0.113.7');
    }
  });

  it('cuts every other IPv6 address to its /64, so one subscriber gets one key', () => {
    const sameNetwork = [
      '2001:db8:abcd:12::1',
      '2001:db8:abcd:12:ffff:ffff:ffff:ffff',
      '2001:DB8:ABCD:0012::99',
      '2001:0db8:abcd:0012:0000:0000:0000:0001',
      '[2001:db8:abcd:12::1]:8443',
      '2001:db8:abcd:12:1:2:192.0.2.1',
    ];
    for (const address of sameNetwork) expect(normaliseAddress(address)).toBe('2001:db8:abcd:12::/64');
    expect(normaliseAddress('2001:db8:abcd:13::1')).toBe('2001:db8:abcd:13::/64');
  });

  it('writes the /64 in its shortest standard form', () => {
    expect(normaliseAddress('2001:db8::1')).toBe('2001:db8::/64');
    expect(normaliseAddress('2001:db8:0:5::1')).toBe('2001:db8:0:5::/64');
    expect(normaliseAddress('fe80::1%eth0')).toBe('fe80::/64');
    expect(normaliseAddress('::1')).toBe('::/64');
    expect(normaliseAddress('::')).toBe('::/64');
  });

  it('refuses anything that is not an IP address', () => {
    for (const value of ['', 'unknown', '_hidden', '256.1.1.1', '01.2.3.4', '1.2.3', 'g::1', '2001:db8::1::2']) {
      expect(normaliseAddress(value)).toBeNull();
    }
    expect(normaliseAddress('x'.repeat(10_000))).toBeNull();
  });

  it("agrees with Node's own parser on which addresses are valid", () => {
    const samples = [
      '203.0.113.7',
      '255.255.255.255',
      '256.1.1.1',
      '1.2.3',
      '1.2.3.4.5',
      '01.2.3.4',
      '1.2.3.-4',
      '::ffff:203.0.113.7',
      '::ffff:01.2.3.4',
      '::ffff:1.2.3',
      '0:0:0:0:0:ffff:203.0.113.7',
      '2001:db8:abcd:12:1:2:3:4',
      '2001:db8:1:2:3:4:192.0.2.1',
      '1:2:3:4:5:6:7:1.2.3.4',
      '1:2:3:4:5:6:7::',
      '::1:2:3:4:5:6:7',
      '1::2:3:4:5:6:7:8',
      '1:2:3:4:5:6:7',
      '1:2:3:4:5:6:7:8:9',
      '2001:db8:::1',
      ':2001:db8::1',
      '2001:db8::1:',
      '1.2.3.4::',
      '12345::',
      'fe80::1%eth0',
      'fe80::1%',
      '::',
    ];
    for (const sample of samples)
      expect([sample, normaliseAddress(sample) !== null]).toEqual([sample, isIP(sample) !== 0]);
  });
});

describe('clientAddress', () => {
  it('takes the last X-Forwarded-For entry by default: the one the nearest proxy wrote', () => {
    expect(clientAddress(forwardedFor('203.0.113.7'))).toBe('203.0.113.7');
    expect(clientAddress(forwardedFor('198.51.100.23, 203.0.113.7'))).toBe('203.0.113.7');
  });

  it('gives a client who writes the header no new key, whatever it puts on the left', () => {
    const keys = ['1.1.1.1', '8.8.8.8, 9.9.9.9', 'unknown', '::ffff:10.0.0.1', 'x'.repeat(500)].map((spoofed) =>
      clientAddress(forwardedFor(`${spoofed}, 203.0.113.7`)),
    );
    expect(new Set(keys)).toEqual(new Set(['203.0.113.7']));
  });

  it('counts the trusted hops from the right', () => {
    const chain = forwardedFor('1.1.1.1, 203.0.113.7, 198.51.100.1');
    expect(clientAddress(chain, 1)).toBe('198.51.100.1');
    expect(clientAddress(chain, 2)).toBe('203.0.113.7');
    expect(clientAddress(chain, 3)).toBe('1.1.1.1');
  });

  it('takes the first entry when the request came through fewer proxies than counted', () => {
    expect(clientAddress(forwardedFor('203.0.113.7'), 2)).toBe('203.0.113.7');
    expect(clientAddress(forwardedFor('203.0.113.7, 198.51.100.1'), 5)).toBe('203.0.113.7');
  });

  it('ignores empty entries', () => {
    expect(clientAddress(forwardedFor('203.0.113.7, , '))).toBe('203.0.113.7');
    expect(clientAddress(forwardedFor(' , 203.0.113.7'))).toBe('203.0.113.7');
  });

  it('never falls back to the left-hand end when given a bad hop count', () => {
    const chain = forwardedFor('1.1.1.1, 203.0.113.7');
    for (const hops of [Number.NaN, 0, -1, 1.5, 11]) expect(clientAddress(chain, hops)).toBe('203.0.113.7');
  });

  it('uses X-Real-IP only without X-Forwarded-For, else one shared key', () => {
    expect(clientAddress(new Headers({ 'x-real-ip': ' 198.51.100.2 ' }))).toBe('198.51.100.2');
    // Behind a proxy that wrote no usable entry (some write "unknown"), X-Real-IP may be the client's own
    // header, so it would let a client pick its key: such requests share one bucket instead.
    for (const forwarded of ['unknown', ' ', '', 'unix:/run/nginx.sock']) {
      expect(clientAddress(new Headers({ 'x-forwarded-for': forwarded, 'x-real-ip': '198.51.100.2' }))).toBe(
        UNKNOWN_CLIENT,
      );
    }
    expect(clientAddress(new Headers({ 'x-real-ip': 'not an address' }))).toBe(UNKNOWN_CLIENT);
    expect(clientAddress(new Headers())).toBe('unknown');
  });

  it('keys IPv6 clients by their /64 and IPv4-mapped peers as IPv4', () => {
    expect(clientAddress(forwardedFor('2001:db8:abcd:12::1'))).toBe('2001:db8:abcd:12::/64');
    expect(clientAddress(forwardedFor('2001:db8:abcd:12::2'))).toBe('2001:db8:abcd:12::/64');
    // How Next.js fills the header from a dual-stack socket when no proxy wrote it.
    expect(clientAddress(forwardedFor('::ffff:203.0.113.7'))).toBe('203.0.113.7');
    expect(clientAddress(new Headers({ 'x-real-ip': '2001:db8:abcd:12::3' }))).toBe('2001:db8:abcd:12::/64');
  });

  it('reads the hop count from TRUSTED_PROXY_HOPS', () => {
    const chain = forwardedFor('1.1.1.1, 203.0.113.7, 198.51.100.1');
    vi.stubEnv('TRUSTED_PROXY_HOPS', '2');
    expect(clientAddress(chain)).toBe('203.0.113.7');
    vi.stubEnv('TRUSTED_PROXY_HOPS', '');
    expect(clientAddress(chain)).toBe('198.51.100.1');
  });
});

describe('TRUSTED_PROXY_HOPS', () => {
  it('accepts a whole number from 1 to 10', () => {
    expect(parseProxyHops('1')).toBe(1);
    expect(parseProxyHops('2')).toBe(2);
    expect(parseProxyHops(' 10 ')).toBe(10);
    expect(parseProxyHops('03')).toBe(3);
  });

  it('ignores anything else', () => {
    for (const value of [undefined, '', '  ', '0', '11', '-1', '1.5', '2.0', '1e1', '0x2', 'two', '2 proxies']) {
      expect(parseProxyHops(value)).toBeNull();
    }
  });

  it('defaults to 1 and warns once about a value it ignores', () => {
    expect(trustedProxyHops(undefined)).toBe(1);
    expect(trustedProxyHops('')).toBe(1);
    expect(trustedProxyHops('3')).toBe(3);
    expect(mocks.warn).not.toHaveBeenCalled();

    expect(trustedProxyHops('two')).toBe(1);
    expect(trustedProxyHops('12')).toBe(1);
    expect(mocks.warn).toHaveBeenCalledTimes(1);
    expect(mocks.warn).toHaveBeenCalledWith('client_address.proxy_hops_ignored', expect.any(Object));
  });
});

describe('contact form rate limit', () => {
  const MESSAGE = {
    name: 'Asha',
    email: 'asha@example.com',
    topic: 'general',
    message: 'Which of these phones has the better camera?',
  };

  function send(forwarded: string): ReturnType<typeof sendContactMessage> {
    mocks.requestHeaders.current = forwardedFor(forwarded);
    const data = new FormData();
    for (const [name, value] of Object.entries(MESSAGE)) data.set(name, value);
    return sendContactMessage({ status: 'idle' }, data);
  }

  it('keys on the trusted address, so writing X-Forwarded-For earns no fresh limit', async () => {
    mocks.createMessage.mockResolvedValue({ id: 'message-1' });
    for (const spoofed of ['198.51.100.1', '198.51.100.2', '198.51.100.3']) {
      expect((await send(`${spoofed}, 203.0.113.50`)).status).toBe('success');
    }
    expect(await send('198.51.100.4, 203.0.113.50')).toMatchObject({
      status: 'error',
      message: 'Too many messages in a short time. Wait 10 minutes, then send it again.',
    });
    // Another client is unaffected.
    expect((await send('198.51.100.4, 203.0.113.51')).status).toBe('success');
    expect(mocks.createMessage).toHaveBeenCalledTimes(4);
  });

  it('limits an IPv6 client across its whole /64', async () => {
    mocks.createMessage.mockResolvedValue({ id: 'message-2' });
    for (const host of ['1', '2', '3']) expect((await send(`2001:db8:77:1::${host}`)).status).toBe('success');
    expect((await send('2001:db8:77:1:ffff::9')).status).toBe('error');
    expect((await send('2001:db8:77:2::1')).status).toBe('success');
  });
});
