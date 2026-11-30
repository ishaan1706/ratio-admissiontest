export interface DesmosApi {
  GraphingCalculator(
    element: HTMLElement,
    options: { border: boolean; pasteGraphLink: boolean }
  ): { destroy(): void };
}

type DesmosWindow = Window & { Desmos?: DesmosApi };

let pending: Promise<DesmosApi> | undefined;

export function loadDesmos(key: string | undefined): Promise<DesmosApi> {
  if (!key?.trim()) return Promise.reject(new Error('Desmos is not configured.'));
  if (pending) return pending;
  const existing = (window as DesmosWindow).Desmos;
  if (existing?.GraphingCalculator) return Promise.resolve(existing);

  pending = new Promise<DesmosApi>((resolve, reject) => {
    const script = document.createElement('script');
    const fail = () => {
      window.clearTimeout(timeout);
      script.remove();
      reject(new Error('Desmos could not be loaded.'));
    };
    const timeout = window.setTimeout(fail, 15000);
    script.async = true;
    script.src = `https://www.desmos.com/api/v1.11/calculator.js?apiKey=${encodeURIComponent(key.trim())}`;
    script.onerror = fail;
    script.onload = () => {
      const api = (window as DesmosWindow).Desmos;
      if (!api?.GraphingCalculator) return fail();
      window.clearTimeout(timeout);
      resolve(api);
    };
    document.head.append(script);
  }).catch((error) => {
    pending = undefined;
    throw error;
  });
  return pending;
}
