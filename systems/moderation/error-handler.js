'use strict';

/**
 * Единая точка обработки необработанных ошибок процесса,
 * чтобы бот не падал целиком из-за одной ошибки в хендлере.
 */
function registerErrorHandlers(client) {
  process.on('unhandledRejection', (err) => {
    console.error('[unhandledRejection]', err);
  });

  process.on('uncaughtException', (err) => {
    console.error('[uncaughtException]', err);
  });

  client.on('error', (err) => {
    console.error('[client:error]', err);
  });

  client.on('shardError', (err) => {
    console.error('[client:shardError]', err);
  });
}

module.exports = { registerErrorHandlers };
