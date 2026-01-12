const { parentPort, workerData } = require('worker_threads');

function heavyComputation(iterations) {
    let count = 0;
    for (let i = 0; i < iterations; i++) {
        count++;
    }
    return count;
}

if (parentPort) {
    const result = heavyComputation(workerData.iterations);
    parentPort.postMessage(result);
}
