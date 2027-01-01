export const origins = ["http://*/*", "https://*/*"];
export const id = "zeroveyl-login";
const filter = { ids: [id] };

export async function registered(api) {
    return (await api.scripting.getRegisteredContentScripts(filter)).length > 0;
}
export async function enabled(api) {
    return await api.permissions.contains({ origins }) && await registered(api);
}
export async function stop(api) {
    if (await registered(api)) await api.scripting.unregisterContentScripts(filter);
    const tabs = await api.tabs.query({});
    await Promise.allSettled(tabs.filter(t => Number.isInteger(t.id)).map(t =>
        api.tabs.sendMessage(t.id, { type: "zv-stop" }, { frameId: 0 })));
}
export async function disable(api) {
    try { await stop(api); }
    finally { await api.permissions.remove({ origins }); }
}
export async function enable(api) {
    // Request from the click itself, before any other asynchronous operation.
    if (!await api.permissions.request({ origins })) return false;
    try {
        if (!await registered(api)) await api.scripting.registerContentScripts([{
            id, matches: origins, js: ["watch.bundle.js"], allFrames: false,
            persistAcrossSessions: true, runAt: "document_end", world: "ISOLATED"
        }]);
        if (!await enabled(api)) throw Error("Missing access");
        return true;
    } catch (error) {
        await disable(api);
        throw error;
    }
}
