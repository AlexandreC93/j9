const { Worker } = require('worker_threads');
const path = require('path');
const { exec } = require('child_process');

class HeavyComputationController {

    static async blockingTask(req, res) {
        console.log(`[${process.pid}] Starting blocking task...`);
        const start = Date.now();

        let count = 0;
        const iterations = 5000000000;
        for (let i = 0; i < iterations; i++) {
            count++;
        }

        const duration = Date.now() - start;
        console.log(`[${process.pid}] Blocking task finished in ${duration}ms`);

        res.json({
            status: 'success',
            message: 'Blocking task completed',
            pid: process.pid,
            duration: `${duration}ms`,
            result: count
        });
    }

    static async workerTask(req, res) {
        console.log(`[${process.pid}] Starting worker task...`);
        const start = Date.now();

        const workerPath = path.resolve(__dirname, '../workers/worker.js');

        const worker = new Worker(workerPath, {
            workerData: { iterations: 5000000000 }
        });

        worker.on('message', (result) => {
            const duration = Date.now() - start;
            console.log(`[${process.pid}] Worker task finished in ${duration}ms`);
            res.json({
                status: 'success',
                message: 'Worker task completed',
                pid: process.pid,
                duration: `${duration}ms`,
                result: result
            });
        });

        worker.on('error', (err) => {
            console.error(`[${process.pid}] Worker error:`, err);
            res.status(500).json({ error: err.message });
        });

        worker.on('exit', (code) => {
            if (code !== 0) {
                console.error(`[${process.pid}] Worker stopped with exit code ${code}`);
            }
        });
    }

    static async backupDb(req, res) {
        console.log(`[${process.pid}] Starting DB backup simulation...`);

        const command = 'ls -la';

        exec(command, (error, stdout, stderr) => {
            if (error) {
                console.error(`[${process.pid}] Exec error: ${error}`);
                return res.status(500).json({ error: error.message });
            }
            if (stderr) {
                console.error(`[${process.pid}] Exec stderr: ${stderr}`);
            }

            console.log(`[${process.pid}] Backup command executed successfully`);

            res.json({
                status: 'success',
                message: 'Database backup simulation completed',
                pid: process.pid,
                output: stdout
            });
        });
    }
}

module.exports = HeavyComputationController;
