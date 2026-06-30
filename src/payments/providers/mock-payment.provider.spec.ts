import { MockPaymentProvider } from './mock-payment.provider';

describe('MockPaymentProvider', () => {
  let provider: MockPaymentProvider;

  beforeEach(() => {
    provider = new MockPaymentProvider();
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe('charge', () => {
    it('returns a result with providerRef', async () => {
      jest.spyOn(Math, 'random').mockReturnValue(0.5);
      const promise = provider.charge('card-1', 19200000);
      jest.advanceTimersByTime(2000);
      const result = await promise;

      expect(result.providerRef).toMatch(/^mock_/);
      expect(result.success).toBe(true);
      expect(result.message).toBeDefined();
      jest.spyOn(Math, 'random').mockRestore();
    });

    it('returns success when random > 0.05', async () => {
      jest.spyOn(Math, 'random').mockReturnValue(0.1);
      const promise = provider.charge('card-1', 10000);
      jest.advanceTimersByTime(2000);
      const result = await promise;

      expect(result.success).toBe(true);
      jest.spyOn(Math, 'random').mockRestore();
    });

    it('returns failure when random <= 0.05', async () => {
      jest.spyOn(Math, 'random').mockReturnValue(0.03);
      const promise = provider.charge('card-1', 10000);
      jest.advanceTimersByTime(2000);
      const result = await promise;

      expect(result.success).toBe(false);
      expect(result.message).toContain('rad etildi');
      jest.spyOn(Math, 'random').mockRestore();
    });
  });

  describe('tokenizeCard', () => {
    it('returns a token containing last 4 digits', async () => {
      const promise = provider.tokenizeCard('4111111111111111');
      jest.advanceTimersByTime(300);
      const token = await promise;

      expect(token).toMatch(/^tok_1111_/);
    });

    it('strips non-digits from card number', async () => {
      const promise = provider.tokenizeCard('4111-1111-1111-2222');
      jest.advanceTimersByTime(300);
      const token = await promise;

      expect(token).toMatch(/^tok_2222_/);
    });
  });
});
