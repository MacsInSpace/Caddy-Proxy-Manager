import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

/**
 * Execute systemctl command with sudo
 * This allows the www-data user to control systemd services
 */
export async function systemctl(command, service = 'caddy') {
	// Always use sudo with full paths
	const sudoCmd = `/usr/bin/sudo /bin/systemctl ${command} ${service}`;
	
	try {
		const { stdout, stderr } = await execAsync(sudoCmd, {
			env: {
				...process.env,
				PATH: process.env.PATH || '/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin',
				SUDO_ASKPASS: '/bin/false', // Prevent password prompts
			}
		});
		return { success: true, stdout, stderr };
	} catch (err) {
		// Include both stdout and stderr in error message for debugging
		const errorMsg = err.stderr || err.stdout || err.message;
		throw new Error(`Failed to ${command} ${service}: ${errorMsg}`);
	}
}

/**
 * Check if a service is active
 */
export async function isServiceActive(service = 'caddy') {
	try {
		const { stdout } = await execAsync(`systemctl is-active ${service}`);
		return stdout.trim() === 'active';
	} catch (err) {
		return false;
	}
}

/**
 * Get service status
 */
export async function getServiceStatus(service = 'caddy') {
	try {
		const { stdout } = await execAsync(`systemctl status ${service} --no-pager -l`);
		return {
			loaded: stdout.includes('Loaded:'),
			active: stdout.includes('Active:'),
			raw: stdout,
		};
	} catch (err) {
		return {
			loaded: false,
			active: false,
			raw: err.message,
		};
	}
}

