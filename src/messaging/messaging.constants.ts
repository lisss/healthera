export const MESSAGING_OPTIONS = 'MESSAGING_OPTIONS';
export const MESSAGING_CLIENT = 'MESSAGING_CLIENT';

export type MessagingProvider = string; // no predefined providers

export interface MessagingModuleOptions {
  provider?: MessagingProvider;
  // The module will load this package dynamically to construct a client
  providerPackagePath?: string; // e.g. ./test/fixtures/custom-provider
  providerExportName?: string; // e.g. createMessagingClient or ClassName (default: default)
  providerOptionsJson?: string; // JSON string to pass to factory/constructor
}

export type MessagingClientFactory = (options?: unknown) => any;



