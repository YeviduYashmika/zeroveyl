// Chrome 120 and Node 24 both provide Blob.stream and DecompressionStream.
export const MAX_BYTES = 128 * 1024 * 1024;

// Count decompressed bytes before decoding each chunk. A small .gz file
// can expand far beyond the input size. Abort as soon as it exceeds the cap.
export async function decodeSnapshot(file, limit = MAX_BYTES) {
    if (!file?.size || file.size > limit) {
        throw new Error("Choose a nonempty file up to 128 MiB.");
    }
    let reader;
    let exceeded = false;
    try {
        const header = new Uint8Array(await file.slice(0, 2).arrayBuffer());
        const gzip = header[0] === 0x1f && header[1] === 0x8b;
        let stream = file.stream();
        if (gzip) stream = stream.pipeThrough(new DecompressionStream("gzip"));

        reader = stream.getReader();
        const decoder = new TextDecoder("utf-8", { fatal: true });
        const parts = [];
        let bytes = 0;
        while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            bytes += value.byteLength;
            if (bytes > limit) {
                exceeded = true;
                await reader.cancel();
                break;
            }
            parts.push(decoder.decode(value, { stream: true }));
        }
        if (exceeded) throw new Error();
        parts.push(decoder.decode());
        const rows = JSON.parse(parts.join(""));
        return { rows, bytes, format: gzip ? "JSON.gz" : "JSON" };
    } catch {
        // A native parser exception may contain private or hostile file contents.
        if (exceeded) throw new Error("The expanded file exceeds the size limit.");
        throw new Error("Cannot read this file. Choose a valid UTF-8 JSON or JSON.gz export.");
    } finally {
        reader?.releaseLock();
    }
}
