'use strict';

const { execFile } = require('child_process');
const fs = require('fs/promises');
const { promisify } = require('util');

const execute = promisify(execFile);
const loopbackListeners = new Set([
  '127.0.0.1',
  '0.0.0.0',
  '::',
  '::ffff:127.0.0.1',
]);

async function linuxOwnsPort(pid, port, clientPort) {
  const tables = await Promise.all(
    ['tcp', 'tcp6'].map(async (table) => {
      try {
        return await fs.readFile(`/proc/net/${table}`, 'utf8');
      } catch (error) {
        if (table === 'tcp6' && error.code === 'ENOENT') return '';
        throw error;
      }
    })
  );
  const addresses = new Set([
    '0100007F',
    '00000000',
    '00000000000000000000000000000000',
    '0000000000000000FFFF00000100007F',
  ]);
  const loopbackAddresses = new Set([
    '0100007F',
    '0000000000000000FFFF00000100007F',
  ]);
  const entries = tables.flatMap((table) =>
    table.split('\n').flatMap((line) => {
      const fields = line.trim().split(/\s+/);
      const [address, localPort] = (fields[1] || '').split(':');
      const [remoteAddress, remotePort] = (fields[2] || '').split(':');
      if (Number.parseInt(localPort, 16) !== port) return [];
      if (fields[3] === '0A' && addresses.has(address)) {
        return [{ listener: true, inode: fields[9] }];
      }
      if (
        fields[3] === '01' &&
        loopbackAddresses.has(address) &&
        loopbackAddresses.has(remoteAddress) &&
        Number.parseInt(remotePort, 16) === clientPort
      ) {
        return [{ listener: false, inode: fields[9] }];
      }
      return [];
    })
  );
  const listeners = entries.filter((entry) => entry.listener);
  const connections = entries.filter((entry) => !entry.listener);
  if (!listeners.length || !connections.length) return false;

  const descriptors = await fs.readdir(`/proc/${pid}/fd`);
  const sockets = new Set(
    await Promise.all(descriptors.map(async (descriptor) => {
      try {
        return await fs.readlink(`/proc/${pid}/fd/${descriptor}`);
      } catch (error) {
        // A descriptor may close between readdir and readlink.
        if (error.code === 'ENOENT') return '';
        throw error;
      }
    }))
  );
  return listeners.every(({ inode }) => sockets.has(`socket:[${inode}]`)) &&
    connections.some(({ inode }) => sockets.has(`socket:[${inode}]`));
}

async function isCoreApiOwnedByProcess(configuration, pid, socket) {
  if (configuration.ip !== '127.0.0.1' || !Number.isInteger(pid) || pid < 2) {
    return false;
  }
  const port = Number(configuration.apiSSL !== false
    ? configuration.apiPortSSL
    : configuration.apiPort);
  if (
    !Number.isInteger(port) || port < 1 || port > 65535 ||
    !socket || socket.destroyed ||
    socket.localAddress !== '127.0.0.1' ||
    socket.remoteAddress !== '127.0.0.1' ||
    socket.remotePort !== port ||
    !Number.isInteger(socket.localPort)
  ) return false;
  const clientPort = socket.localPort;

  try {
    // A TCP handshake can finish before Core accepts the server-side socket.
    const deadline = Date.now() + 1000;
    do {
      let owned = false;
      if (process.platform === 'linux') {
        owned = await linuxOwnsPort(pid, port, clientPort);
      } else if (process.platform === 'win32') {
        const { stdout } = await execute('powershell.exe', [
          '-NoProfile', '-NonInteractive', '-Command',
          'Get-NetTCPConnection -LocalPort ([int]$env:NEXUS_CORE_API_PORT) -ErrorAction Stop | Select-Object LocalAddress,RemoteAddress,RemotePort,OwningProcess,@{Name="ConnectionState";Expression={$_.State.ToString()}} | ConvertTo-Json -Compress',
        ], {
          env: { ...process.env, NEXUS_CORE_API_PORT: String(port) },
          timeout: 5000,
        });
        const parsed = JSON.parse(stdout);
        const entries = Array.isArray(parsed) ? parsed : [parsed];
        const listeners = entries.filter((entry) =>
          ['Listen', '2'].includes(entry.ConnectionState) &&
          loopbackListeners.has(entry.LocalAddress)
        );
        owned = listeners.length > 0 &&
          listeners.every((entry) => entry.OwningProcess === pid) &&
          entries.some((entry) =>
            ['Established', '5'].includes(entry.ConnectionState) &&
            ['127.0.0.1', '::ffff:127.0.0.1'].includes(entry.LocalAddress) &&
            ['127.0.0.1', '::ffff:127.0.0.1'].includes(entry.RemoteAddress) &&
            entry.RemotePort === clientPort &&
            entry.OwningProcess === pid
          );
      } else if (process.platform === 'darwin') {
        const [listeners, connections] = await Promise.all(
          ['LISTEN', 'ESTABLISHED'].map((state) => execute('/usr/sbin/lsof', [
            '-nP', `-iTCP:${port}`, `-sTCP:${state}`, '-Fpn',
          ], { timeout: 5000 }))
        );
        const matchingOwners = (stdout, matches) => {
          let owner;
          const owners = [];
          for (const line of stdout.split('\n')) {
            if (line.startsWith('p')) owner = Number(line.slice(1));
            if (line.startsWith('n') && matches(line.slice(1))) {
              owners.push(owner);
            }
          }
          return owners;
        };
        const listenerOwners = matchingOwners(listeners.stdout, (name) => {
          const address = name.slice(0, name.lastIndexOf(':'));
          return address === '*' || loopbackListeners.has(address);
        });
        const connectedOwners = matchingOwners(connections.stdout, (name) =>
          name === `127.0.0.1:${port}->127.0.0.1:${clientPort}`
        );
        owned = listenerOwners.length > 0 &&
          listenerOwners.every((ownerPid) => ownerPid === pid) &&
          connectedOwners.includes(pid);
      } else {
        return false;
      }
      if (owned) return !socket.destroyed;
      if (socket.destroyed || Date.now() >= deadline) break;
      await new Promise((resolve) => setTimeout(resolve, 50));
    } while (true);
    return false;
  } catch (error) {
    console.warn('core.api.ownership.failed', {
      pid,
      port,
      code: error.code,
      message: error.message,
    });
    return false;
  }
}

module.exports = { isCoreApiOwnedByProcess };
