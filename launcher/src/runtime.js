"use strict";

const { Website3Client } = require("./website3-client.js");

/**
 * Small executable orchestration boundary for a future Electron main
 * process. It performs pairing, authenticated heartbeats and explicit job
 * claiming only. It never executes a server-provided command automatically.
 */
class Website3LauncherRuntime {
  constructor({ client, obsController = null } = {}) {
    if (!(client instanceof Website3Client) && !client) throw new TypeError("Website3Client is required");
    this.client = client;
    this.obsController = obsController;
  }

  async register({ machineName, clientVersion } = {}) {
    return this.client.registerDevice({ machineName, clientVersion });
  }

  async waitForPairing(options = {}) {
    return this.client.waitForActivation(options);
  }

  async heartbeat() {
    let obs;
    if (this.obsController) {
      const snapshot = this.obsController.getSnapshot();
      obs = { connected: snapshot.connected, version: snapshot.obsVersion || undefined };
    }
    return this.client.heartbeat(obs);
  }

  async claimNextExportJob() {
    return this.client.claimNextExportJob();
  }

  async reportJob(status, details = {}) {
    return this.client.updateClaimedJob(status, details);
  }

  async disconnect() {
    await this.obsController?.disconnect?.();
  }
}

module.exports = { Website3LauncherRuntime };
