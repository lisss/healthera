import { DynamicModule, Module, Provider } from '@nestjs/common';
import { MESSAGING_CLIENT, MESSAGING_OPTIONS, MessagingClientFactory, MessagingModuleOptions, MessagingProvider } from './messaging.constants';
import { IMessagingClient } from './messaging.client';
import { dynamicImport } from './dynamic-import';

function resolveProvider(provider?: MessagingProvider): MessagingProvider {
  const envProvider = (process.env.QUEUE_PROVIDER || '').toLowerCase();
  const selected = (provider ?? (envProvider as MessagingProvider)) || 'sqs';
  return selected;
}

@Module({})
export class MessagingModule {
  static forRoot(options: MessagingModuleOptions = {}): DynamicModule {
    const selectedProvider = resolveProvider(options.provider);

    const clientProvider: Provider<IMessagingClient> = {
      provide: MESSAGING_CLIENT,
      useFactory: async (opts: MessagingModuleOptions): Promise<IMessagingClient> => {
        const provider = resolveProvider(opts.provider);
        // If provider package path is supplied in options or env, load dynamically
        const providerPackagePath = opts.providerPackagePath || process.env.PROVIDER_PACKAGE_PATH;
        if (providerPackagePath) {
          const mod = await dynamicImport<any>(providerPackagePath as string);
          const exportName = opts.providerExportName || process.env.PROVIDER_EXPORT_NAME || 'default';
          const exported = mod[exportName] as MessagingClientFactory | (new (o?: unknown) => IMessagingClient);
          const optionsJson = opts.providerOptionsJson || process.env.PROVIDER_OPTIONS_JSON;
          const parsedOptions = safeParseJson(optionsJson);
          if (typeof exported === 'function') {
            try {
              // Try as factory first
              const maybeFactory = exported as MessagingClientFactory;
              const instance = maybeFactory(parsedOptions);
              if (instance) return instance as IMessagingClient;
            } catch {
              // Fall through to constructor style
            }
            try {
              const Constructor = exported as new (o?: unknown) => IMessagingClient;
              return new Constructor(parsedOptions);
            } catch (e) {
              throw new Error('Failed to construct messaging client from dynamic provider');
            }
          }
          throw new Error('Dynamic provider export is not a function or constructor');
        }
        throw new Error('No dynamic provider configured. Set PROVIDER_PACKAGE_PATH or options.providerPackagePath.');
      },
      inject: [MESSAGING_OPTIONS],
    };

    const optionsProvider: Provider<MessagingModuleOptions> = {
      provide: MESSAGING_OPTIONS,
      useValue: {
        provider: selectedProvider,
        providerPackagePath: process.env.PROVIDER_PACKAGE_PATH ?? options.providerPackagePath,
        providerExportName: process.env.PROVIDER_EXPORT_NAME ?? options.providerExportName,
        providerOptionsJson: process.env.PROVIDER_OPTIONS_JSON ?? options.providerOptionsJson,
      },
    };

    return {
      module: MessagingModule,
      providers: [optionsProvider, clientProvider],
      exports: [clientProvider],
    };
  }
}

function safeParseJson(input?: string): unknown {
  if (!input) return undefined;
  try {
    return JSON.parse(input);
  } catch {
    return undefined;
  }
}


