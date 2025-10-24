import { Injectable, Logger } from '@nestjs/common';
import { QueueConnector, QueueConnectorConfig, QueueConnectorFactory } from './queue-interface';
import { dynamicImport } from './dynamic-import';

const FALLBACK_PROVIDER_NAME = 'sqs';

export interface QueueProvider {
  name: string;
  connector: QueueConnector;
  config: QueueConnectorConfig;
}

@Injectable()
export class QueueLoader {
  private readonly logger = new Logger(QueueLoader.name);
  private providers: Map<string, QueueProvider> = new Map();

  async loadProviders(): Promise<void> {
    const providersEnv = process.env.PROVIDERS || '';
    const providerNames = providersEnv.split(',').map(name => name.trim()).filter(Boolean);
    
    if (providerNames.length === 0) {
      this.logger.warn('No providers configured. Set PROVIDERS environment variable.');
      return;
    }

    for (const providerName of providerNames) {
      try {
        await this.loadProvider(providerName);
      } catch (error) {
        this.logger.error(`Failed to load provider ${providerName}:`, error);
        throw error;
      }
    }
  }

  private async loadProvider(providerName: string): Promise<void> {
    const config = this.getProviderConfig(providerName);
    const providerModule = config.providerModule;
    
    if (!providerModule) {
      throw new Error(`Provider module not specified for ${providerName}`);
    }

    // Dynamic import of the provider module
    const providerModulePath = process.env[`${providerName.toUpperCase()}_PROVIDER_MODULE_PATH`] || 
                              `./connectors/${providerModule.toLowerCase()}-connector`;
    
    const module = await dynamicImport<any>(providerModulePath);
    const factoryName = process.env[`${providerName.toUpperCase()}_FACTORY_NAME`] || 'createConnector';
    const factory = module[factoryName] as QueueConnectorFactory;

    if (!factory || typeof factory.createConnector !== 'function') {
      throw new Error(`Factory ${factoryName} not found or invalid in ${providerModulePath}`);
    }

    const connector = await factory.createConnector(config);
    await connector.connect();

    this.providers.set(providerName, {
      name: providerName,
      connector,
      config
    });

    this.logger.log(`Loaded provider ${providerName} with ${providerModule} connector`);
  }

  private getProviderConfig(providerName: string): QueueConnectorConfig {
    const prefix = providerName.toUpperCase();
    
    return {
      provider: process.env[`${prefix}_PROVIDER_MODULE`] || FALLBACK_PROVIDER_NAME,
      inputQueueName: process.env[`${prefix}_INPUT_QUEUE_NAME`] || `${providerName}-input`,
      outputQueueName: process.env[`${prefix}_OUTPUT_QUEUE_NAME`] || `${providerName}-output`,
      connectionString: process.env[`${prefix}_CONNECTION_STRING`],
      region: process.env[`${prefix}_REGION`] || process.env.AWS_REGION,
      credentials: {
        accessKeyId: process.env[`${prefix}_ACCESS_KEY_ID`] || process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env[`${prefix}_SECRET_ACCESS_KEY`] || process.env.AWS_SECRET_ACCESS_KEY,
      }
    };
  }

  getProvider(name: string): QueueProvider | undefined {
    return this.providers.get(name);
  }

  getAllProviders(): QueueProvider[] {
    return Array.from(this.providers.values());
  }

  async healthCheck(): Promise<Record<string, boolean>> {
    const results: Record<string, boolean> = {};
    
    for (const [name, provider] of this.providers) {
      try {
        results[name] = await provider.connector.healthCheck();
      } catch (error) {
        this.logger.error(`Health check failed for provider ${name}:`, error);
        results[name] = false;
      }
    }
    
    return results;
  }

  async shutdown(): Promise<void> {
    for (const [name, provider] of this.providers) {
      try {
        await provider.connector.disconnect();
        this.logger.log(`Disconnected provider ${name}`);
      } catch (error) {
        this.logger.error(`Error disconnecting provider ${name}:`, error);
      }
    }
    this.providers.clear();
  }
}
