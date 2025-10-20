export async function dynamicImport<T = any>(specifier: string): Promise<T> {
  return import(specifier) as unknown as T;
}


