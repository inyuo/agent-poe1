import { spawn as cpSpawn } from 'node:child_process';
import type { ProcessRunner, SpawnedProcess, SpawnOptions } from '../core/ProcessRunner.ts';

/**
 * 真实 `child_process.spawn` 实现。`shell:false`；数组参数；`windowsHide`；UTF-8；`stdio` pipe。
 */
export class NodeProcessRunner implements ProcessRunner {
  spawn(command: string, args: string[], options: SpawnOptions): SpawnedProcess {
    const child = cpSpawn(command, args, {
      env: options.env,
      cwd: options.cwd,
      shell: false,
      windowsHide: options.windowsHide,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    child.stdout?.setEncoding('utf8');
    child.stderr?.setEncoding('utf8');
    return child as unknown as SpawnedProcess;
  }
}
