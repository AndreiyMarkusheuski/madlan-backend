export function createSingleFlight<T>() {
    const pending = new Map<string, Promise<T>>();
  
    return function run(
      key: string,
      operation: () => Promise<T>,
    ): Promise<T> {
      const existing = pending.get(key);
  
      if (existing) {
        return existing;
      }
  
      const promise = Promise.resolve()
        .then(operation)
        .finally(() => {
          pending.delete(key);
        });
  
      pending.set(key, promise);
  
      return promise;
    };
  }