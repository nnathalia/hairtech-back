describe('threadpool', () => {
  const original = process.env.UV_THREADPOOL_SIZE;

  afterEach(() => {
    if (original === undefined) delete process.env.UV_THREADPOOL_SIZE;
    else process.env.UV_THREADPOOL_SIZE = original;
    jest.resetModules();
  });

  it('uses 16 threads when UV_THREADPOOL_SIZE is not set', async () => {
    delete process.env.UV_THREADPOOL_SIZE;
    await import('./threadpool');
    expect(process.env.UV_THREADPOOL_SIZE).toBe('16');
  });

  it('keeps the value given in the environment', async () => {
    process.env.UV_THREADPOOL_SIZE = '8';
    await import('./threadpool');
    expect(process.env.UV_THREADPOOL_SIZE).toBe('8');
  });
});
